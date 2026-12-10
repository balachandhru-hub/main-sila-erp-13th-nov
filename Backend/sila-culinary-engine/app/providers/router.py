from __future__ import annotations

import asyncio
import inspect
import json
import time
from abc import ABC, abstractmethod
from decimal import Decimal
from typing import Literal, Type, TypeVar
from pydantic import BaseModel, Field, ValidationError

from app.engines.validation import coerce_raw_recipe_json
from app.schemas.recipe_ai import StructuredRecipePayload

OperatingMode = Literal["LOCAL", "GEMINI", "CLAUDE", "HYBRID"]
ProviderKind = Literal["LOCAL", "GEMINI", "CLAUDE"]
FallbackPolicy = Literal["NONE", "LOCAL_ONLY", "CONFIGURED_ORDER"]

TModel = TypeVar("TModel", bound=BaseModel)


class ProviderPolicy(BaseModel):
    operating_mode: OperatingMode = "LOCAL"
    tenant_id: str
    local_enabled: bool = True
    local_endpoint: str | None = None
    local_model: str = "qwen2.5:1.5b-instruct"
    gemini_enabled: bool = False
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_api_key_present: bool = False
    gemini_api_key: str | None = Field(default=None, repr=False)
    claude_enabled: bool = False
    claude_model: str = "claude-sonnet-4-20250514"
    claude_api_key_present: bool = False
    claude_api_key: str | None = Field(default=None, repr=False)
    tenant_external_ai_allowed: bool = False
    timeout_seconds: float = Field(default=90.0, gt=0.0, le=180.0)
    max_retries: int = Field(default=1, ge=0, le=3)
    fallback_policy: FallbackPolicy = "NONE"
    fallback_order: list[ProviderKind] = Field(default_factory=lambda: ["LOCAL", "GEMINI", "CLAUDE"])
    task_routing: dict[str, ProviderKind] = Field(default_factory=dict)
    pricing_overrides: dict[str, dict[str, Decimal]] = Field(default_factory=dict)


class AiExecutionRequest(BaseModel):
    task_name: str
    prompt_version: str = "culinary-recipe-v1.0"
    system_prompt: str
    user_payload: dict
    max_output_tokens: int = Field(default=2048, ge=64, le=16384)
    temperature: float = Field(default=0.2, ge=0.0, le=1.0)
    image_base64: str | None = None
    image_mime_type: str | None = None
    output_json_schema: dict | None = None
    repair_hint: str | None = None
    # When true, Gemini may use Google Search grounding for outside-world culinary research.
    enable_web_grounding: bool = False


class AiProviderResponse(BaseModel):
    provider: ProviderKind
    model: str
    prompt_version: str
    raw_json: dict
    input_tokens: int = 0
    output_tokens: int = 0
    estimated_cost_usd: Decimal = Decimal("0")
    cost_available: bool = False
    latency_ms: int = 0
    used_fallback: bool = False
    validation_retries: int = 0


class ProviderUnavailableError(RuntimeError):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


class AiProviderAdapter(ABC):
    kind: ProviderKind

    @abstractmethod
    async def invoke_structured(
        self,
        request: AiExecutionRequest,
        model_name: str,
        timeout_seconds: float,
    ) -> AiProviderResponse:
        raise NotImplementedError


def _provider_ready(policy: ProviderPolicy, kind: ProviderKind) -> tuple[ProviderKind, str] | None:
    if kind == "LOCAL":
        if policy.local_enabled and (policy.local_endpoint or "").strip():
            return ("LOCAL", policy.local_model)
        return None
    if kind == "GEMINI":
        if policy.tenant_external_ai_allowed and policy.gemini_enabled and (
            policy.gemini_api_key_present or bool(policy.gemini_api_key)
        ):
            return ("GEMINI", policy.gemini_model)
        return None
    if kind == "CLAUDE":
        if policy.tenant_external_ai_allowed and policy.claude_enabled and (
            policy.claude_api_key_present or bool(policy.claude_api_key)
        ):
            return ("CLAUDE", policy.claude_model)
        return None
    return None


def resolve_candidate_providers(policy: ProviderPolicy, task_name: str) -> list[tuple[ProviderKind, str]]:
    """
    Determine ordered providers respecting tenant privacy and explicit enablement.
    Never routes customer data to an external provider unless explicitly enabled + permitted.
    """
    candidates: list[ProviderKind] = []
    if policy.operating_mode == "LOCAL":
        candidates = ["LOCAL"]
    elif policy.operating_mode == "GEMINI":
        candidates = ["GEMINI"]
    elif policy.operating_mode == "CLAUDE":
        candidates = ["CLAUDE"]
    elif policy.operating_mode == "HYBRID":
        preferred = policy.task_routing.get(task_name, "LOCAL")
        if preferred not in ("LOCAL", "GEMINI", "CLAUDE"):
            preferred = "LOCAL"
        candidates = [preferred]  # type: ignore[list-item]

    if policy.fallback_policy == "LOCAL_ONLY" and "LOCAL" not in candidates:
        candidates.append("LOCAL")
    elif policy.fallback_policy == "CONFIGURED_ORDER":
        order = policy.fallback_order or ["LOCAL", "GEMINI", "CLAUDE"]
        for p in order:
            if p not in candidates:
                candidates.append(p)

    authorized: list[tuple[ProviderKind, str]] = []
    for kind in candidates:
        ready = _provider_ready(policy, kind)
        if ready is not None:
            authorized.append(ready)

    # Rescue path: Operating Mode left on LOCAL while Local is disabled, but Gemini/Claude
    # is fully authorized (common after enabling Gemini Flash without changing mode).
    if not authorized:
        for kind in ("GEMINI", "CLAUDE", "LOCAL"):
            ready = _provider_ready(policy, kind)  # type: ignore[arg-type]
            if ready is not None and ready not in authorized:
                authorized.append(ready)
    return authorized


class AiProviderRouter:
    def __init__(self, adapters: dict[ProviderKind, AiProviderAdapter]) -> None:
        self._adapters = adapters

    async def execute_structured(
        self,
        policy: ProviderPolicy,
        request: AiExecutionRequest,
        output_schema: Type[TModel],
        cancel_event: asyncio.Event | None = None,
    ) -> tuple[TModel, AiProviderResponse]:
        if cancel_event and cancel_event.is_set():
            raise ProviderUnavailableError("CANCELLED", "AI execution was cancelled before dispatch.")

        targets = resolve_candidate_providers(policy, request.task_name)
        if not targets:
            raise ProviderUnavailableError(
                "NO_AUTHORIZED_PROVIDER",
                "No authorized AI provider is enabled or configured for this tenant and task.",
            )

        last_error: str | None = None
        for idx, (provider_kind, model_name) in enumerate(targets):
            adapter = self._adapters.get(provider_kind)
            if adapter is None:
                last_error = f"Provider adapter {provider_kind} is not registered."
                continue

            current_req = request.model_copy(deep=True)
            retries_used = 0
            for attempt in range(policy.max_retries + 1):
                if cancel_event and cancel_event.is_set():
                    raise ProviderUnavailableError("CANCELLED", "AI execution cancelled.")
                start = time.monotonic()
                try:
                    sig = inspect.signature(adapter.invoke_structured)
                    if "policy" in sig.parameters:
                        coro = adapter.invoke_structured(current_req, model_name, policy.timeout_seconds, policy=policy)
                    else:
                        coro = adapter.invoke_structured(current_req, model_name, policy.timeout_seconds)
                    raw = await asyncio.wait_for(coro, timeout=policy.timeout_seconds)
                    candidate = raw.raw_json
                    if output_schema is StructuredRecipePayload:
                        try:
                            candidate = coerce_raw_recipe_json(candidate)
                            raw.raw_json = candidate
                        except Exception:
                            # Fall through to schema validation with the original payload.
                            candidate = raw.raw_json
                    validated = output_schema.model_validate(candidate)
                    raw.latency_ms = int((time.monotonic() - start) * 1000)
                    raw.used_fallback = idx > 0
                    raw.validation_retries = retries_used
                    return validated, raw
                except asyncio.TimeoutError:
                    last_error = f"{provider_kind} timed out after {policy.timeout_seconds}s."
                except (ValidationError, json.JSONDecodeError, ValueError) as exc:
                    retries_used += 1
                    last_error = f"{provider_kind} returned invalid structured JSON: {exc}"
                    current_req.repair_hint = str(exc)[:400]
                except ProviderUnavailableError as exc:
                    if exc.code == "CANCELLED":
                        raise
                    last_error = exc.message
                    break
                except Exception as exc:
                    last_error = f"{provider_kind} invocation failed: {exc}"

        raise ProviderUnavailableError(
            "ALL_PROVIDERS_FAILED",
            last_error or "All authorized AI providers failed. No AI output was fabricated.",
        )
