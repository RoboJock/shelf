"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { coverUrl, resultOrders, sortResults, type BookDetails, type LibraryHit, type ResultOrder } from "../lib/books";
import type { BookShelf } from "../lib/backend";
import { enrichBooks } from "../lib/google-books";
import { useShelf } from "./AppShell";
import { bookHref, loadSeriesBooks, seriesPlace, seriesWikipedia, type RelatedBook } from "../lib/details";
import { loadEditions, versionFacts, type BookVersion } from "../lib/editions";
import { PlaceBook } from "./PlaceBook";

export function Cover({ book }: { book: { title: string; coverId: number | null; image?: string | null } }) {
  const primary = coverUrl(book.coverId);
  const backup = coverUrl(null, book.image);
  const preferred = primary || backup;
  const [src, setSrc] = useState(preferred);
  useEffect(() => {
    setSrc(preferred);
  }, [preferred]);
  if (!src) return <div className="cover-fallback">{book.title}</div>;
  return <img className="cover" src={src} alt="" onError={() => setSrc(src === primary ? backup : null)} />;
}

export function BookFacts({ book }: { book: BookDetails }) {
  const meta = [book.pages ? `${book.pages} pages` : "", book.publisher ?? "", book.categories ?? ""].filter(Boolean);
  if (!book.description && meta.length === 0) return null;
  return (
    <>
      {book.description ? <p className="blurb">{book.description}</p> : null}
      {meta.length > 0 ? <p className="meta">{meta.join(" · ")}</p> : null}
    </>
  );
}

export function SeriesPeek({ name, seriesKey, position }: { name: string; seriesKey: string; position?: string | null }) {
  const [open, setOpen] = useState(false);
  const [books, setBooks] = useState<RelatedBook[] | null>(null);
  const [wiki, setWiki] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setStatus("");
    void Promise.all([
      loadSeriesBooks(seriesKey, controller.signal),
      seriesWikipedia(name, controller.signal),
    ]).then(([next, link]) => {
      if (controller.signal.aborted) return;
      setBooks(next);
      setWiki(link);
      if (next.length === 0 && !link) setStatus("The books in this series could not be loaded.");
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof Error && error.name === "AbortError") return;
      setStatus("The books in this series could not be loaded.");
    });
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      controller.abort();
      document.removeEventListener("keydown", onKey);
    };
  }, [open, name, seriesKey]);

  return (
    <>
      <p className="series-line">{seriesPlace(name, position ?? null)}</p>
      <button type="button" className="quiet series-open" onClick={() => setOpen(true)}>Series</button>
      {open ? (
        <div className="picker-back" onClick={() => setOpen(false)}>
          <div className="picker series-pop" role="dialog" aria-label={`${name} series`} onClick={(event) => event.stopPropagation()}>
            <h2>{name}</h2>
            {wiki ? <p><a href={wiki} target="_blank" rel="noopener noreferrer">Wikipedia</a></p> : null}
            {books === null && !status ? <p className="status">Loading the series…</p> : null}
            {status ? <p className="status">{status}</p> : null}
            {books && books.length > 0 ? (
              <ol className="series-list">
                {books.map((book) => (
                  <li key={book.id}>
                    <Link href={bookHref(book.id, book.coverId)} onClick={() => setOpen(false)}>
                      {book.position && /^\d+$/.test(book.position) ? `${book.position}. ` : ""}{book.title}
                    </Link>
                    <span>{book.author}{book.year ? ` · ${book.year}` : ""}</span>
                  </li>
                ))}
              </ol>
            ) : null}
            <button type="button" className="quiet" onClick={() => setOpen(false)}>Close</button>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function VersionsPeek({
  workId,
  title,
  coverEditionKey,
  coverId,
}: {
  workId: string;
  title: string;
  coverEditionKey?: string | null;
  coverId?: number | null;
}) {
  const [open, setOpen] = useState(false);
  const [versions, setVersions] = useState<BookVersion[] | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setStatus("");
    void loadEditions(workId, { coverEditionKey, coverId, title }, controller.signal).then((next) => {
      if (controller.signal.aborted) return;
      setVersions(next);
      if (next.length === 0) setStatus("The other versions of this book could not be loaded.");
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof Error && error.name === "AbortError") return;
      setStatus("The other versions of this book could not be loaded.");
    });
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      controller.abort();
      document.removeEventListener("keydown", onKey);
    };
  }, [open, workId, coverEditionKey, coverId, title]);

  return (
    <>
      <button type="button" className="quiet series-open" onClick={() => setOpen(true)}>Versions</button>
      {open ? (
        <div className="picker-back" onClick={() => setOpen(false)}>
          <div className="picker versions-pop" role="dialog" aria-label={`${title} versions`} onClick={(event) => event.stopPropagation()}>
            <h2>Versions</h2>
            <p>{title}</p>
            {versions === null && !status ? <p className="status">Loading versions…</p> : null}
            {status ? <p className="status">{status}</p> : null}
            {versions && versions.length > 0 ? (
              <div className="version-grid">
                {versions.map((version) => (
                  <Link key={version.id} href={bookHref(workId, version.coverId)} className="version-card" onClick={() => setOpen(false)}>
                    <Cover book={{ title: version.title, coverId: version.coverId }} />
                    <strong>{version.title}</strong>
                    <span>{versionFacts(version) || "Published version"}</span>
                  </Link>
                ))}
              </div>
            ) : null}
            <button type="button" className="quiet" onClick={() => setOpen(false)}>Close</button>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function HitSection({
  title,
  hits,
  note,
  empty,
  order = "relevance",
  onOrder,
}: {
  title: string;
  hits: LibraryHit[];
  note?: string;
  empty?: string;
  order?: ResultOrder;
  onOrder?: (order: ResultOrder) => void;
}) {
  const [picking, setPicking] = useState<LibraryHit | null>(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const orderRef = useRef<HTMLDivElement>(null);
  const shown = sortResults(hits, order);
  const orderLabel = resultOrders.find((item) => item.id === order)?.label ?? "Relevance";

  useEffect(() => {
    if (!orderOpen) return;
    function close(event: PointerEvent) {
      if (!orderRef.current?.contains(event.target as Node)) setOrderOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOrderOpen(false);
    }
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [orderOpen]);

  return (
    <section>
      <div className="section">
        <h2>{title}</h2>
        <span>{hits.length} {hits.length === 1 ? "result" : "results"}</span>
        {onOrder ? (
          <div className="sort" ref={orderRef}>
            <button
              type="button"
              className="sort-button"
              aria-expanded={orderOpen}
              aria-haspopup="menu"
              onClick={() => setOrderOpen((open) => !open)}
            >
              <span>{orderLabel}</span>
              <Chevron open={orderOpen} />
            </button>
            {orderOpen ? (
              <ul className="sort-menu" role="menu">
                {resultOrders.map((item) => (
                  <li key={item.id} role="none">
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={item.id === order}
                      onClick={() => {
                        onOrder(item.id);
                        setOrderOpen(false);
                      }}
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
      {note ? <p className="status">{note}</p> : null}
      {shown.length === 0 && empty ? <p className="empty">{empty}</p> : (
        <div className="books">
          {shown.map((hit) => (
            <article key={hit.id} className="book hit">
              <Link href={bookHref(hit.id, hit.coverId)} className="book-link" aria-label={hit.title}><Cover book={hit} /></Link>
              <h3><Link href={bookHref(hit.id, hit.coverId)}>{hit.title}</Link></h3>
              <p>{hit.author}{hit.year ? ` · ${hit.year}` : ""}</p>
              {hit.seriesName && hit.seriesKey ? <SeriesPeek name={hit.seriesName} seriesKey={hit.seriesKey} position={hit.seriesPosition} /> : null}
              {(hit.editionCount ?? 0) > 1 ? <VersionsPeek workId={hit.id} title={hit.title} coverEditionKey={hit.coverEditionKey} coverId={hit.coverId} /> : null}
              <button type="button" onClick={() => setPicking(hit)}>Save</button>
            </article>
          ))}
        </div>
      )}
      {picking ? <ShelfPicker hit={picking} onClose={() => setPicking(null)} /> : null}
    </section>
  );
}

export function ShelfPicker({ hit, onClose }: { hit: LibraryHit; onClose: () => void }) {
  const { backend, shelves, refreshShelves } = useShelf();
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  const [placing, setPlacing] = useState(false);

  async function saveTo(shelf: BookShelf) {
    setStatus("");
    try {
      const [full] = await enrichBooks([hit]);
      await backend.saveBook(full ?? hit, shelf.id);
      refreshShelves();
      setPlacing(true);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save that book.");
    }
  }

  if (placing) return <PlaceBook onDone={onClose} />;

  return (
    <div className="picker-back" onClick={onClose}>
      <div className="picker" role="dialog" aria-label="Choose a shelf" onClick={(event) => event.stopPropagation()}>
        <h2>Save to a shelf</h2>
        <p>{hit.title}</p>
        <div className="choices">
          {shelves.filter((shelf) => shelf.access !== "viewer").map((shelf) => (
            <button key={shelf.id} type="button" onClick={() => void saveTo(shelf)}>{shelf.name}</button>
          ))}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setStatus("");
            void backend.createShelf(draft).then(async (shelf) => {
              const [full] = await enrichBooks([hit]);
              await backend.saveBook(full ?? hit, shelf.id);
              setDraft("");
              refreshShelves();
              setPlacing(true);
            }).catch((error: unknown) => {
              setStatus(error instanceof Error ? error.message : "Could not create that shelf.");
            });
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            aria-label="New shelf name"
            placeholder="New shelf"
            maxLength={40}
            required
          />
          <button type="submit">Create</button>
        </form>
        {status ? <p className="status">{status}</p> : null}
        <button type="button" className="quiet" onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

export function Chevron({ open }: { open: boolean }) {
  return (
    <svg className={open ? "sort-chevron open" : "sort-chevron"} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3.2 6.1 8 10.9l4.8-4.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
