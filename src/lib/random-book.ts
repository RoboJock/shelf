import { publicShelves } from "./public-shelves";
import { readSearch, type LibraryHit } from "./books";

function fromShelves(previousId: string): LibraryHit | null {
  const books = publicShelves.flatMap((shelf) => shelf.books).filter((book) => book.id !== previousId && book.coverId);
  const pick = books[Math.floor(Math.random() * books.length)];
  return pick ? { id: pick.id, title: pick.title, author: pick.author, year: pick.year, coverId: pick.coverId } : null;
}

export async function randomBook(previousId = "", fetchImpl: typeof fetch = fetch): Promise<LibraryHit> {
  try {
    const response = await fetchImpl("https://openlibrary.org/trending/weekly.json?limit=40");
    if (response.ok) {
      const payload = await response.json() as { works?: unknown[] };
      const hits = readSearch({ docs: payload.works ?? [] }, 40).filter((hit) => hit.coverId && hit.id !== previousId);
      const pick = hits[Math.floor(Math.random() * hits.length)];
      if (pick) return pick;
    }
  } catch {
    // The public shelves still give a book when trending is unavailable.
  }
  const fallback = fromShelves(previousId);
  if (!fallback) throw new Error("A random book is not available right now.");
  return fallback;
}
