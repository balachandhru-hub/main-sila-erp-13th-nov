from __future__ import annotations

import re
from decimal import Decimal
from app.engines.normalization import normalize_ingredient_text, normalize_uom
from app.schemas.recipe_ai import (
    IngredientLineContract,
    StructuredRecipePayload,
    ValidationWarning,
)

# Heuristic allergen & dietary keyword detectors (assist chef review; never replace verified supplier specs)
_ALLERGEN_KEYWORDS: dict[str, tuple[str, ...]] = {
    "Dairy / Milk": ("butter", "cream", "milk", "cheese", "paneer", "yogurt", "ghee", "whey"),
    "Fish": ("salmon", "cod", "tuna", "sea bass", "snapper", "fish"),
    "Crustacean Shellfish": ("shrimp", "prawn", "crab", "lobster"),
    "Tree Nuts": ("cashew", "almond", "walnut", "pistachio", "hazelnut", "pecan"),
    "Peanuts": ("peanut", "groundnut"),
    "Gluten / Wheat": ("wheat", "flour", "maida", "bread", "pasta", "soy sauce", "semolina"),
    "Eggs": ("egg", "mayonnaise", "aioli"),
    "Soy": ("soy", "tofu", "edamame", "miso"),
    "Sesame": ("sesame", "tahini"),
}

_NON_VEGAN_TOKENS = (
    "chicken", "beef", "lamb", "mutton", "pork", "fish", "salmon", "shrimp", "prawn",
    "butter", "cream", "milk", "cheese", "paneer", "yogurt", "ghee", "egg", "honey",
)
_NON_VEG_TOKENS = ("chicken", "beef", "lamb", "mutton", "pork", "fish", "salmon", "shrimp", "prawn", "bacon", "anchovy")
_GLUTEN_TOKENS = ("wheat", "flour", "maida", "barley", "rye", "bread", "pasta", "couscous", "semolina")
_DAIRY_TOKENS = ("butter", "cream", "milk", "cheese", "paneer", "yogurt", "ghee", "whey")
_NUT_TOKENS = ("cashew", "almond", "walnut", "pistachio", "hazelnut", "pecan", "peanut")


def coerce_raw_recipe_json(raw: object) -> dict:
    """
    Normalize common Local-LLM recipe JSON shapes into StructuredRecipePayload keys.
    Small Ollama models often emit recipe_name / ingredients[] / steps[] instead of header/instructions.
    """
    if not isinstance(raw, dict):
        raise ValueError("Recipe JSON must be an object.")

    data = dict(raw)
    if isinstance(data.get("payload"), dict) and ("header" in data["payload"] or "ingredients" in data["payload"]):
        data = dict(data["payload"])
    if isinstance(data.get("recipe"), dict) and ("header" in data["recipe"] or "ingredients" in data["recipe"]):
        data = dict(data["recipe"])

    header = data.get("header")
    if not isinstance(header, dict):
        header = {}
    else:
        header = dict(header)

    name = (
        header.get("proposed_name")
        or data.get("proposed_name")
        or data.get("recipe_name")
        or data.get("dish_name")
        or data.get("name")
        or data.get("title")
        or "Untitled Recipe"
    )
    header.setdefault("proposed_name", str(name).strip() or "Untitled Recipe")
    if data.get("description") and not header.get("description"):
        header["description"] = str(data.get("description") or "")[:2000]
    if data.get("cuisine") and not header.get("cuisine"):
        header["cuisine"] = str(data.get("cuisine") or "International")[:120]
    if data.get("category") and not header.get("category"):
        header["category"] = str(data.get("category") or "Main Course")[:120]
    if data.get("servings") and not header.get("base_servings"):
        header["base_servings"] = data.get("servings")
    if data.get("prep_time") and not header.get("prep_duration_minutes"):
        header["prep_duration_minutes"] = data.get("prep_time")
    if data.get("cook_time") and not header.get("cook_duration_minutes"):
        header["cook_duration_minutes"] = data.get("cook_time")
    if data.get("cooking_method") and not header.get("cooking_method"):
        header["cooking_method"] = str(data.get("cooking_method") or "")[:160]
    header.setdefault("chef_verification_required", True)
    header.setdefault("nutrition_status", "UNAVAILABLE_OR_UNVERIFIED")
    data["header"] = header

    ingredients = data.get("ingredients")
    if not isinstance(ingredients, list) or not ingredients:
        # Some models nest under recipe.ingredients or ingredient_list
        alt = data.get("ingredient_list") or data.get("ingredientList") or []
        ingredients = alt if isinstance(alt, list) else []
    normalized_ingredients: list[dict] = []
    for idx, item in enumerate(ingredients):
        if isinstance(item, str):
            normalized_ingredients.append(
                {
                    "temp_ref": f"ING-{idx + 1}",
                    "description": item.strip()[:250] or f"Ingredient {idx + 1}",
                    "quantity": 1,
                    "recipe_uom": "EA",
                }
            )
            continue
        if not isinstance(item, dict):
            continue
        line = dict(item)
        line.setdefault("temp_ref", str(line.get("id") or f"ING-{idx + 1}")[:40])
        desc = line.get("description") or line.get("name") or line.get("ingredient") or line.get("item")
        line["description"] = str(desc or f"Ingredient {idx + 1}").strip()[:250]
        if line.get("quantity") is None:
            line["quantity"] = line.get("qty") if line.get("qty") is not None else 1
        uom = line.get("recipe_uom") or line.get("uom") or line.get("unit") or "EA"
        line["recipe_uom"] = str(uom).strip()[:30] or "EA"
        normalized_ingredients.append(line)
    if not normalized_ingredients:
        normalized_ingredients = [
            {
                "temp_ref": "ING-1",
                "description": "Chef to confirm primary ingredients",
                "quantity": 1,
                "recipe_uom": "EA",
                "preparation_notes": "Local AI returned incomplete ingredient structure; chef verification required.",
            }
        ]
    data["ingredients"] = normalized_ingredients

    instructions = data.get("instructions")
    if not isinstance(instructions, list) or not instructions:
        instructions = data.get("steps") or data.get("method") or data.get("preparation_steps") or []
    if isinstance(instructions, str):
        instructions = [s.strip() for s in re.split(r"\n+|(?<=\.)\s+", instructions) if s.strip()]
    normalized_instructions: list[dict] = []
    for idx, item in enumerate(instructions if isinstance(instructions, list) else []):
        if isinstance(item, str):
            text = item.strip()
            if not text:
                continue
            normalized_instructions.append(
                {
                    "step_number": idx + 1,
                    "instruction": text[:2000],
                }
            )
            continue
        if not isinstance(item, dict):
            continue
        step = dict(item)
        step.setdefault("step_number", int(step.get("number") or idx + 1))
        text = step.get("instruction") or step.get("text") or step.get("step") or step.get("description")
        step["instruction"] = str(text or f"Step {idx + 1}").strip()[:2000]
        normalized_instructions.append(step)
    if not normalized_instructions:
        # Last-resort: pull any leftover narrative fields into a single chef-review step.
        narrative = (
            data.get("method_text")
            or data.get("directions")
            or data.get("procedure")
            or header.get("description")
            or "Chef to write preparation steps."
        )
        normalized_instructions = [
            {
                "step_number": 1,
                "instruction": str(narrative)[:2000],
                "quality_checkpoint": "Local AI returned incomplete instruction structure; chef verification required.",
            }
        ]
    data["instructions"] = normalized_instructions
    data.setdefault("sub_recipes", [])
    data.setdefault("assumptions", [])
    data.setdefault("warnings", ["Local AI output was shape-normalized before schema validation."])
    return data


def enrich_and_validate_recipe(payload: StructuredRecipePayload) -> tuple[StructuredRecipePayload, list[ValidationWarning]]:
    """
    Validates & normalizes a generated or edited StructuredRecipePayload (§16, §17, §27, §44).
    - Preserves original descriptions while adding normalized_description & normalized_uom.
    - Forces Phase 1B handover defaults (material_mapping_status = PENDING_MATERIAL_MAPPING, material_reference = None).
    - Flags unresolved units, duplicate ingredients, sub-recipe circular dependencies, dietary/allergen conflicts,
      and requires explicit chef verification.
    """
    warnings: list[ValidationWarning] = []

    if not payload.header.proposed_name.strip():
        warnings.append(ValidationWarning(code="MISSING_NAME", severity="ERROR", field="header.proposed_name", message="Recipe name is required."))

    if payload.header.base_servings <= Decimal("0"):
        warnings.append(ValidationWarning(code="INVALID_SERVINGS", severity="ERROR", field="header.base_servings", message="Base servings must be positive."))

    if payload.header.serving_size <= Decimal("0"):
        warnings.append(ValidationWarning(code="INVALID_SERVING_SIZE", severity="ERROR", field="header.serving_size", message="Serving size must be positive."))

    # Never mark AI output as certified nutrition or allergen-free without verified source
    payload.header.chef_verification_required = True
    if not payload.header.nutrition_status:
        payload.header.nutrition_status = "UNAVAILABLE_OR_UNVERIFIED"

    seen_norm: dict[str, str] = {}
    detected_allergens: set[str] = set(payload.header.potential_allergens)

    def _process_lines(lines: list[IngredientLineContract], prefix: str) -> None:
        for idx, line in enumerate(lines):
            if not line.temp_ref.strip():
                line.temp_ref = f"{prefix}-{idx + 1}"
            norm = normalize_ingredient_text(line.description)
            line.normalized_description = norm["normalized_description"]
            if not line.ingredient_form and norm["ingredient_form"]:
                line.ingredient_form = norm["ingredient_form"]

            norm_uom, uom_ok = normalize_uom(line.recipe_uom)
            line.normalized_uom = norm_uom
            line.uom_resolved = uom_ok
            if not uom_ok:
                warnings.append(
                    ValidationWarning(
                        code="UNRESOLVED_UOM",
                        severity="WARNING",
                        field=f"ingredients[{line.temp_ref}].recipe_uom",
                        message=f"Ingredient '{line.description}' uses unit '{line.recipe_uom}' requiring chef confirmation.",
                    )
                )

            if line.quantity <= Decimal("0"):
                warnings.append(
                    ValidationWarning(
                        code="MISSING_OR_ZERO_QUANTITY",
                        severity="WARNING",
                        field=f"ingredients[{line.temp_ref}].quantity",
                        message=f"Ingredient '{line.description}' has zero quantity; confirm before Phase 1B mapping.",
                    )
                )

            if line.yield_percent <= Decimal("0") or line.yield_percent > Decimal("100"):
                warnings.append(
                    ValidationWarning(
                        code="INVALID_YIELD",
                        severity="ERROR",
                        field=f"ingredients[{line.temp_ref}].yield_percent",
                        message=f"Yield percentage for '{line.description}' must be between 1 and 100.",
                    )
                )

            # Enforce Phase 1B handover contract: never allow invented material codes in Phase 1A
            line.material_mapping_status = "PENDING_MATERIAL_MAPPING"
            line.material_reference = None

            key = f"{line.normalized_description.lower()}::{line.normalized_uom}"
            if prefix == "ING":
                if key in seen_norm:
                    warnings.append(
                        ValidationWarning(
                            code="DUPLICATE_INGREDIENT",
                            severity="WARNING",
                            field=f"ingredients[{line.temp_ref}]",
                            message=f"Possible duplicate ingredient '{line.description}' (matches {seen_norm[key]}).",
                        )
                    )
                else:
                    seen_norm[key] = line.temp_ref

            lowered_desc = line.description.lower()
            for allergen_name, tokens in _ALLERGEN_KEYWORDS.items():
                if any(re.search(rf"\b{re.escape(tok)}\b", lowered_desc) for tok in tokens):
                    detected_allergens.add(allergen_name)

            # Flag non-linear spice/seasoning items if still marked LINEAR
            if line.scaling_method == "LINEAR" and any(
                k in lowered_desc for k in ("salt", "masala", "chilli", "pepper", "baking powder", "yeast", "kasuri", "spice")
            ):
                warnings.append(
                    ValidationWarning(
                        code="NONLINEAR_SCALING_CANDIDATE",
                        severity="INFO",
                        field=f"ingredients[{line.temp_ref}].scaling_method",
                        message=f"'{line.description}' is a spice/seasoning/leavening agent; review scaling method when scaling batches.",
                    )
                )

    _process_lines(payload.ingredients, "ING")

    # Sub-recipe cycle detection & nested validation
    sub_names_seen: set[str] = set()
    parent_name_norm = payload.header.proposed_name.strip().lower()
    for s_idx, sub in enumerate(payload.sub_recipes):
        sub_norm = sub.sub_recipe_name.strip().lower()
        if sub_norm == parent_name_norm or sub_norm in sub_names_seen:
            warnings.append(
                ValidationWarning(
                    code="CIRCULAR_SUB_RECIPE",
                    severity="ERROR",
                    field=f"sub_recipes[{sub.sub_recipe_ref}]",
                    message=f"Circular or duplicate sub-recipe reference detected: '{sub.sub_recipe_name}'.",
                )
            )
        sub_names_seen.add(sub_norm)
        _process_lines(sub.ingredients, f"SUB{s_idx + 1}")

    payload.header.potential_allergens = sorted(detected_allergens)

    # Instruction step reference check
    step_nums = {st.step_number for st in payload.instructions}
    for st in payload.instructions:
        if st.dependency_step is not None and (st.dependency_step not in step_nums or st.dependency_step >= st.step_number):
            warnings.append(
                ValidationWarning(
                    code="INVALID_STEP_DEPENDENCY",
                    severity="WARNING",
                    field=f"instructions[{st.step_number}]",
                    message=f"Step {st.step_number} references dependency step {st.dependency_step} which does not precede it.",
                )
            )

    # Dietary tag contradiction checks
    all_ing_text = " ".join(
        [i.description.lower() for i in payload.ingredients]
        + [si.description.lower() for sr in payload.sub_recipes for si in sr.ingredients]
    )
    tags_lower = {t.strip().lower() for t in payload.header.dietary_tags}
    if "vegan" in tags_lower and any(re.search(rf"\b{re.escape(tok)}\b", all_ing_text) for tok in _NON_VEGAN_TOKENS):
        warnings.append(
            ValidationWarning(
                code="DIETARY_CONTRADICTION",
                severity="WARNING",
                field="header.dietary_tags",
                message="Recipe is tagged 'Vegan' but contains animal-derived ingredients; verify before saving.",
            )
        )
    if "vegetarian" in tags_lower and any(re.search(rf"\b{re.escape(tok)}\b", all_ing_text) for tok in _NON_VEG_TOKENS):
        warnings.append(
            ValidationWarning(
                code="DIETARY_CONTRADICTION",
                severity="WARNING",
                field="header.dietary_tags",
                message="Recipe is tagged 'Vegetarian' but contains meat/poultry/seafood.",
            )
        )
    if ("gluten-free" in tags_lower or "gluten free" in tags_lower) and any(
        re.search(rf"\b{re.escape(tok)}\b", all_ing_text) for tok in _GLUTEN_TOKENS
    ):
        warnings.append(
            ValidationWarning(
                code="DIETARY_CONTRADICTION",
                severity="WARNING",
                field="header.dietary_tags",
                message="Recipe is tagged 'Gluten-Free' but lists gluten-containing ingredients.",
            )
        )
    if ("dairy-free" in tags_lower or "dairy free" in tags_lower) and any(
        re.search(rf"\b{re.escape(tok)}\b", all_ing_text) for tok in _DAIRY_TOKENS
    ):
        warnings.append(
            ValidationWarning(
                code="DIETARY_CONTRADICTION",
                severity="WARNING",
                field="header.dietary_tags",
                message="Recipe is tagged 'Dairy-Free' but lists dairy ingredients.",
            )
        )
    if ("nut-free" in tags_lower or "nut free" in tags_lower) and any(
        re.search(rf"\b{re.escape(tok)}\b", all_ing_text) for tok in _NUT_TOKENS
    ):
        warnings.append(
            ValidationWarning(
                code="DIETARY_CONTRADICTION",
                severity="WARNING",
                field="header.dietary_tags",
                message="Recipe is tagged 'Nut-Free' but lists tree nuts or peanuts.",
            )
        )

    if any(t in ("halal", "allergen-free", "nut-free", "gluten-free") for t in tags_lower):
        warnings.append(
            ValidationWarning(
                code="CHEF_CERTIFICATION_NOTICE",
                severity="INFO",
                field="header.dietary_tags",
                message="Dietary & allergen indicators are AI-assisted and do not constitute certified compliance without verified supplier specifications and kitchen controls.",
            )
        )

    return payload, warnings
