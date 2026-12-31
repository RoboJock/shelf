import assert from "node:assert/strict";
import test from "node:test";
import { readEditions, versionFacts } from "./editions";

test("published versions keep covers, years, and publishers", () => {
  const versions = readEditions({
    entries: [
      {
        key: "/books/OL1M",
        title: "Dune",
        publish_date: "2006",
        publishers: ["Ace"],
        physical_format: "Paperback",
        languages: [{ key: "/languages/eng" }],
        covers: [11481354],
        number_of_pages: 535,
      },
      {
        key: "/books/OL2M",
        title: "Dune",
        publish_date: "1965",
        publishers: ["Chilton"],
        physical_format: "Hardcover",
        languages: [{ key: "/languages/eng" }],
        covers: [15244952],
      },
      {
        key: "/books/OL3M",
        title: "Dune audio",
        physical_format: "Audio CD",
        covers: [1],
      },
    ],
  }, { coverId: 11481354 });
  assert.equal(versions.length, 2);
  assert.equal(versions[0]?.coverId, 11481354);
  assert.equal(versions[0]?.year, 2006);
  assert.equal(versionFacts(versions[0]!), "2006 · Ace · Paperback · 535 pages");
  assert.equal(versions[1]?.publisher, "Chilton");
});

test("English versions with covers come before translations", () => {
  const versions = readEditions({
    entries: [
      {
        key: "/books/OL9M",
        title: "Dune Çöl Gezegeni",
        publish_date: "2002",
        publishers: ["Sarmal"],
        languages: [{ key: "/languages/tur" }],
        covers: [15771168],
      },
      {
        key: "/books/OL7M",
        title: "Dune - tome 1",
        publish_date: "2021",
        publishers: ["POCKET"],
        covers: [222],
      },
      {
        key: "/books/OL8M",
        title: "Dune",
        publish_date: "1990",
        publishers: ["Ace"],
        languages: [{ key: "/languages/eng" }],
        covers: [111],
      },
    ],
  }, { title: "Dune" });
  assert.deepEqual(versions.map((version) => version.id), ["/books/OL8M", "/books/OL7M", "/books/OL9M"]);
  assert.equal(versions[2]?.language, "Turkish");
});
