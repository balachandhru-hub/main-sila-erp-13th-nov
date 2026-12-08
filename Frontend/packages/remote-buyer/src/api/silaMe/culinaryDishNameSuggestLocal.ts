/** Local hospitality dish catalog + fuzzy scoring for AI planner typeahead/autocorrect. */
export type LocalDishNameSuggestion = {
  name: string;
  score: number;
  source: "catalog";
  corrected: boolean;
};

export type LocalDishNameSuggestResponse = {
  query: string;
  correctedName: string;
  corrected: boolean;
  suggestions: LocalDishNameSuggestion[];
  source: string;
};

export const LOCAL_DISH_CATALOG: readonly string[] = [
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
  "Cr\u00e8me Br\u00fbl\u00e9e",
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
];

const NON_ALNUM = /[^a-z0-9]+/g;

const norm = (value: string): string => value.toLowerCase().replace(NON_ALNUM, " ").trim();

const tokens = (value: string): string[] => norm(value).split(" ").filter(Boolean);

const sequenceRatio = (a: string, b: string): number => {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const longer = a.length >= b.length ? a : b;
  const shorter = a.length >= b.length ? b : a;
  const longerLen = longer.length;
  if (longerLen === 0) return 1;
  // Simple Levenshtein-based similarity for short dish titles.
  const prev = new Array(shorter.length + 1);
  const curr = new Array(shorter.length + 1);
  for (let j = 0; j <= shorter.length; j += 1) prev[j] = j;
  for (let i = 1; i <= longer.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= shorter.length; j += 1) {
      const cost = longer[i - 1] === shorter[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= shorter.length; j += 1) prev[j] = curr[j];
  }
  const distance = prev[shorter.length];
  return (longerLen - distance) / longerLen;
};

const score = (query: string, candidate: string): number => {
  const q = norm(query);
  const c = norm(candidate);
  if (!q || !c) return 0;
  if (q === c) return 1;
  if (c.startsWith(q) || q.startsWith(c)) return 0.94;
  if (c.includes(q)) return 0.9;
  const seq = sequenceRatio(q, c);
  const qTokens = tokens(query);
  const cTokens = tokens(candidate);
  if (!qTokens.length || !cTokens.length) return seq;
  let tokenHits = 0;
  for (const qt of qTokens) {
    let best = 0;
    for (const ct of cTokens) best = Math.max(best, sequenceRatio(qt, ct));
    tokenHits += best;
  }
  const tokenScore = tokenHits / Math.max(qTokens.length, cTokens.length);
  return Math.max(seq, tokenScore);
};

export function suggestDishNamesLocal(
  queryRaw: string,
  limit = 8,
): LocalDishNameSuggestResponse {
  const query = (queryRaw || "").trim();
  if (query.length < 2) {
    return {
      query,
      correctedName: query,
      corrected: false,
      suggestions: [],
      source: "empty",
    };
  }

  const scored = LOCAL_DISH_CATALOG.map((name) => {
    const value = score(query, name);
    return {
      name,
      score: Math.round(value * 10000) / 10000,
      source: "catalog" as const,
      corrected: norm(query) !== norm(name),
    };
  }).sort((a, b) => b.score - a.score);

  let top = scored.filter((row) => row.score >= 0.45).slice(0, Math.max(1, Math.min(limit, 12)));
  if (!top.length) top = scored.slice(0, Math.min(3, Math.max(1, limit)));

  const best = top[0] ?? {
    name: query,
    score: 0,
    source: "catalog" as const,
    corrected: false,
  };
  const correctedName = best.score >= 0.55 ? best.name : query;
  const corrected = norm(correctedName) !== norm(query) && best.score >= 0.55;

  return {
    query,
    correctedName,
    corrected,
    suggestions: top,
    source: top[0]?.source ?? "query",
  };
}
