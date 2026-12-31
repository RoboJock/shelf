import assert from "node:assert/strict";
import test from "node:test";
import { randomBook } from "./random-book";

test("a random book comes from weekly trending when Open Library answers", async () => {
  const fetchImpl: typeof fetch = async () => new Response(JSON.stringify({
    works: [
      { key: "/works/OL1W", title: "Circe", author_name: ["Madeline Miller"], cover_i: 12, first_publish_year: 2018 },
      { key: "/works/OL2W", title: "Piranesi", author_name: ["Susanna Clarke"], cover_i: 14, first_publish_year: 2020 },
    ],
  }), { status: 200 });
  const book = await randomBook("", fetchImpl);
  assert.ok(book.title === "Circe" || book.title === "Piranesi");
  assert.ok(book.coverId);
});

test("a random book falls back to a public shelf when trending is down", async () => {
  const fetchImpl: typeof fetch = async () => new Response("nope", { status: 503 });
  const book = await randomBook("", fetchImpl);
  assert.match(book.id, /^\/works\/OL\d+W$/);
  assert.ok(book.title);
});
