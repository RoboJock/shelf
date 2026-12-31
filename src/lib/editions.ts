export interface BookVersion {
  id: string;
  title: string;
  year: number | null;
  coverId: number | null;
  publisher: string | null;
  format: string | null;
  language: string | null;
  pages: number | null;
  editionName: string | null;
}

const LANGUAGE_NAMES: Record<string, string> = {
  eng: "English",
  fre: "French",
  ger: "German",
  spa: "Spanish",
  ita: "Italian",
  por: "Portuguese",
  rus: "Russian",
  jpn: "Japanese",
  chi: "Chinese",
  dut: "Dutch",
  swe: "Swedish",
  pol: "Polish",
  tur: "Turkish",
  rum: "Romanian",
  heb: "Hebrew",
  ara: "Arabic",
  kor: "Korean",
  cze: "Czech",
  hun: "Hungarian",
  gre: "Greek",
  nor: "Norwegian",
  dan: "Danish",
  fin: "Finnish",
};

function text(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, max);
}

function yearOf(value: unknown): number | null {
  const match = String(value ?? "").match(/\d{4}/);
  const year = match ? Number(match[0]) : NaN;
  return year >= 1000 && year <= 2100 ? year : null;
}

function coverOf(value: unknown): number | null {
  if (!Array.isArray(value)) return null;
  const cover = value.find((item) => typeof item === "number" && Number.isInteger(item) && item > 0);
  return typeof cover === "number" ? cover : null;
}

function languageOf(value: unknown): string | null {
  if (!Array.isArray(value)) return null;
  for (const item of value) {
    const key = item && typeof item === "object" && "key" in item && typeof item.key === "string" ? item.key : "";
    const code = key.split("/").pop() ?? "";
    if (!code) continue;
    return LANGUAGE_NAMES[code] ?? code;
  }
  return null;
}

function audioLike(record: Record<string, unknown>): boolean {
  const format = text(record.physical_format, 80);
  const title = text(record.title, 300);
  return /audio|mp3|compact disc|\bcd\b|sound recording|cassette/i.test(`${format} ${title}`);
}

function infoScore(version: BookVersion): number {
  return (version.coverId ? 8 : 0)
    + (version.publisher ? 2 : 0)
    + (version.format ? 1 : 0)
    + (version.year ? 1 : 0)
    + (version.pages ? 1 : 0);
}

function titleKey(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "");
}

function readEdition(record: Record<string, unknown>): BookVersion | null {
  const id = text(record.key, 80);
  const title = text(record.title, 300);
  if (!id.startsWith("/books/") || !title || audioLike(record)) return null;
  const publishers = Array.isArray(record.publishers) ? record.publishers : [];
  return {
    id,
    title,
    year: yearOf(record.publish_date),
    coverId: coverOf(record.covers),
    publisher: text(publishers[0], 120) || null,
    format: text(record.physical_format, 40) || null,
    language: languageOf(record.languages),
    pages: typeof record.number_of_pages === "number" && Number.isInteger(record.number_of_pages) && record.number_of_pages > 0
      ? record.number_of_pages
      : null,
    editionName: text(record.edition_name, 80) || null,
  };
}

function titleScore(version: BookVersion, workTitle?: string | null): number {
  if (!workTitle) return 0;
  const wanted = titleKey(workTitle);
  const listed = titleKey(version.title);
  if (!wanted || !listed) return 0;
  if (listed === wanted) return 2;
  if (listed.startsWith(wanted) || wanted.startsWith(listed)) return 1;
  return 0;
}

export function readEditions(payload: unknown, options: { coverEditionKey?: string | null; coverId?: number | null; title?: string | null; limit?: number } = {}): BookVersion[] {
  const entries = payload && typeof payload === "object" && Array.isArray((payload as { entries?: unknown[] }).entries)
    ? (payload as { entries: unknown[] }).entries
    : [];
  const versions: BookVersion[] = [];
  const byCover = new Map<number, number>();
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const version = readEdition(record);
    if (!version) continue;
    if (version.coverId) {
      const existing = byCover.get(version.coverId);
      if (existing !== undefined) {
        if (infoScore(version) > infoScore(versions[existing])) versions[existing] = version;
        continue;
      }
      byCover.set(version.coverId, versions.length);
    }
    versions.push(version);
  }

  const currentKey = options.coverEditionKey ? `/books/${options.coverEditionKey.replace(/^\/books\//, "")}` : "";
  const currentCover = options.coverId && options.coverId > 0 ? options.coverId : null;
  const ranked = [...versions].sort((a, b) => {
    const aCurrent = (currentKey && a.id === currentKey) || (currentCover !== null && a.coverId === currentCover) ? 1 : 0;
    const bCurrent = (currentKey && b.id === currentKey) || (currentCover !== null && b.coverId === currentCover) ? 1 : 0;
    if (aCurrent !== bCurrent) return bCurrent - aCurrent;
    const aCover = a.coverId ? 1 : 0;
    const bCover = b.coverId ? 1 : 0;
    if (aCover !== bCover) return bCover - aCover;
    const aEnglish = a.language === "English" ? 2 : a.language === null && titleScore(a, options.title) === 2 ? 1 : 0;
    const bEnglish = b.language === "English" ? 2 : b.language === null && titleScore(b, options.title) === 2 ? 1 : 0;
    if (aEnglish !== bEnglish) return bEnglish - aEnglish;
    const aMatch = titleScore(a, options.title);
    const bMatch = titleScore(b, options.title);
    if (aMatch !== bMatch) return bMatch - aMatch;
    return (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title);
  });
  return ranked.slice(0, options.limit ?? 24);
}

export async function loadEditions(
  workKey: string,
  options: { coverEditionKey?: string | null; coverId?: number | null; title?: string | null } = {},
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<BookVersion[]> {
  if (!workKey.startsWith("/works/")) return [];
  const response = await fetchImpl(`https://openlibrary.org${workKey}/editions.json?${new URLSearchParams({ limit: "100" })}`, { signal });
  if (!response.ok) return [];
  const payload = await response.json() as { entries?: unknown[] };
  const versions = readEditions(payload, options);
  const currentKey = options.coverEditionKey ? `/books/${options.coverEditionKey.replace(/^\/books\//, "")}` : "";
  if (!currentKey || versions.some((version) => version.id === currentKey || (options.coverId && version.coverId === options.coverId))) {
    return versions;
  }
  try {
    const editionResponse = await fetchImpl(`https://openlibrary.org${currentKey}.json`, { signal });
    if (!editionResponse.ok) return versions;
    const edition = await editionResponse.json();
    const entries = Array.isArray(payload.entries) ? payload.entries : [];
    return readEditions({ entries: [edition, ...entries] }, options);
  } catch (error) {
    if (signal?.aborted) throw error;
    return versions;
  }
}

export function versionFacts(version: BookVersion): string {
  return [
    version.year ? String(version.year) : "",
    version.publisher ?? "",
    version.format ?? "",
    version.language && version.language !== "English" ? version.language : "",
    version.pages ? `${version.pages} pages` : "",
    version.editionName ?? "",
  ].filter(Boolean).join(" · ");
}
