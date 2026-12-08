from app.engines.dish_name_suggest import DishNameSuggestRequest, suggest_dish_names


def test_suggest_corrects_butter_chicken_typo():
    result = suggest_dish_names(
        DishNameSuggestRequest(query="buter chiken", limit=5, allow_llm_correction=False)
    )
    assert result.corrected is True
    assert result.corrected_name == "Butter Chicken"
    assert result.suggestions[0].name == "Butter Chicken"
    assert result.suggestions[0].score >= 0.7


def test_suggest_prefix_match_biryani():
    result = suggest_dish_names(
        DishNameSuggestRequest(query="chick bir", limit=5, allow_llm_correction=False)
    )
    names = [row.name for row in result.suggestions]
    assert any("Biryani" in name for name in names)


def test_suggest_short_query_emptyish():
    result = suggest_dish_names(
        DishNameSuggestRequest(query="a", limit=5, allow_llm_correction=False)
    )
    # Engine accepts min_length=1; still returns closest catalog rows.
    assert result.query == "a"
    assert isinstance(result.suggestions, list)
