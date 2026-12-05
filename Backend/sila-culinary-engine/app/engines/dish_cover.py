"""Culinary Intelligence dish cover generation for Recipe Creation Studio."""

from __future__ import annotations

import base64
import html
import json
import logging
import os
import re
from typing import Any
from urllib.parse import quote
from urllib.request import Request, urlopen

logger = logging.getLogger(__name__)

_COVER_PROMPT = """Create a professional hospitality food-photography style image of the plated dish "{name}".
Cuisine: {cuisine}. Category: {category}. Cooking method: {method}.
Show appetizing plated food on a clean restaurant setting, soft natural light, no text, no watermark, no logos.
Square composition, high detail, realistic restaurant plating.
"""

# Current Gemini image-capable models (text chat models cannot emit IMAGE parts).
_IMAGE_MODELS = (
    "gemini-2.5-flash-image",
    "gemini-3.1-flash-image",
    "gemini-3.1-flash-lite-image",
    "gemini-nano-banana-2.1",
    "gemini-3-pro-image",
    "gemini-2.0-flash-preview-image-generation",
    "gemini-2.0-flash-exp-image-generation",
)


def _safe_text(value: str | None, fallback: str = "") -> str:
    return (value or fallback).strip() or fallback


def _palette_for(name: str, cuisine: str, category: str) -> tuple[str, str, str]:
    text = f"{name} {cuisine} {category}".lower()
    if re.search(r"chicken|butter|tikka|curry|masala|mango", text):
        return "#fff1e8", "#c45f3a", "#7a2e14"
    if re.search(r"fish|seafood|salmon|prawn|shrimp", text):
        return "#e8f5ff", "#2f7fb8", "#123f63"
    if re.search(r"salad|veg|green|herb", text):
        return "#eaf8ef", "#2f9e6d", "#145239"
    if re.search(r"dessert|cake|sweet|chocolate|ice", text):
        return "#ffeaf4", "#c44f86", "#6d2348"
    if re.search(r"drink|beverage|cocktail|mocktail|juice", text):
        return "#e8f7ff", "#1f8fbf", "#0c4c6b"
    return "#eef6ff", "#3b7cc9", "#1d446f"


def _svg_cover(name: str, cuisine: str, category: str) -> tuple[str, str, str]:
    hue, accent, deep = _palette_for(name, cuisine, category)
    title = html.escape((name or "Recipe")[:42])
    sub = html.escape(f"{cuisine or 'Culinary'} · {category or 'Dish'}"[:48])
    initials = html.escape((name or "RC").strip()[:2].upper() or "RC")
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" role="img">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="{hue}"/>
      <stop offset="55%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="{accent}" stop-opacity="0.35"/>
    </linearGradient>
    <radialGradient id="glow" cx="70%" cy="20%" r="55%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="{accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#g)"/>
  <rect width="1024" height="1024" fill="url(#glow)"/>
  <circle cx="512" cy="430" r="210" fill="{hue}" stroke="{accent}" stroke-width="10"/>
  <circle cx="512" cy="430" r="126" fill="{accent}" fill-opacity="0.18"/>
  <text x="512" y="455" text-anchor="middle" font-family="Georgia, serif" font-size="92" font-weight="700" fill="{deep}">{initials}</text>
  <text x="512" y="720" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="48" font-weight="700" fill="{deep}">{title}</text>
  <text x="512" y="780" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" fill="{accent}">{sub}</text>
  <text x="512" y="960" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" fill="{deep}" fill-opacity="0.55">Culinary Intelligence illustration</text>
</svg>"""
    # charset=utf-8 form renders more reliably than base64 SVG in some CSP/browser setups.
    data_url = "data:image/svg+xml;charset=utf-8," + quote(svg)
    return data_url, "image/svg+xml", "AI_ILLUSTRATION"


def _resolve_gemini_key(cfg: dict[str, Any]) -> str | None:
    key = (cfg.get("gemini_api_key") or "").strip() or None
    enabled = bool(cfg.get("gemini_enabled"))
    allowed = bool(cfg.get("tenant_external_ai_allowed", True))
    if key and (enabled or allowed):
        return key
    if key:
        return key
    return (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip() or None


def _image_model_candidates(configured: str | None) -> list[str]:
    ordered: list[str] = []
    configured_name = (configured or "").strip()
    if configured_name and "image" in configured_name.lower():
        ordered.append(configured_name)
    for model_name in _IMAGE_MODELS:
        if model_name not in ordered:
            ordered.append(model_name)
    return ordered


def _extract_inline_image(resp: Any) -> tuple[str, str] | None:
    parts: list[Any] = []
    direct_parts = getattr(resp, "parts", None)
    if direct_parts:
        parts.extend(list(direct_parts))
    for cand in getattr(resp, "candidates", None) or []:
        content = getattr(cand, "content", None)
        parts.extend(getattr(content, "parts", None) or [])
    for part in parts:
        if getattr(part, "thought", False):
            continue
        inline = getattr(part, "inline_data", None)
        if not inline:
            continue
        data = getattr(inline, "data", None)
        mime = getattr(inline, "mime_type", None) or "image/png"
        if not data:
            continue
        if isinstance(data, str):
            raw = base64.b64decode(data)
            b64 = data
        else:
            raw = bytes(data)
            b64 = base64.b64encode(raw).decode("ascii")
        if len(raw) < 64:
            continue
        return f"data:{mime};base64,{b64}", mime
    return None


async def _try_gemini_image(
    *,
    name: str,
    cuisine: str,
    category: str,
    cooking_method: str,
    api_key: str | None,
    model: str | None,
) -> tuple[str, str, str] | None:
    if not api_key:
        logger.info("Dish cover skipped Gemini: no API key in provider config / environment.")
        return None
    try:
        from google import genai
        from google.genai import types as genai_types
    except ImportError:
        logger.info("google-genai not installed; using Culinary Intelligence illustration fallback.")
        return None

    prompt = _COVER_PROMPT.format(
        name=_safe_text(name, "signature dish"),
        cuisine=_safe_text(cuisine, "International"),
        category=_safe_text(category, "Main Course"),
        method=_safe_text(cooking_method, "chef prepared"),
    )
    client = genai.Client(api_key=api_key)
    last_error: Exception | None = None
    for model_name in _image_model_candidates(model):
        try:
            config_kwargs: dict[str, Any] = {
                "response_modalities": ["TEXT", "IMAGE"],
            }
            # ImageConfig exists on recent SDKs; ignore if unavailable.
            try:
                config_kwargs["image_config"] = genai_types.ImageConfig(aspect_ratio="1:1")
            except Exception:  # noqa: BLE001
                pass
            resp = await client.aio.models.generate_content(
                model=model_name,
                contents=prompt,
                config=genai_types.GenerateContentConfig(**config_kwargs),
            )
            extracted = _extract_inline_image(resp)
            if extracted:
                data_url, mime = extracted
                logger.info("Dish cover generated with Gemini model %s (%s)", model_name, mime)
                return data_url, mime, "AI_GENERATED"
            last_error = RuntimeError(f"{model_name} returned no image parts")
            logger.info("Dish cover Gemini model %s returned no image parts", model_name)
        except Exception as exc:  # noqa: BLE001 — try next model / fall back to illustration
            last_error = exc
            logger.info("Dish cover Gemini model %s unavailable: %s", model_name, exc)
            continue
    if last_error:
        logger.info("Dish cover Gemini generation exhausted models: %s", last_error)
    return None


async def _try_wikipedia_photo(name: str, cuisine: str, category: str) -> tuple[str, str, str] | None:
    try:
        from urllib.parse import quote as url_quote

        query = " ".join(part for part in (name, cuisine, category, "dish") if part).strip()
        api = (
            "https://en.wikipedia.org/w/api.php?action=query&generator=search"
            f"&gsrsearch={url_quote(query)}"
            "&gsrlimit=5&prop=pageimages&piprop=thumbnail&pithumbsize=1024&format=json&origin=*"
        )
        req = Request(api, headers={"User-Agent": "SILA-CulinaryIntelligence/1.0 (recipe-cover)"})
        with urlopen(req, timeout=12) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        pages = (payload.get("query") or {}).get("pages") or {}
        for page in pages.values():
            thumb = (page.get("thumbnail") or {}).get("source")
            if not thumb:
                continue
            img_req = Request(thumb, headers={"User-Agent": "SILA-CulinaryIntelligence/1.0 (recipe-cover)"})
            with urlopen(img_req, timeout=12) as img_resp:
                raw = img_resp.read()
                mime = img_resp.headers.get_content_type() or "image/jpeg"
            if len(raw) < 256:
                continue
            if not str(mime).startswith("image/"):
                mime = "image/jpeg"
            b64 = base64.b64encode(raw).decode("ascii")
            return f"data:{mime};base64,{b64}", str(mime), "WEB_PHOTO"
    except Exception as exc:  # noqa: BLE001
        logger.info("Wikipedia dish photo unavailable: %s", exc)
    return None


async def generate_dish_cover(
    *,
    recipe_name: str,
    cuisine: str | None = None,
    category: str | None = None,
    cooking_method: str | None = None,
    provider_config: dict[str, Any] | None = None,
) -> dict[str, str]:
    cfg = provider_config or {}
    gemini_key = _resolve_gemini_key(cfg)
    gemini_model = cfg.get("gemini_model")
    generated = await _try_gemini_image(
        name=recipe_name,
        cuisine=cuisine or "",
        category=category or "",
        cooking_method=cooking_method or "",
        api_key=gemini_key,
        model=gemini_model if isinstance(gemini_model, str) else None,
    )
    if not generated:
        generated = await _try_wikipedia_photo(
            _safe_text(recipe_name, "Recipe"),
            _safe_text(cuisine, "International"),
            _safe_text(category, "Main Course"),
        )
    if generated:
        data_url, mime, source = generated
    else:
        data_url, mime, source = _svg_cover(
            _safe_text(recipe_name, "Recipe"),
            _safe_text(cuisine, "International"),
            _safe_text(category, "Main Course"),
        )
    return {
        "data_url": data_url,
        "mime_type": mime,
        "source": source,
        "recipe_name": _safe_text(recipe_name, "Recipe"),
    }
