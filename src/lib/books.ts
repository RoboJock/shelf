export interface BookDetails {
  description?: string | null;
  pages?: number | null;
  publisher?: string | null;
  categories?: string | null;
  image?: string | null;
}

export interface ShelfBook extends BookDetails {
  id: string;
  title: string;
  author: string;
  year: number | null;
  coverId: number | null;
  savedAt: number;
}

export interface LibraryHit extends BookDetails {
  id: string;
  title: string;
  author: string;
  year: number | null;
  coverId: number | null;
  editionYear?: number | null;
  firstSentence?: string | null;
  popularity?: number | null;
  editionCount?: number | null;
  seriesName?: string | null;
  seriesKey?: string | null;
  seriesPosition?: string | null;
  coverEditionKey?: string | null;
}

export const SEARCH_FIELDS = [
  "key",
  "title",
  "author_name",
  "cover_i",
  "first_publish_year",
  "edition_count",
  "ratings_count",
  "readinglog_count",
  "first_sentence",
  "series_name",
  "series_key",
  "series_position",
  "cover_edition_key",
].join(",");

export type ShelfOrder = "newest" | "oldest" | "title" | "title-desc" | "author";

export const shelfOrders: { id: ShelfOrder; label: string }[] = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "title", label: "Title A–Z" },
  { id: "title-desc", label: "Title Z–A" },
  { id: "author", label: "Author A–Z" },
];

export function sortShelf(books: ShelfBook[], order: ShelfOrder): ShelfBook[] {
  const byTitle = (a: ShelfBook, b: ShelfBook) =>
    a.title.localeCompare(b.title, undefined, { sensitivity: "base" })
    || a.author.localeCompare(b.author, undefined, { sensitivity: "base" });
  return [...books].sort((a, b) => {
    if (order === "newest") return b.savedAt - a.savedAt || byTitle(a, b);
    if (order === "oldest") return a.savedAt - b.savedAt || byTitle(a, b);
    if (order === "title") return byTitle(a, b);
    if (order === "title-desc") return byTitle(b, a);
    return a.author.localeCompare(b.author, undefined, { sensitivity: "base" }) || byTitle(a, b);
  });
}

export type ResultOrder = "relevance" | "title" | "title-desc" | "author" | "author-desc" | "year" | "year-desc";

export const resultOrders: { id: ResultOrder; label: string }[] = [
  { id: "relevance", label: "Relevance" },
  { id: "title", label: "Title A–Z" },
  { id: "title-desc", label: "Title Z–A" },
  { id: "author", label: "Author A–Z" },
  { id: "author-desc", label: "Author Z–A" },
  { id: "year", label: "Year newest" },
  { id: "year-desc", label: "Year oldest" },
];

export function sortResults(hits: LibraryHit[], order: ResultOrder): LibraryHit[] {
  if (order === "relevance") return hits;
  const byTitle = (a: LibraryHit, b: LibraryHit) =>
    a.title.localeCompare(b.title, undefined, { sensitivity: "base" })
    || a.author.localeCompare(b.author, undefined, { sensitivity: "base" });
  const byAuthor = (a: LibraryHit, b: LibraryHit) =>
    a.author.localeCompare(b.author, undefined, { sensitivity: "base" }) || byTitle(a, b);
  const byYear = (a: LibraryHit, b: LibraryHit, newest: boolean) => {
    if (a.year == null && b.year == null) return byTitle(a, b);
    if (a.year == null) return 1;
    if (b.year == null) return -1;
    return newest ? b.year - a.year || byTitle(a, b) : a.year - b.year || byTitle(a, b);
  };
  return [...hits].sort((a, b) => {
    if (order === "title") return byTitle(a, b);
    if (order === "title-desc") return byTitle(b, a);
    if (order === "author") return byAuthor(a, b);
    if (order === "author-desc") return byAuthor(b, a);
    return byYear(a, b, order === "year");
  });
}

export function coverUrl(coverId: number | null, image?: string | null): string | null {
  if (coverId !== null && Number.isInteger(coverId) && coverId > 0) {
    return `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`;
  }
  if (image && /^https:\/\/books\.google(?:usercontent)?\.com\//.test(image)) return image;
  return null;
}

export function bookDocId(workKey: string): string {
  const segment = workKey.split("/").filter(Boolean).pop() ?? workKey;
  return segment.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
}

function text(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, max);
}

function yearOf(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0 || value > 2100) return null;
  return value;
}

function coverOf(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) return null;
  return value;
}

function countOf(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  return Math.round(value);
}

function firstText(value: unknown, max: number): string | null {
  if (typeof value === "string") return text(value, max) || null;
  if (!Array.isArray(value)) return null;
  for (const item of value) {
    const next = typeof item === "string" ? text(item, max) : item && typeof item === "object" && "value" in item && typeof item.value === "string" ? text(item.value, max) : "";
    if (next) return next;
  }
  return null;
}

function seriesKeyOf(value: unknown): string | null {
  const key = firstText(value, 40);
  if (!key) return null;
  return key.startsWith("/series/") ? key : `/series/${key.replace(/^\/+/, "")}`;
}

export function popularityOf(record: { readinglog_count?: unknown; ratings_count?: unknown; edition_count?: unknown }): number {
  const reads = countOf(record.readinglog_count);
  if (reads) return reads;
  const ratings = countOf(record.ratings_count);
  if (ratings) return ratings * 8;
  return countOf(record.edition_count) ?? 0;
}

export function yearLabel(book: { year: number | null; editionYear?: number | null }): string {
  if (book.year && book.editionYear && book.editionYear !== book.year) {
    return `${book.year} · ${book.editionYear} edition`;
  }
  const year = book.editionYear ?? book.year;
  return year ? String(year) : "";
}

const BLURB_LIMIT = 140;
const MARKETING = /\b(bestselling|best-selling|new york times|magnificent|must-read|don't miss|do not miss|#1|number one|from the author of|book \w+ in the|sequel to|bring together|beloved characters|story lines|concluding volume)\b/i;

export function shortBlurb(book: { firstSentence?: string | null; description?: string | null; categories?: string | null }): string | null {
  const sentence = usefulLine(book.firstSentence);
  if (sentence) return clipBlurb(sentence);
  const description = usefulLine(book.description);
  if (description) return clipBlurb(description);
  const category = usefulLine(book.categories);
  return category ? clipBlurb(category) : null;
}

function usefulLine(value: string | null | undefined): string | null {
  const textValue = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (textValue.length < 24) return null;
  if (MARKETING.test(textValue)) return null;
  if (/^["“]/.test(textValue)) return null;
  if (/^(science fiction roman|fiction|novel)\.?$/i.test(textValue)) return null;
  return textValue;
}

function clipBlurb(value: string): string {
  if (value.length <= BLURB_LIMIT) return value;
  const cut = value.slice(0, BLURB_LIMIT);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  if (stop >= 60) return cut.slice(0, stop + 1);
  const space = cut.lastIndexOf(" ");
  return `${(space >= 60 ? cut.slice(0, space) : cut).trim()}…`;
}

export function withShortBlurb<T extends LibraryHit>(book: T): T {
  return { ...book, description: shortBlurb(book) };
}

export function readTextBlurb(value: unknown): string | null {
  const raw = typeof value === "string" ? value : value && typeof value === "object" && "value" in value && typeof value.value === "string" ? value.value : "";
  const clean = raw
    .replace(/<[^>]*>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\(https?:[^)]+\)/g, "$1")
    .replace(/[*_]{1,3}/g, "")
    .replace(/#+\s*/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return clean || null;
}

export function readSearch(payload: unknown, limit = 12): LibraryHit[] {
  if (!payload || typeof payload !== "object" || !("docs" in payload) || !Array.isArray(payload.docs)) return [];
  const hits: LibraryHit[] = [];
  const seen = new Set<string>();
  for (const doc of payload.docs) {
    if (!doc || typeof doc !== "object") continue;
    const record = doc as Record<string, unknown>;
    const id = text(record.key, 80);
    const title = text(record.title, 300);
    if (!id.startsWith("/works/") || !title || seen.has(id)) continue;
    const authors = Array.isArray(record.author_name) ? record.author_name : [];
    const author = text(authors[0], 200) || "Unknown";
    seen.add(id);
    const hit: LibraryHit = {
      id,
      title,
      author,
      year: yearOf(record.first_publish_year),
      coverId: coverOf(record.cover_i),
    };
    const firstSentence = firstText(record.first_sentence, 280);
    const seriesName = firstText(record.series_name, 80);
    const seriesKey = seriesKeyOf(record.series_key);
    const seriesPosition = firstText(record.series_position, 20);
    const coverEditionKey = typeof record.cover_edition_key === "string" && /^OL\d+M$/.test(record.cover_edition_key)
      ? record.cover_edition_key
      : null;
    const popularity = popularityOf(record);
    const editionCount = countOf(record.edition_count);
    if (firstSentence) hit.firstSentence = firstSentence;
    if (seriesName) hit.seriesName = seriesName;
    if (seriesKey) hit.seriesKey = seriesKey;
    if (seriesPosition) hit.seriesPosition = seriesPosition;
    if (coverEditionKey) hit.coverEditionKey = coverEditionKey;
    if (popularity) hit.popularity = popularity;
    if (editionCount) hit.editionCount = editionCount;
    hits.push(hit);
    if (hits.length === limit) break;
  }
  return hits;
}

function editionYearOf(value: unknown): number | null {
  const match = String(value ?? "").match(/\d{4}/);
  const year = match ? Number(match[0]) : NaN;
  return year >= 1000 && year <= 2100 ? year : null;
}

export async function fillEditionYears<T extends LibraryHit>(hits: T[], signal?: AbortSignal, fetchImpl: typeof fetch = fetch): Promise<T[]> {
  return Promise.all(hits.map(async (hit) => {
    if (!hit.coverEditionKey || hit.editionYear) return hit;
    try {
      const response = await fetchImpl(`https://openlibrary.org/books/${hit.coverEditionKey}.json`, { signal });
      if (!response.ok) return hit;
      const payload = await response.json() as { publish_date?: unknown };
      const editionYear = editionYearOf(payload.publish_date);
      return editionYear ? { ...hit, editionYear } : hit;
    } catch (error) {
      if (signal?.aborted) throw error;
      return hit;
    }
  }));
}

export function readBook(id: string, data: Record<string, unknown>): ShelfBook | null {
  const title = text(data.title, 300);
  const workKey = text(data.workKey, 80);
  if (!title || !workKey.startsWith("/works/")) return null;
  return {
    id: workKey || id,
    title,
    author: text(data.author, 200) || "Unknown",
    year: yearOf(data.year),
    coverId: coverOf(data.coverId),
    savedAt: typeof data.savedAt === "number" && data.savedAt > 0 ? data.savedAt : Date.now(),
    description: text(data.description, 480) || null,
    pages: typeof data.pages === "number" && Number.isInteger(data.pages) && data.pages > 0 && data.pages <= 20000 ? data.pages : null,
    publisher: text(data.publisher, 120) || null,
    categories: text(data.categories, 80) || null,
    image: typeof data.image === "string" && /^https:\/\/books\.google(?:usercontent)?\.com\//.test(data.image) ? data.image.slice(0, 300) : null,
  };
}
