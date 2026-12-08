from __future__ import annotations

import re
from difflib import SequenceMatcher

from pydantic import BaseModel, Field

# Hospitality dish catalog used for typeahead + typo correction before LLM generation.
# Keep names title-cased; matching is case-insensitive.
DISH_CATALOG: tuple[str, ...] = (
    "Butter Chicken",
    "Chicken Tikka Masala",
    "Chicken Biryani",
    "Mutton Biryani",
    "Vegetable Biryani",
    "Hyderabadi Biryani",
    "Dal Makhani",
    "Palak Paneer",
    "Paneer Butter Masala",
    "Paneer Tikka",
    "Malai Kofta",
    "Rogan Josh",
    "Lamb Rogan Josh",
    "Beef Stroganoff",
    "Beef Wellington",
    "Grilled Salmon",
    "Pan-Seared Sea Bass",
    "Fish and Chips",
    "Fish Curry",
    "Prawn Curry",
    "Shrimp Scampi",
    "Lobster Thermidor",
    "Caesar Salad",
    "Greek Salad",
    "Caprese Salad",
    "Waldorf Salad",
    "Tomato Soup",
    "Mushroom Soup",
    "Lentil Soup",
    "French Onion Soup",
    "Minestrone",
    "Spaghetti Carbonara",
    "Spaghetti Bolognese",
    "Penne Arrabbiata",
    "Fettuccine Alfredo",
    "Lasagna",
    "Risotto Milanese",
    "Mushroom Risotto",
    "Margherita Pizza",
    "Pepperoni Pizza",
    "Quattro Formaggi Pizza",
    "Classic Mojito",
    "Virgin Mojito",
    "Pina Colada",
    "Margarita",
    "Old Fashioned",
    "Espresso Martini",
    "Negroni",
    "Whiskey Sour",
    "Club Sandwich",
    "Chicken Club Sandwich",
    "Beef Burger",
    "Cheeseburger",
    "Chicken Burger",
    "Falafel Wrap",
    "Shawarma Wrap",
    "Chicken Shawarma",
    "Hummus Plate",
    "Baba Ganoush",
    "Mezze Platter",
    "Sushi Platter",
    "California Roll",
    "Salmon Nigiri",
    "Tuna Tartare",
    "Beef Tartare",
    "Eggs Benedict",
    "Eggs Florentine",
    "Shakshuka",
    "Avocado Toast",
    "French Toast",
    "Pancakes",
    "Waffles",
    "Croissant",
    "Pain au Chocolat",
    "Tiramisu",
    "Chocolate Fondant",
    "Crème Brûlée",
    "Panna Cotta",
    "Cheesecake",
    "Baklava",
    "Kunafa",
    "Umm Ali",
    "Gulab Jamun",
    "Rasmalai",
    "Kheer",
    "Mango Lassi",
    "Masala Chai",
    "Turkish Coffee",
    "Arabic Coffee",
    "Nasi Goreng",
    "Pad Thai",
    "Green Curry",
    "Red Curry",
    "Tom Yum Soup",
    "Pho Bo",
    "Ramen",
    "Gyoza",
    "Dim Sum Platter",
    "Peking Duck",
    "Kung Pao Chicken",
    "Sweet and Sour Chicken",
    "General Tso's Chicken",
    "Mapo Tofu",
    "Bibimbap",
    "Bulgogi",
    "Kimchi Fried Rice",
    "Osso Buco",
    "Chicken Cordon Bleu",
    "Chicken Parmesan",
    "Veal Milanese",
    "Wiener Schnitzel",
    "Paella",
    "Seafood Paella",
    "Gazpacho",
    "Ratatouille",
    "Coq au Vin",
    "Beef Bourguignon",
    "Duck Confit",
    "Steak Frites",
    "Ribeye Steak",
    "Filet Mignon",
    "Tomahawk Steak",
    "Lamb Chops",
    "Rack of Lamb",
    "BBQ Ribs",
    "Pulled Pork Sandwich",
    "Mac and Cheese",
    "Truffle Fries",
    "Loaded Nachos",
    "Chicken Wings",
    "Buffalo Wings",
    "Onion Rings",
    "Garlic Bread",
    "Bruschetta",
    "Antipasto Platter",
    "Charcuterie Board",
    "Cheese Board",
    "Fruit Platter",
    "Ice Cream Sundae",
    "Affogato",
    "Hot Chocolate",
    "Iced Latte",
    "Cappuccino",
    "Flat White",
    "Matcha Latte",
    "Fresh Orange Juice",
    "Detox Green Juice",
    "Smoothie Bowl",
    "Acai Bowl",
    "Poke Bowl",
    "Buddha Bowl",
    "Quinoa Salad",
    "Couscous Salad",
    "Tabbouleh",
    "Fattoush",
    "Mansaf",
    "Kabsa",
    "Machboos",
    "Harees",
    "Luqaimat",
    "Samosa",
    "Pakora",
    "Chaat",
    "Pani Puri",
    "Dosa",
    "Idli",
    "Vada Pav",
    "Pav Bhaji",
    "Chole Bhature",
    "Naan",
    "Garlic Naan",
    "Roti",
    "Paratha",
    "Jeera Rice",
    "Saffron Rice",
    "Pulao",
)


class DishNameSuggestion(BaseModel):
    name: str
    score: float = Field(ge=0.0, le=1.0)
    source: str = "catalog"
    corrected: bool = False


class DishNameSuggestRequest(BaseModel):
    query: str = Field(min_length=1, max_length=200)
    limit: int = Field(default=8, ge=1, le=20)
    # When true and local confidence is low, ask Gemini for a corrected dish title.
    allow_llm_correction: bool = False
    gemini_enabled: bool = False
    gemini_api_key: str | None = None
    gemini_model: str | None = None


class DishNameSuggestResponse(BaseModel):
    query: str
    corrected_name: str
    corrected: bool
    suggestions: list[DishNameSuggestion]
    source: str


_NON_ALNUM = re.compile(r"[^a-z0-9]+")


def _norm(value: str) -> str:
    return _NON_ALNUM.sub(" ", value.lower()).strip()


def _tokens(value: str) -> list[str]:
    return [t for t in _norm(value).split() if t]


def _score(query: str, candidate: str) -> float:
    q = _norm(query)
    c = _norm(candidate)
    if not q or not c:
        return 0.0
    if q == c:
        return 1.0
    if c.startswith(q) or q.startswith(c):
        return 0.94
    if q in c:
        return 0.9
    seq = SequenceMatcher(None, q, c).ratio()
    q_tokens = _tokens(query)
    c_tokens = _tokens(candidate)
    if not q_tokens or not c_tokens:
        return seq
    # Token-aware score so "buter chiken" still ranks Butter Chicken highly.
    token_hits = 0.0
    for qt in q_tokens:
        best = max(SequenceMatcher(None, qt, ct).ratio() for ct in c_tokens)
        token_hits += best
    token_score = token_hits / max(len(q_tokens), len(c_tokens))
    return max(seq, token_score)


def suggest_dish_names(req: DishNameSuggestRequest) -> DishNameSuggestResponse:
    query = req.query.strip()
    scored = sorted(
        (
            DishNameSuggestion(name=name, score=round(_score(query, name), 4), source="catalog", corrected=_norm(query) != _norm(name))
            for name in DISH_CATALOG
        ),
        key=lambda row: row.score,
        reverse=True,
    )
    top = [row for row in scored if row.score >= 0.45][: req.limit]
    if not top:
        # Still return the closest few so the chef can pick, even on weak matches.
        top = scored[: min(3, req.limit)]

    best = top[0] if top else DishNameSuggestion(name=query, score=0.0, source="query", corrected=False)
    corrected_name = best.name if best.score >= 0.55 else query
    corrected = _norm(corrected_name) != _norm(query) and best.score >= 0.55

    # Optional Gemini polish for weak local matches (caller must supply key + consent flags).
    if (
        req.allow_llm_correction
        and req.gemini_enabled
        and (req.gemini_api_key or "").strip()
        and best.score < 0.78
    ):
        llm_name = _gemini_correct_dish_name(query, req.gemini_api_key or "", req.gemini_model or "gemini-3.5-flash-lite")
        if llm_name:
            corrected_name = llm_name
            corrected = _norm(corrected_name) != _norm(query)
            top = [
                DishNameSuggestion(name=llm_name, score=0.88, source="gemini", corrected=corrected),
                *[row for row in top if _norm(row.name) != _norm(llm_name)],
            ][: req.limit]

    return DishNameSuggestResponse(
        query=query,
        corrected_name=corrected_name,
        corrected=corrected,
        suggestions=top,
        source=top[0].source if top else "query",
    )


def _gemini_correct_dish_name(query: str, api_key: str, model: str) -> str | None:
    try:
        import google.generativeai as genai  # type: ignore
    except Exception:
        return None
    try:
        genai.configure(api_key=api_key)
        llm = genai.GenerativeModel(model)
        prompt = (
            "You correct misspelled restaurant dish names. "
            "Return ONLY the corrected dish title in Title Case. "
            "No quotes, no explanation. If the input is already correct, return it unchanged.\n"
            f"Input: {query}"
        )
        response = llm.generate_content(prompt)
        text = (getattr(response, "text", None) or "").strip()
        text = text.strip("\"'` ").splitlines()[0].strip() if text else ""
        if 2 <= len(text) <= 80 and not text.lower().startswith("input"):
            return text
    except Exception:
        return None
    return None
