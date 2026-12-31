import { readFile, writeFile } from "node:fs/promises";
import { publicShelves } from "../src/lib/public-shelves";

interface CatalogBook {
  title: string;
  author: string;
  year: number;
  coverId: number;
}

interface CatalogFile {
  updated: string;
  books: Record<string, CatalogBook>;
}

async function getJson(url: string): Promise<unknown | null> {
  const response = await fetch(url);
  if (!response.ok) return null;
  return response.json();
}

async function coverWorks(coverId: number): Promise<boolean> {
  try {
    const response = await fetch(`https://covers.openlibrary.org/b/id/${coverId}-M.jpg`, { method: "HEAD" });
    return response.ok;
  } catch {
    return false;
  }
}

async function refreshBook(id: string, current: CatalogBook): Promise<CatalogBook> {
  const work = await getJson(`https://openlibrary.org${id}.json`) as Record<string, unknown> | null;
  if (!work) return current;
  if (await coverWorks(current.coverId)) return current;
  const covers = Array.isArray(work.covers) ? work.covers : [];
  const coverId = covers.find((value) => typeof value === "number" && value > 0);
  return typeof coverId === "number" ? { ...current, coverId } : current;
}

async function main() {
  const path = new URL("../src/lib/catalog.json", import.meta.url);
  const current = JSON.parse(await readFile(path, "utf8")) as CatalogFile;
  const books: Record<string, CatalogBook> = { ...current.books };

  for (const shelf of publicShelves) {
    for (const book of shelf.books) {
      const existing = books[book.id] ?? {
        title: book.title,
        author: book.author,
        year: book.year ?? 0,
        coverId: book.coverId ?? 0,
      };
      books[book.id] = await refreshBook(book.id, existing);
    }
  }

  const next: CatalogFile = {
    updated: new Date().toISOString().slice(0, 10),
    books,
  };
  await writeFile(path, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`Catalogue checked ${next.updated}.`);
}

void main();
