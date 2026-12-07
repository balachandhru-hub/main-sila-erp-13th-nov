using System.Text.RegularExpressions;
using MaterialEntity = Buyer.Domain.Entities.ItemBuyerMaster;

namespace Buyer.Application.Features.Shared
{
    /// <summary>
    /// Hospitality class of a stocked material (FOOD | BEVERAGE | MINIBAR | TOBACCO | GENERAL) used by Live Inventory
    /// to group stock. It is derived from the Item Master text and the stocking location, never stored.
    /// </summary>
    public static class SilaProductClassifier
    {
        public const string FOOD = "FOOD";
        public const string BEVERAGE = "BEVERAGE";
        public const string MINIBAR = "MINIBAR";
        public const string TOBACCO = "TOBACCO";
        public const string GENERAL = "GENERAL";

        public static readonly string[] Classes = { BEVERAGE, FOOD, MINIBAR, TOBACCO, GENERAL };

        private static readonly Regex TobaccoPattern = new Regex(
            @"\b(tobacco|cigar|cigars|cigarette|cigarettes|shisha|hookah|vape|snus|molasses)\b",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static readonly Regex MinibarPattern = new Regex(
            @"(mini\s?bar|miniature|\b(5|10|20|30|40|50)\s?ml\b)",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static readonly Regex BeveragePattern = new Regex(
            @"\b(gin|vodka|whisk(?:e)?y|rum|tequila|mezcal|brandy|cognac|liqueur|vermouth|aperitif|wine|champagne|prosecco|beer|lager|ale|stout|cider|spirit|spirits|bourbon|scotch|sake|tonic|soda|cola|juice|water|coffee|tea|syrup|bitters|mixer|beverage|bev|soft drink|energy drink)\b",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static readonly Regex FoodPattern = new Regex(
            @"\b(food|meat|beef|lamb|chicken|poultry|fish|seafood|shrimp|prawn|vegetable|fruit|dairy|milk|cheese|butter|cream|egg|flour|rice|pasta|bread|bakery|sugar|salt|spice|herb|oil|sauce|chocolate|dessert|grocery|frozen|fresh|dry)\b",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static readonly Dictionary<string, string> SapTypeNames = new(StringComparer.OrdinalIgnoreCase)
        {
            ["FERT"] = "Finished product",
            ["HAWA"] = "Trading goods",
            ["ROH"] = "Raw material",
            ["HALB"] = "Semi-finished product",
            ["VERP"] = "Packaging",
            ["NLAG"] = "Non-stock material",
            ["DIEN"] = "Service"
        };

        /// <summary>The standard SAP name of a product type code; null for custom codes the ERP describes itself.</summary>
        public static string? DescribeType(string? code)
        {
            return !string.IsNullOrWhiteSpace(code) && SapTypeNames.TryGetValue(code.Trim(), out string? name) ? name : null;
        }

        /// <summary>ERP product type code that the Item Master uses for beverages.</summary>
        public const string BEVERAGE_PRODUCT_TYPE = "0002";

        /// <summary>
        /// Class from the Item Master's own classification: the explicit Product Category, else the ERP product type
        /// and material group (01xx food, 02xx beverage, 03xx-06xx and 60xx general). Null when the master is silent.
        /// </summary>
        public static string? FromMaster(string? productCategory, string? productType, string? materialGroup)
        {
            string? explicitClass = Normalize(productCategory);
            if (explicitClass != null) return explicitClass;

            if (string.Equals(productType?.Trim(), BEVERAGE_PRODUCT_TYPE, StringComparison.OrdinalIgnoreCase)) return BEVERAGE;

            string group = (materialGroup ?? string.Empty).Trim();
            if (group.Length < 2) return null;
            return group[..2] switch
            {
                "01" => FOOD,
                "02" => BEVERAGE,
                "03" or "04" or "05" or "06" or "60" => GENERAL,
                _ => null
            };
        }

        public static string Infer(MaterialEntity material, string? storeCategory, string? locationName)
        {
            string? explicitClass = Normalize(material.ProductCategory);
            if (explicitClass != null) return explicitClass;

            string text = string.Join(' ', new[] { material.ProductCategory, material.MaterialGroup, material.ProductType, material.Description, material.ValuationClass }
                .Where(x => !string.IsNullOrWhiteSpace(x)));

            if (TobaccoPattern.IsMatch(text)) return TOBACCO;
            if (MinibarPattern.IsMatch(text)) return MINIBAR;

            string? fromMaster = FromMaster(null, material.ProductType, material.MaterialGroup);
            if (fromMaster != null) return fromMaster;

            if (BeveragePattern.IsMatch(text)) return BEVERAGE;
            if (FoodPattern.IsMatch(text)) return FOOD;

            if (!string.IsNullOrWhiteSpace(locationName) && Regex.IsMatch(locationName, @"mini\s?bar", RegexOptions.IgnoreCase)) return MINIBAR;
            return (storeCategory ?? string.Empty).Trim().ToUpperInvariant() switch
            {
                "BEVERAGE" => BEVERAGE,
                "FOOD" => FOOD,
                "TOBACCO" => TOBACCO,
                _ => GENERAL
            };
        }

        private static readonly (string Category, string Type, Regex Pattern)[] PredictionRules =
        {
            ("Tobacco", "Cigars", Rx(@"\b(cigar|cigars|cohiba|montecristo|romeo)\b")),
            ("Tobacco", "Shisha", Rx(@"\b(shisha|hookah|molasses|al fakher)\b")),
            ("Tobacco", "Cigarettes", Rx(@"\b(cigarette|cigarettes|marlboro|tobacco|snus|vape)\b")),
            ("Food", "Chocolate & Dessert", Rx(@"\b(cocoa butter|cocoa powder|cacao|cocoa mass)\b")),
            ("Beverage", "Champagne & Sparkling", Rx(@"\b(champagne|prosecco|cava|sparkling|moet|veuve|dom perignon|krug|laurent perrier|bollinger)\b")),
            ("Beverage", "Wine", Rx(@"\b(wine|merlot|cabernet|chardonnay|sauvignon|pinot|shiraz|syrah|riesling|malbec|rose|rosé|chianti|port)\b")),
            ("Beverage", "Beer & Cider", Rx(@"\b(beer|lager|ale|stout|cider|pilsner|heineken|corona|budweiser|stella|guinness|peroni|carlsberg|amstel|becks|draught|draft)\b")),
            ("Beverage", "Spirits", Rx(@"\b(gin|vodka|whisk(?:e)?y|rum|tequila|mezcal|brandy|cognac|bourbon|scotch|spirit|spirits|sake|grappa|ouzo|raki|arak|pisco|cachaca|schnapps|calvados|armagnac|anejo|reposado|blanco|single malt|bombay|sapphire|tanqueray|beefeater|hendrick|gordon|jack daniel|jim beam|jameson|glenfiddich|glenlivet|macallan|chivas|ballantine|johnnie walker|dewar|absolut|grey goose|smirnoff|belvedere|bacardi|havana|captain morgan|don julio|patron|cuervo|hennessy|remy martin|martell|courvoisier)\b")),
            ("Beverage", "Liqueur & Aperitif", Rx(@"\b(liqueur|vermouth|aperitif|baileys|kahlua|cointreau|campari|aperol|jagermeister|amaretto|sambuca|triple sec|curacao|pernod|ricard|martini)\b")),
            ("Beverage", "Coffee & Tea", Rx(@"\b(coffee|espresso|nespresso|tea|matcha|hot chocolate|barista)\b")),
            ("Beverage", "Mixers & Syrups", Rx(@"\b(tonic|mixer|syrup|bitters|puree|purée|cordial|grenadine|ginger ale|ginger beer|schweppes|soda water)\b")),
            ("Beverage", "Soft Drinks & Water", Rx(@"\b(soda|cola|coca|pepsi|sprite|fanta|juice|water|perrier|evian|pellegrino|red bull|redbull|energy drink|soft drink|lemonade|beverage|bev)\b")),
            ("Food", "Meat & Poultry", Rx(@"\b(meat|guanciale|pancetta|salami|prosciutto|beef|lamb|mutton|veal|pork|bacon|ham|sausage|chicken|turkey|duck|poultry|steak)\b")),
            ("Food", "Seafood", Rx(@"\b(fish|seafood|shrimp|prawn|salmon|tuna|crab|lobster|oyster|squid|calamari|pangasiusfilets|scallop|scallops|jakobsmuscheln|filet|filets|fillet|fillets|pangasius|yellowtail|suzuki|mussel|mussels|clam|clams|sea bass|seabass)\b")),
            ("Food", "Dairy & Eggs", Rx(@"\b(dairy|milk|cheese|butter|cream|yogurt|yoghurt|egg|eggs|mozzarella|parmesan|feta|ghee|gruyere|gruyère|emmi|raclette|racclete|camembert|ricotta|provolone|emmental|edam|couverture)\b")),
            ("Food", "Fruit & Vegetables", Rx(@"\b(vegetable|vegetables|fruit|fruits|tomato|onion|potato|garlic|lettuce|cucumber|carrot|lemon|lime|orange|apple|banana|coconut|mango|berry|herb|herbs|mint|basil|mushroom|mushrooms|ratatouille|clementine|clementines|truffle|kaki|persimmon|oregano|thyme|rosemary|dill|goji|raisin|spinach|cabbage|cauliflower|broccoli|zucchini|courgette|eggplant|aubergine|capsicum|celery|parsley|coriander|ginger|avocado|pineapple|melon|grape|grapes|pomegranate|strawberry|salad|rocket|beetroot|pumpkin|corn|peas)\b")),
            ("Food", "Bakery & Dry Goods", Rx(@"\b(flour|rice|pasta|bread|bakery|sugar|noodle|cereal|bean|beans|lentil|oats|dough|biscuit|yeast|nuts|dates|seed|seeds|almond|almonds|peanut|peanuts|starch|gnocchi|panipuri|puri|walnut|cashew|pistachio|hazelnut|pine)\b")),
            ("Food", "Oils, Sauces & Spices", Rx(@"\b(oil|sauce|spice|spices|salt|pepper|vinegar|paste|mayonnaise|ketchup|mustard|seasoning|masala)\b")),
            ("Food", "Chocolate & Dessert", Rx(@"\b(chocolate|dessert|ice cream|jam|honey|caramel|vanilla|cake|mousse|flan|pudding|pastry|topping)\b")),
            ("Food", "Frozen", Rx(@"\b(frozen|fries)\b")),
            ("Food", "General Food", Rx(@"\b(food|grocery|fresh|dry|canned|tin)\b")),
        };

        private static readonly Regex ConsumablePattern = Rx(@"\b(glove|gloves|charger|detergent|cleaner|napkin|tissue|foil|wrap|container|packaging|bag|bags|straw|cup|lid|plate|cutlery|apron|sanitizer|soap|bin liner|fuel|chafing|lighter|battery|batteries|phone|slipper|slippers|disposable|sponge|mop|broom|candle|candles|towel|towels|glass(?!\s+bottle)|glasses|glassware|dispenser|envelope|duster|dust|iphone|ipad|laptop|bathrobe|robe|mold|mould|stand|chef hat|hat|caquelon|cleander)\b");

        private static Regex Rx(string pattern) => new Regex(pattern, RegexOptions.IgnoreCase | RegexOptions.Compiled);

        /// <summary>
        /// Predicts the hospitality Product Category and Product Type (e.g. Beverage / Spirits) from the material name and
        /// group. Used when the ERP does not return the values; the first matching rule wins and brand names count.
        /// </summary>
        public static (string Category, string Type) Predict(string? description, string? group)
        {
            string text = string.Join(' ', new[] { description, group }.Where(x => !string.IsNullOrWhiteSpace(x)));
            if (text.Length == 0)
            {
                return ("General", "General");
            }

            if (ConsumablePattern.IsMatch(text))
            {
                return ("General", "Consumables & Supplies");
            }

            foreach ((string category, string type, Regex pattern) in PredictionRules)
            {
                if (pattern.IsMatch(text))
                {
                    if (category == "Beverage" && MinibarPattern.IsMatch(text))
                    {
                        return ("Minibar", type);
                    }

                    return (category, type);
                }
            }

            return ("General", "General");
        }

        public static string? Normalize(string? value)
        {
            if (string.IsNullOrWhiteSpace(value)) return null;
            string upper = value.Trim().ToUpperInvariant();
            return Array.IndexOf(Classes, upper) >= 0 ? upper : null;
        }
    }
}
