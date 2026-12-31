"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { coverUrl, type LibraryHit } from "../lib/books";
import { findBooks } from "../lib/search";
import { bookHref } from "../lib/details";
import { rememberSearch } from "../lib/recent";
import { randomBook } from "../lib/random-book";

function CoverThumb({ book }: { book: LibraryHit }) {
  const src = coverUrl(book.coverId)?.replace("-L.jpg", "-S.jpg") ?? null;
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <span className="suggest-cover" aria-hidden="true" />;
  return <img className="suggest-cover" src={src} alt="" onError={() => setFailed(true)} />;
}

export function SearchBox({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const field = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(initial);
  const [preview, setPreview] = useState<LibraryHit[]>([]);
  const [close, setClose] = useState(false);
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const lastRandom = useRef("");

  useEffect(() => {
    setQuery(initial);
    setOpen(false);
  }, [initial]);

  useEffect(() => {
    const typed = query.trim();
    if (typed.length < 2 || typed === initial.trim()) {
      setPreview([]);
      setOpen(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      findBooks(typed, 5, controller.signal, fetch, (result) => {
        if (result.hits.length === 0) return;
        setPreview(result.hits);
        setClose(result.close);
        setOpen(true);
      }).then((result) => {
        setPreview(result.hits);
        setClose(result.close);
        setOpen(result.hits.length > 0);
      }).catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setPreview([]);
        setOpen(false);
      });
    }, 80);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, initial]);

  useEffect(() => {
    if (!open) return;
    function closeMenu(event: PointerEvent) {
      if (!field.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", closeMenu);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", closeMenu);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function go(q: string) {
    const next = q.trim();
    if (!next) return;
    setOpen(false);
    rememberSearch(next, localStorage);
    router.push(`/search?q=${encodeURIComponent(next)}`);
  }

  return (
    <form
      className="search"
      onSubmit={(event) => {
        event.preventDefault();
        go(query);
      }}
    >
      <div className={open ? "search-field open" : "search-field"} ref={field}>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => {
            if (preview.length > 0 && query.trim() !== initial.trim()) setOpen(true);
          }}
          placeholder="Title or author"
          aria-label="Search for a book"
          aria-expanded={open}
          aria-controls="search-preview"
          autoComplete="off"
        />
        <button
          type="button"
          className="search-die"
          aria-label="Random book"
          disabled={picking}
          onClick={() => {
            setPicking(true);
            setOpen(false);
            void randomBook(lastRandom.current).then((book) => {
              lastRandom.current = book.id;
              router.push(bookHref(book.id, book.coverId));
            }).catch(() => {
              setPicking(false);
            }).finally(() => setPicking(false));
          }}
        >
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 3.5 28.5 10 16 16.5 3.5 10 Z" fillOpacity="0.16" />
            <path d="M3.5 10 16 16.5 16 29 3.5 22.5 Z" fillOpacity="0.08" />
            <path d="M28.5 10 16 16.5 16 29 28.5 22.5 Z" fillOpacity="0.28" />
            <circle cx="16" cy="10" r="1.35" />
            <circle cx="8.2" cy="15.2" r="1.15" />
            <circle cx="11.4" cy="21.6" r="1.15" />
            <circle cx="20.6" cy="13.4" r="1.15" />
            <circle cx="22.2" cy="18.2" r="1.15" />
            <circle cx="23.8" cy="23" r="1.15" />
          </svg>
          <span className="random-tip">Random book</span>
        </button>
        {open ? (
          <ul className="suggest" id="search-preview" role="listbox">
            {close ? <li className="suggest-label">Close matches</li> : null}
            {preview.map((hit) => (
              <li key={hit.id} role="none">
                <button type="button" role="option" onClick={() => { rememberSearch(hit.title, localStorage); router.push(bookHref(hit.id, hit.coverId)); }}>
                  <CoverThumb book={hit} />
                  <span>{hit.title}</span>
                  <small>{hit.author}{hit.year ? ` · ${hit.year}` : ""}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <button type="submit">Search</button>
    </form>
  );
}
