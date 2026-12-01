/**
 * Pictures for materials, taken from open sources (Wikipedia / Wikimedia Commons page images) by the cleaned material
 * description. Results are cached in localStorage (also the misses) so a picture is looked up once per device.
 */

const CACHE_KEY = "sila.materialImages.v1";
const MAX_CACHE = 1500;
const MAX_PARALLEL = 3;
const API = "https://en.wikipedia.org/w/api.php";

type CacheEntry = { u: string | null; t: number };
let memory: Record<string, CacheEntry> | null = null;
const inflight = new Map<string, Promise<string | null>>();
const waiting: Array<() => void> = [];
let running = 0;

const readCache = (): Record<string, CacheEntry> => {
  if (memory) return memory;
  try {
    memory = JSON.parse(window.localStorage.getItem(CACHE_KEY) || "{}") as Record<string, CacheEntry>;
  } catch {
    memory = {};
  }
  return memory;
};

const writeCache = () => {
  if (!memory) return;
  const keys = Object.keys(memory);
  if (keys.length > MAX_CACHE) {
    keys
      .sort((a, b) => memory![a].t - memory![b].t)
      .slice(0, keys.length - MAX_CACHE + 100)
      .forEach((key) => delete memory![key]);
  }
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(memory));
  } catch {
    /* storage full: the pictures are simply looked up again */
  }
};

const NOISE =
  /\b(foc|wisk|whisk|test\d*|promo|new|nv|mv|pcs?|pc|pkt|pack|box|btl|bottle|can|tin|jar|case|ctn|carton|bag|kg|gm|gms|gr|g|ltr|lt|l|ml|cl|oz|x|yrs?|years?|year old|yo|uae|india|italy|france|spain|japan|usa|uk|australia|thailand|holland|germany|brazil|local|fresh|frozen|chilled|imported)\b/gi;

/** A short searchable name: brand and product words without sizes, packs, origins and internal prefixes. */
export const searchNameOf = (description: string | null | undefined): string => {
  let text = (description ?? "").replace(/[\r\n]+/g, " ");
  text = text.replace(/\([^)]*\)|\[[^\]]*\]/g, " ");
  text = text.replace(/\d+\s*[x*]\s*\d+(\.\d+)?\s*(ml|cl|l|ltr|lt|kg|gm|g)?/gi, " ");
  text = text.replace(/\b\d+(\.\d+)?\s*(ml|cl|ltr|lt|l|kg|gm|gms|g|oz|pcs|pc|yrs?|years?|year old|yo|%)\b/gi, " ");
  text = text.replace(/\b\d{3,}\b/g, " ");
  text = text.replace(/[-–|/,:;*#]+/g, " ");
  text = text.replace(NOISE, " ");
  text = text.replace(/\s+/g, " ").trim();
  return text.split(" ").slice(0, 4).join(" ");
};

const searchable = (name: string) => name.length >= 4 && /[a-z]{3}/i.test(name);

const throttled = async <T>(job: () => Promise<T>): Promise<T> => {
  if (running >= MAX_PARALLEL) {
    await new Promise<void>((resolve) => waiting.push(resolve));
  }
  running += 1;
  try {
    return await job();
  } finally {
    running -= 1;
    waiting.shift()?.();
  }
};

interface WikiPage {
  index?: number;
  title?: string;
  thumbnail?: { source: string; width: number; height: number };
}

const wikiImage = async (query: string, requireTitleWord?: string): Promise<string | null> => {
  const url =
    `${API}?action=query&format=json&origin=*&generator=search&gsrlimit=4&gsrnamespace=0` +
    `&gsrsearch=${encodeURIComponent(query)}&prop=pageimages&piprop=thumbnail&pithumbsize=240&pilimit=4`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("image lookup failed");
  const body = (await response.json()) as { query?: { pages?: Record<string, WikiPage> } };
  const pages = Object.values(body.query?.pages ?? {}).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
  const word = requireTitleWord?.toLowerCase();
  const match = pages.find((page) => page.thumbnail && (!word || (page.title ?? "").toLowerCase().includes(word)));
  return match?.thumbnail?.source ?? null;
};

export const cachedMaterialImage = (key: string): string | null | undefined => {
  const entry = readCache()[key];
  return entry === undefined ? undefined : entry.u;
};

/**
 * The picture URL for a material, or null when no open picture was found. The group description (for example
 * "Gin" or "Cheese") is the second attempt, so every beverage or food item still gets a fitting picture.
 */
export const resolveMaterialImage = (description: string | null | undefined, groupDescription?: string | null): Promise<string | null> => {
  const name = searchNameOf(description);
  const group = (groupDescription ?? "").trim();
  const key = (searchable(name) ? name : group).toLowerCase();
  if (!key) return Promise.resolve(null);
  const cached = readCache()[key];
  if (cached) return Promise.resolve(cached.u);
  const running = inflight.get(key);
  if (running) return running;

  const job = throttled(async () => {
    let url: string | null = null;
    try {
      if (searchable(name)) {
        const word = name.split(" ")[0];
        url = (await wikiImage(name, word.length >= 4 ? word : undefined)) ?? null;
      }
      if (!url && group) {
        url = await wikiImage(group);
      }
    } catch {
      return null;
    }
    readCache()[key] = { u: url, t: Date.now() };
    writeCache();
    return url;
  }).finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
};
