// The search itself. No page code in here, so it can be tested on its own.
//
// How a search works:
//   1. If the text looks like a company number, match on the number.
//   2. Otherwise split the text into words, and for each word find the words
//      in our list that it could mean (exact, then by sound, then by typo).
//   3. A company matches when EVERY word typed is found in its current name,
//      or every word is found in its old name.
//   4. Current names come first, then old names.
//   5. If a long text matches nothing as a whole, look for company names inside it.

// Words that nearly every company has. They never decide if a company matches.
const LEGAL_WORDS = new Set(["private", "limited", "company", "co", "ms"]);
// A Map, not a plain object: a plain object also answers to built-in names like "constructor".
const SHORT_FORMS = new Map([["pvt", "private"], ["pte", "private"], ["ltd", "limited"]]);
const ENDINGS = ["pvt", "pte", "ltd", "private", "limited"];
const LONG_TEXT = 6; // words

// "U91543WB1991PTC100411", also with spaces in it, or O typed for 0 and I or L for 1
const FULL_NUMBER = /[LU]\s*[\dOIL]{5}\s*[A-Z]{2}\s*[\dOIL]{4}\s*[A-Z]{3}\s*[\dOIL]{6}/;

// ---------- Reading the list ----------

// Turns CSV text into an array of objects. Handles "quoted, values".
export function parseCsv(text) {
  const rows = text.trim().split(/\r?\n/).map((line) =>
    [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) =>
      m[1] !== undefined ? m[1].replaceAll('""', '"') : m[2]
    )
  );
  const headings = rows.shift();
  return rows.map((row) =>
    Object.fromEntries(headings.map((heading, i) => [heading, row[i] ?? ""]))
  );
}

// Prepares the list once, so each search is quick.
export function buildIndex(companies) {
  const vocabulary = new Set(); // every word used in any name, current or old
  const nameCount = new Map(); // how many companies have each exact name

  const entries = companies.map((company) => {
    const words = toWords(company.name);
    const oldWords = toWords(company.old_name);
    [...words, ...oldWords].forEach((word) => vocabulary.add(word));
    nameCount.set(company.name, (nameCount.get(company.name) ?? 0) + 1);
    return {
      company,
      words,
      oldWords,
      state: company.state.toLowerCase(),
      year: company.incorporated.slice(0, 4),
    };
  });

  const states = [...new Set(entries.map((entry) => entry.state))];
  return { entries, states, nameCount, vocabulary: [...vocabulary] };
}

// "Girnar Infra (India) Pvt. Ltd." -> ["girnar", "infra", "india", "private", "limited"]
export function toWords(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // é -> e
    .replace(/\bm\/s\b/g, " ") // "M/s Girnar"
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((word) => SHORT_FORMS.get(word) ?? word);
}

// ---------- Comparing two words ----------

// Spellings that sound alike become the same: "Yashodip" and "Yashodeep".
function soundOf(word) {
  return word
    .replace(/ph/g, "f")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/w/g, "v")
    .replace(/y/g, "i")
    .replace(/c/g, "k")
    .replace(/([bdgkpst])h/g, "$1")
    .replace(/(.)\1+/g, "$1"); // doubled letters
}

// How many typos turn one word into the other? A typo is one letter added,
// missing or changed, or two neighbouring letters swapped.
export function countTypos(a, b) {
  const gap = Math.abs(a.length - b.length);
  if (gap > 2) return gap; // already too many, and keeps very long input quick
  const grid = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= b.length; j++) grid[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const changed = a[i - 1] === b[j - 1] ? 0 : 1;
      grid[i][j] = Math.min(
        grid[i - 1][j] + 1,
        grid[i][j - 1] + 1,
        grid[i - 1][j - 1] + changed
      );
      const swapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
      if (swapped) grid[i][j] = Math.min(grid[i][j], grid[i - 2][j - 2] + 1);
    }
  }
  return grid[a.length][b.length];
}

// Longer words may have more typos. Very short ones must be right.
function typosAllowed(word) {
  if (word.length <= 3) return 0;
  return word.length <= 6 ? 1 : 2;
}

// Which words in our list could this typed word mean?
// Stops at the first step that finds something, so a correctly spelt word
// never brings in lookalikes.
function meanings(typed, vocabulary) {
  // Exact, or the start of a longer word ("chem" -> "chemicals")
  const direct = vocabulary.filter((word) => word.startsWith(typed));
  if (direct.length) return { words: direct, close: false };

  if (typed.length < 4) return { words: [], close: false };

  // Sounds the same
  const sound = soundOf(typed);
  const alike = sound.length < 4
    ? [] // too little left to compare: "zzzzzz" is just "z"
    : vocabulary.filter((word) => soundOf(word).startsWith(sound));
  if (alike.length) return { words: alike, close: true };

  // Fewest typos wins
  let best = typosAllowed(typed);
  let words = [];
  for (const word of vocabulary) {
    const typos = Math.min(countTypos(typed, word), countTypos(sound, soundOf(word)));
    if (typos < best) words = [];
    if (typos <= best) {
      best = typos;
      words.push(word);
    }
  }
  // Still typing, with a typo so far: "blupe" on the way to "blupeak"
  if (!words.length && typed.length >= 5) {
    words = vocabulary.filter((word) => countTypos(typed, word.slice(0, typed.length + 1)) <= 1);
  }
  return { words, close: words.length > 0 };
}

function isLegalWord(word) {
  if (LEGAL_WORDS.has(word)) return true;
  return word.length >= 5 && ["private", "limited"].some((legal) => countTypos(word, legal) <= 1);
}

// Fixes spaces in the wrong place: "lotus field" -> "lotusfield",
// "girnarinfra" -> "girnar infra".
function fixSpacing(words, vocabulary) {
  const known = (word) => vocabulary.includes(word);
  const fixed = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const next = words[i + 1];
    const joined = word + next;
    const canJoin = next && word.length >= 3 && next.length >= 3 && !known(next);
    if (canJoin && vocabulary.some((v) => countTypos(joined, v) <= 1)) {
      fixed.push(joined);
      i++;
      continue;
    }
    const split = [...word].findIndex(
      (_, at) => known(word.slice(0, at)) && known(word.slice(at))
    );
    if (split > 0) fixed.push(word.slice(0, split), word.slice(split));
    else fixed.push(word);
  }
  return fixed;
}

// ---------- Company numbers ----------

// People type O for 0 and I or L for 1, so treat them as the same.
function plainNumber(text) {
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
}

function searchByNumber(text, entries) {
  const inside = text.toUpperCase().match(FULL_NUMBER); // "CIN: U91543..." or a longer sentence
  const typed = plainNumber(inside ? inside[0] : text);
  const used = typed === plainNumber(text) ? [] : [inside[0]];
  const digits = text.replace(/\D/g, "").length;
  if (digits < 3 || typed.length < 4) return null;

  const found = entries.filter((e) => plainNumber(e.company.company_number).includes(typed));
  if (found.length) return { found, close: false, used };

  // A full number with a slip or two in it
  if (typed.length >= 19 && typed.length <= 23) {
    const near = entries.filter(
      (e) => countTypos(plainNumber(e.company.company_number), typed) <= 2
    );
    if (near.length) return { found: near, close: true, used, typed };
  }
  return null;
}

// "CIN: 100411" or "Girnar 100411": the last six digits with a few words around them.
// Not for long texts, where six digits are more likely to be a PIN code.
function searchByLastSix(text, entries) {
  const digits = text.match(/\b\d{6}\b/)?.[0];
  if (!digits || text.trim().split(/\s+/).length >= LONG_TEXT) return null;
  const found = entries.filter((e) => e.company.company_number.endsWith(digits));
  return found.length ? { found, close: false, used: [digits] } : null;
}

// Which places in the real number differ from the one typed? [20] is the last digit.
// Only works when both are the same length; otherwise nothing is marked.
function differentPlaces(typed, number) {
  const real = plainNumber(number);
  if (!typed || typed.length !== real.length) return [];
  return [...real].flatMap((letter, place) => (letter === typed[place] ? [] : [place]));
}

// ---------- Company names inside a long text ----------

// "Notice to M/s Girnar Infra (India) Limited, having its office at..."
// Starts at each word in turn and takes the longest run of words (6 at most)
// that is a company name. Returns the names used and the companies found.
function searchInside(text, index) {
  const pieces = text.trim().split(/\s+/);
  const used = [];
  const results = [];
  if (pieces.length < LONG_TEXT) return { used, results };

  // Quick first check: could this word be part of a name at all?
  const seen = new Map(); // remembers the answer, as long texts repeat words
  const isNameWord = (word) => {
    if (!seen.has(word)) {
      const found = word.length >= 4 && meanings(word, index.vocabulary).words.length > 0;
      seen.set(word, found || isLegalWord(word));
    }
    return seen.get(word);
  };
  const couldBeName = pieces.map((piece, i) => {
    const words = toWords(piece);
    const before = i > 0 ? toWords(pieces[i - 1]).join("") : "";
    return words.length > 0 &&
      words.every((word) => isNameWord(word) || isNameWord(before + word)); // "lotus field"
  });

  let start = 0;
  while (start < pieces.length) {
    let size = 6;
    for (; size >= 2; size--) {
      const end = start + size;
      if (end > pieces.length || couldBeName.slice(start, end).includes(false)) continue;
      const phrase = pieces.slice(start, end).join(" ").replace(/[.,;:]+$/, "");
      const found = namesStartingWith(phrase, index);
      if (!found.length) continue;
      const added = found.filter((a) => !results.some((b) => a.company === b.company));
      if (added.length) used.push(phrase);
      results.push(...added);
      break;
    }
    start += Math.max(size, 1); // carry on after the name, or at the next word
  }
  return { used, results };
}

// The phrase must begin the way the company's name begins, so ordinary words
// like "infra India" in a sentence do not count. An exact name beats the rest.
function namesStartingWith(phrase, index) {
  const [firstWord, ...others] = toWords(phrase);
  if (isLegalWord(firstWord) || others.every(isLegalWord)) return [];
  const starts = meanings(firstWord, index.vocabulary).words;
  const found = searchByName(phrase, index).results.filter(({ company, matchedOld }) =>
    starts.includes(toWords(matchedOld ? company.old_name : company.name)[0])
  );
  const exact = found.filter((result) => result.difference === 0);
  return exact.length ? exact : found;
}

// ---------- Search ----------

// Returns { kind, results, close }.
//   kind:  "all"      nothing typed, so the whole list
//          "number"   matched on company number
//          "name"     matched on names (results may be empty)
//          "text"     company names found inside a long text
//          "broad"    only words like "Private Limited"
//          "unreadable"  no English letters or digits
//   close: true when nothing was spelt exactly like the text typed
//   used:  the names or number picked out of a longer text, if any
// Each result is { company, matchedOld, highlight, wrongPlaces }.
export function search(text, index) {
  const { entries } = index;

  if (!text.trim()) {
    const results = entries
      .map((entry) => ({ company: entry.company, matchedOld: false, highlight: [] }))
      .sort((a, b) => compareCompanies(a.company, b.company));
    return { kind: "all", results, close: false };
  }

  const byNumber = searchByNumber(text, entries);
  if (byNumber) return numberResults(byNumber);

  const byName = searchByName(text, index);
  if (byName.kind !== "name" || byName.results.length) return byName;

  // Nothing matched the text as a whole, so try parts of it
  const sofar = searchByName(withoutUnfinishedEnding(text), index);
  if (sofar.results.length) return sofar;

  const inside = searchInside(text, index);
  if (inside.results.length) return { ...inside, kind: "text", close: false };

  const byLastSix = searchByLastSix(text, entries);
  return byLastSix ? numberResults(byLastSix) : byName;
}

function numberResults(byNumber) {
  const results = byNumber.found
    .map(({ company }) => ({
      company,
      matchedOld: false,
      highlight: [],
      wrongPlaces: differentPlaces(byNumber.typed, company.company_number),
    }))
    .sort((a, b) => compareCompanies(a.company, b.company));
  return { ...byNumber, kind: "number", results };
}

// Someone typing "Girnar Infra Pvt Ltd" passes through "Girnar Infra Pv".
// Leaves out a last word that is the start of "Pvt", "Ltd", "Private" or "Limited".
function withoutUnfinishedEnding(text) {
  const words = toWords(text);
  const last = words.at(-1);
  const unfinished = words.length > 1 && ENDINGS.some((ending) => ending.startsWith(last));
  return (unfinished ? words.slice(0, -1) : words).join(" ");
}

function searchByName(text, index) {
  const { entries, vocabulary, states } = index;

  const allWords = [...new Set(toWords(text))]; // Set drops repeated words
  if (!allWords.length) return { kind: "unreadable", results: [], close: false };

  // "Girnar Infra Delhi 2019": take out a state and a year if there is one
  const padded = ` ${allWords.join(" ")} `;
  const state = states.find((name) => padded.includes(` ${name} `));
  const stateWords = state ? state.split(" ") : [];
  const year = allWords.find((word) => /^(19|20)\d\d$/.test(word));
  const nameWords = allWords.filter(
    (word) => !isLegalWord(word) && !stateWords.includes(word) && word !== year
  );
  if (!nameWords.length && !state) return { kind: "broad", results: [], close: false };

  const typedWords = fixSpacing(nameWords, vocabulary);
  const wanted = typedWords.map((word) => meanings(word, vocabulary));
  const highlight = wanted.flatMap((meaning) => meaning.words);
  const hasAllWords = (words) =>
    wanted.every((meaning) => meaning.words.some((word) => words.includes(word)));

  const results = [];
  for (const entry of entries) {
    if (state && entry.state !== state) continue;
    if (year && entry.year !== year) continue;
    const matchedCurrent = hasAllWords(entry.words);
    const matchedOld = !matchedCurrent && hasAllWords(entry.oldWords);
    if (!matchedCurrent && !matchedOld) continue;

    const words = matchedOld ? entry.oldWords : entry.words;
    results.push({
      company: entry.company,
      matchedOld,
      highlight,
      difference: difference(allWords, words),
    });
  }

  results.sort(
    (a, b) =>
      a.matchedOld - b.matchedOld ||
      a.difference - b.difference ||
      compareCompanies(a.company, b.company)
  );
  return { kind: "name", results, close: wanted.some((meaning) => meaning.close) };
}

// How far a name is from what was typed. Smaller is better. An extra word like
// "India" counts more than a different ending like "Private Limited".
function difference(typed, words) {
  const cost = (word) => (LEGAL_WORDS.has(word) ? 1 : 3);
  const extra = words.filter((word) => !typed.includes(word));
  const missing = typed.filter((word) => !words.includes(word));
  return [...extra, ...missing].reduce((total, word) => total + cost(word), 0);
}

// A to Z, then active companies, then newest
function compareCompanies(a, b) {
  return (
    a.name.localeCompare(b.name) ||
    (b.status === "Active") - (a.status === "Active") ||
    b.incorporated.localeCompare(a.incorporated)
  );
}

// When nothing matches: which words are the problem, and which shorter
// searches, made from the words typed, do find something?
// "allowed" says which results count, so the numbers agree with the filters.
export function suggest(text, index, allowed = () => true) {
  const words = [...new Set(toWords(text))].filter(
    (word) => word.length >= 3 && !isLegalWord(word)
  );
  const isKnown = (word) => meanings(word, index.vocabulary).words.length > 0;
  const isPlaceOrYear = (word) =>
    /^\d+$/.test(word) || index.states.some((state) => state.split(" ").includes(word));

  const known = words.filter(isKnown);
  const missing = words.filter((word) => !isKnown(word) && !isPlaceOrYear(word));
  const attempts = [
    known,
    ...known.map((dropped) => known.filter((word) => word !== dropped)),
    ...known.map((word) => [word]),
  ];
  const ideas = [];
  for (const attempt of attempts) {
    const phrase = attempt.join(" ");
    if (!phrase || ideas.some((idea) => idea.phrase === phrase)) continue;
    const count = searchByName(phrase, index).results.filter(allowed).length;
    if (count) ideas.push({ phrase, count });
    if (ideas.length === 3) break;
  }
  return { missing, ideas };
}
