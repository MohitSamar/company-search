// Runs every search in difficult-searches.csv and checks the companies found.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildIndex, parseCsv, search, suggest } from "../search.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const companies = parseCsv(read("../companies.csv"));
const index = buildIndex(companies);
const numbers = (results) => results.map((r) => r.company.company_number);

test("the list loads completely", () => {
  assert.equal(companies.length, 600);
  assert.ok(companies.every((c) => c.name && c.state && c.status && c.paid_up_capital_inr));
});

for (const row of parseCsv(read("difficult-searches.csv"))) {
  if (row.expected_count === "") continue; // odd input, checked below
  test(`${row.id}. ${row.type}: ${row.search}`, () => {
    const { results } = search(row.search, index);
    const shown = results.filter(
      ({ company }) =>
        (!row.state_filter || company.state === row.state_filter) &&
        (!row.status_filter || company.status === row.status_filter)
    );
    const expected = row.expected_company_numbers.split("; ").filter(Boolean);
    assert.deepEqual(numbers(shown).sort(), expected.sort());
    // current holders of a name come before former ones
    const old = results.map((r) => r.matchedOld);
    assert.deepEqual(old, [...old].sort((a, b) => a - b));
  });
}

const first = (text) => search(text, index).results[0]?.company.name;

test("an exact name comes first", () => {
  assert.equal(first("girnar infra (india) limited"), "Girnar Infra (India) Limited");
  assert.equal(first("Udayan Healthcare Limited"), "Udayan Healthcare Limited");
});

test("a plain name beats the same name with India added", () => {
  assert.equal(first("girnar infra"), "Girnar Infra Private Limited");
});

test("odd input", () => {
  assert.equal(search("", index).kind, "all");
  assert.equal(search("   ", index).kind, "all");
  assert.equal(search("Private Limited", index).kind, "broad");
  assert.equal(search("z".repeat(500), index).results.length, 0);
  assert.equal(search("%%% !!", index).kind, "unreadable");
  assert.equal(search("गिरनार", index).kind, "unreadable");
  assert.equal(search("Girnar ".repeat(80), index).results.length > 0, true);
});

test("a company number inside a sentence, or with a wrong digit", () => {
  const cin = "U91543WB1991PTC100411";
  assert.deepEqual(numbers(search(`CIN: ${cin}, Kolkata`, index).results), [cin]);
  const slip = search("U91543WB1991PTC100412", index);
  assert.deepEqual(numbers(slip.results), [cin]);
  assert.equal(slip.close, true);
});

test("a state or year in the search narrows it", () => {
  const { results } = search("Manthan Logistics Telangana 1997", index);
  assert.deepEqual(numbers(results), ["U16488TG1997PTC100685"]);
});

test("a wrong digit is marked in the number", () => {
  const wrong = (text) => search(text, index).results[0].wrongPlaces;
  assert.deepEqual(wrong("U91543WB1991PTC100412"), [20]); // last digit
  assert.deepEqual(wrong("U91543WB1991PTC100141"), [18, 19]); // two digits swapped
  assert.deepEqual(wrong("U91543WB1991PTC10041"), []); // one missing: nothing to line up
  assert.deepEqual(wrong("U91543WB1991PTC1OO411"), []); // O for zero is not a mistake
});

test("a company name is found inside a long text", () => {
  const letter = (name) =>
    `Notice to M/s ${name}, having its registered office at Plot 14, Okhla Phase 2, New Delhi 110020`;
  const one = search(letter("Girnar Infra (India) Limited"), index);
  assert.equal(one.kind, "text");
  assert.deepEqual(one.used, ["Girnar Infra (India) Limited"]);
  assert.deepEqual(numbers(one.results), ["U75355DL2019PLC103562"]);

  // misspelt, and only a former name
  const old = search(letter("Falconary Electricals Pvt. Ltd."), index);
  assert.deepEqual(numbers(old.results), ["U42591UP2003PTC160965"]);

  // a name typed as two words
  const spaced = search(letter("Lotus Field Software Pvt Ltd"), index);
  assert.deepEqual(numbers(spaced.results).sort(), ["U38073MH1994PTC124797", "U53389TG2014PTC159869"]);

  // two companies in one text
  const two = search("Transfer from Girnar Infra (India) Limited to Quillon Software Private Limited today", index);
  assert.equal(two.used.length, 2);
  assert.equal(two.results.length, 2);

  // ordinary sentences are not company names
  const none = search("We are looking at infra India trading and other software foods in general", index);
  assert.equal(none.results.length, 0);
});

test("a number inside a long text says what was used", () => {
  const cin = "U91543WB1991PTC100411";
  assert.deepEqual(search(`Our CIN is ${cin} as printed`, index).used, [cin]);
  assert.deepEqual(search(cin, index).used, []);
});

test("suggestions name the missing word and keep the ones we know", () => {
  const { missing, ideas } = suggest("Girnar Motors", index);
  assert.deepEqual(missing, ["motors"]);
  assert.deepEqual(ideas, [{ phrase: "girnar", count: 24 }]);
  assert.deepEqual(suggest("Tata Motors", index), { missing: ["tata", "motors"], ideas: [] });
});

test("words that are built into JavaScript are just words", () => {
  for (const word of ["constructor", "girnar constructor", "__proto__", "toString", "hasOwnProperty"]) {
    assert.equal(search(word, index).results.length, 0);
    suggest(word, index);
  }
});

test("typing any name letter by letter never shows 'no match'", () => {
  const names = companies.flatMap((c) => [c.name, c.old_name]).filter(Boolean);
  const typed = new Set(names.flatMap((name) => {
    const short = name.replace("Private", "Pvt").replace("Limited", "Ltd");
    return [name, short].flatMap((text) => [...text].map((_, i) => text.slice(0, i + 1)));
  }));
  const misses = [...typed].filter((text) => search(text, index).results.length === 0);
  assert.deepEqual(misses, []);
});

test("a company number is found with words around it", () => {
  const cin = "U91543WB1991PTC100411";
  for (const text of [
    "CIN: 100411",
    "No. 100411",
    "Girnar 100411",
    "CIN: U91543 WB 1991 PTC 100411",
    "CIN: U91543WB1991PTC1OO411",
  ]) {
    assert.deepEqual(numbers(search(text, index).results), [cin], text);
  }
  // a PIN code in a letter is not a company number, even when one ends the same way
  assert.ok(companies.some((c) => c.company_number.endsWith("110001")));
  const letter = search("Please write to our office at Connaught Place, New Delhi 110001", index);
  assert.equal(letter.results.length, 0);
});

test("suggestions count only what the filters allow", () => {
  const inKerala = ({ company }) => company.state === "Kerala";
  const [idea] = suggest("Girnar Motors", index, inKerala).ideas;
  assert.equal(idea.count, search("Girnar", index).results.filter(inKerala).length);
  assert.deepEqual(suggest("Girnar Motors", index, () => false).ideas, []);
});
