// The page: reads what the person typed and picked, and draws the results.
import { buildIndex, parseCsv, search, suggest } from "./search.js";

const PAGE_SIZE = 25;
const STATUSES = {
  "Active": "On the register",
  "Strike Off": "Removed from the register",
  "Under Liquidation": "Being wound up",
  "Amalgamated": "Merged into another company",
};
const ANY = { state: "All states", status: "Any status" };
const CROSS = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`;
const ARROW = `<svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1l5 5 5-5"/></svg>`;
const COPY = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>`;
const $ = (id) => document.getElementById(id);

let index; // the prepared company list
let choices; // { state: [...], status: [...] }, what each filter offers
let picked = { state: "", status: "" }; // the filters in use
let visible = PAGE_SIZE; // how many rows to show

// ---------- Small helpers ----------

// Company data and typed text always go through here before joining HTML.
function escapeHtml(text) {
  const codes = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(text).replace(/[&<>"']/g, (letter) => codes[letter]);
}

const shorten = (text) => (text.length > 40 ? `${text.slice(0, 40).trim()}…` : text);
const quote = (text) => `“${escapeHtml(shorten(text.trim()))}”`;
const plural = (count) => `${count} ${count === 1 ? "company" : "companies"}`;
const capital = (text) => text.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());

// ["Tata", "Motors"] -> “Tata” and “Motors”
const listWords = (words) => words.map((word) => quote(capital(word))).join(" and ");

function dayAndMonth(date) {
  const [, month, day] = date.split("-").map(Number);
  const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  return `${day} ${months[month - 1]}`;
}

// 47400000 -> "₹4.74 crore"
function formatRupees(amount) {
  const [size, unit] = amount >= 1e7 ? [1e7, "crore"] : [1e5, "lakh"];
  return `₹${Number((amount / size).toFixed(2))} ${unit}`;
}

// Marks the matching words in an old name, to show why the company was found
function markWords(name, words) {
  return name
    .split(" ")
    .map((word) => {
      const plain = word.toLowerCase().replace(/[^a-z0-9]/g, "");
      return words.includes(plain) ? `<mark>${escapeHtml(word)}</mark>` : escapeHtml(word);
    })
    .join(" ");
}

// "U91543WB1991PTC100411": spaced for reading, last six digits bold.
// Digits that differ from the number typed are marked.
function formatNumber(number, wrongPlaces = []) {
  const letters = [...number].map((letter, place) =>
    wrongPlaces.includes(place) ? `<mark>${escapeHtml(letter)}</mark>` : escapeHtml(letter)
  );
  const part = (from, to) => letters.slice(from, to).join("");
  return `<span>${part(0, 6)}</span><span>${part(6, 12)}</span><span>${part(12, 15)}</span><b>${part(15)}</b>`;
}

// ---------- Results ----------

// Laptop: one line in columns. Phone: two or three short lines. The CSS decides.
function companyRow({ company, matchedOld, highlight, wrongPlaces }) {
  const year = company.incorporated.slice(0, 4);
  const number = escapeHtml(company.company_number);
  return `
    <li class="row">
      <p class="place"><b>${escapeHtml(company.state)}</b><span class="phone">, ${year}</span></p>
      <p class="date">${dayAndMonth(company.incorporated)} <b>${year}</b></p>
      <p class="status ${statusClass(company.status)}">${escapeHtml(company.status)}</p>
      <p class="capital">${formatRupees(company.paid_up_capital_inr)}</p>
      ${company.old_name ? `<p class="old"><span class="phone">Formerly </span>${markWords(company.old_name, matchedOld ? highlight : [])}</p>` : ""}
      <p class="number">
        <code>${formatNumber(company.company_number, wrongPlaces)}</code>
        <button type="button" data-copy="${number}" aria-label="Copy company number ${number}">${COPY}</button>
      </p>
    </li>`;
}

const statusClass = (status) => status.toLowerCase().replace(" ", "-");

// Puts neighbouring results with the same name into one group.
function groupByName(results) {
  const groups = [];
  for (const result of results) {
    const last = groups.at(-1);
    const sameGroup =
      last && last.name === result.company.name && last.matchedOld === result.matchedOld;
    if (sameGroup) last.results.push(result);
    else groups.push({ name: result.company.name, matchedOld: result.matchedOld, results: [result] });
  }
  return groups;
}

// "5 companies have this exact name", or "2 of 5 companies ..." when some are not shown
function sameNameNote(group) {
  const total = index.nameCount.get(group.name);
  const here = group.results.length;
  if (total === 1) return "";
  return here === total
    ? `${total} companies have this exact name`
    : `${here} of ${total} companies with this exact name`;
}

let drawnResults = "";

function drawResults(shown) {
  let left = visible; // rows we may still draw
  let html = "";
  groupByName(shown).forEach((group, i, groups) => {
    if (left <= 0) return;
    const note = sameNameNote(group);
    const oldNamesBegin = group.matchedOld && i > 0 && !groups[i - 1].matchedOld;
    html += `
      ${oldNamesBegin ? `<h2 class="divider">Used to have this name</h2>` : ""}
      <section>
        <h3>${escapeHtml(group.name)}</h3>${note ? `<p class="same">${note}</p>` : ""}
        ${i === 0 ? `<div class="row columns" aria-hidden="true"><span>State</span><span>Incorporated</span><span>Status</span><span>Paid-up capital</span><span>Old name</span><span>Company number</span></div>` : ""}
        <ul>${group.results.slice(0, left).map(companyRow).join("")}</ul>
      </section>`;
    left -= group.results.length;
  });
  if (html !== drawnResults) $("results").innerHTML = html; // same list, so leave it alone
  drawnResults = html;

  const hidden = shown.length - visible;
  $("more").hidden = hidden <= 0;
  $("more").textContent = `Show ${Math.min(hidden, PAGE_SIZE)} more of ${hidden} left`;
}

// ---------- The whole page ----------

const matches = (field) => ({ company }) => !picked[field] || company[field] === picked[field];

const isSearching = () => Boolean($("query").value.trim() || picked.state || picked.status);
let firstDraw = true;

// Draws the page. Going between the first page and the results moves the search
// box a long way, so there the browser glides it across instead of jumping.
async function render() {
  const switching = isSearching() !== document.body.classList.contains("searching");
  const canGlide = document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (firstDraw || !switching || !canGlide) {
    firstDraw = false;
    return draw();
  }
  const glide = document.startViewTransition(draw);
  glide.ready.catch(() => {}); // a newer change can cut the glide short, which is fine
  await glide.updateCallbackDone;
}

function draw() {
  const text = $("query").value;
  const filtered = Boolean(picked.state || picked.status);
  const searching = isSearching();

  document.body.classList.toggle("searching", searching);
  $("home").hidden = searching;
  $("found").hidden = !searching;
  $("clear").hidden = !text;
  saveToAddress({ q: text.trim(), ...picked });
  if (!searching) return;

  const found = search(text, index);
  const shown = found.results.filter(matches("state")).filter(matches("status"));

  const canFilter = filtered || found.results.length > 1;
  $("filters").innerHTML = filterButton("state", canFilter) + filterButton("status", canFilter);
  $("summary").innerHTML = summary(text, found, shown);
  drawResults(shown);
  $("help").innerHTML = shown.length ? "" : help(text, found);
}

function summary(text, found, shown) {
  const heading = (title, ...notes) =>
    `<h1>${title}</h1>${notes.filter(Boolean).map((note) => `<p>${note}</p>`).join("")}`;
  const count = plural(shown.length);

  if (found.kind === "broad") return heading("Add the rest of the name");
  if (found.kind === "unreadable") return heading("Type the name in English letters");
  if (!found.results.length) {
    return heading(
      `No company matches ${quote(text)}`,
      "We checked current names, old names and company numbers, and allowed for spelling mistakes."
    );
  }
  if (found.kind === "all") return heading(count, filterNote());
  if (!shown.length) return heading(`No match for ${quote(text)} here`, filterNote());

  if (found.close && found.kind === "number") return heading(...closeNumber(found, shown), filterNote());
  if (found.kind === "number" && found.used.length) {
    return heading(`${count} for ${quote(found.used[0])}`, "We used the company number in your text and left out the rest.", filterNote());
  }
  if (found.used?.length) {
    const used = found.used.slice(0, 3).map(quote).join(", ");
    return heading(
      `${count} found in your text`,
      `You pasted a longer text. We searched it for ${used} and left out the rest.`,
      filterNote()
    );
  }

  const onlyOld = shown.every((result) => result.matchedOld);
  let note = "";
  if (onlyOld) note = `No company has this name today. ${shown.length === 1 ? "This one" : "These"} used to.`;
  if (found.close) {
    note = `Nothing is spelt exactly that way. ${onlyOld ? "The closest match is an old name." : "These are the closest names."}`;
  }
  return heading(`${count} for ${quote(text)}`, note, filterNote());
}

// Heading and note for a company number with a slip in it
function closeNumber(found, shown) {
  const { company, wrongPlaces } = shown[0];
  const real = company.company_number;
  if (shown.length > 1 || !wrongPlaces.length) {
    return [
      `${plural(shown.length)} with a number close to that`,
      "No company has that exact number, so check each digit against your document.",
    ];
  }
  const oneDigit = wrongPlaces.length === 1 && /\d/.test(real[wrongPlaces[0]]);
  const title = oneDigit ? "1 company, one digit different" : "1 company with a number close to that";
  if (wrongPlaces[0] < 15) {
    return [title, "No company has that exact number. The marked part is different, so check it against your document."];
  }
  // The slip is in the last six digits, so show both endings
  const ending = (number) =>
    [...number].map((digit, i) => (wrongPlaces.includes(i) ? `<b>${escapeHtml(digit)}</b>` : escapeHtml(digit))).slice(15).join("");
  return [
    title,
    `No company has the number ending ${ending(found.typed)}. This one ends in ${ending(real)}, so check it against your document.`,
  ];
}

// "In Delhi, Active only. Clear filters"
function filterNote() {
  const { state, status } = picked;
  if (!state && !status) return "";
  const parts = [state && `In ${escapeHtml(state)}`, status && `${escapeHtml(status)} only`];
  const label = state && status ? "Clear filters" : state ? "Show all states" : "Show any status";
  return `${parts.filter(Boolean).join(", ")}. <button type="button" class="link" data-reset>${label}</button>`;
}

// What to try next when there is nothing to show
function help(text, found) {
  if (found.results.length) {
    const count = found.results.length;
    return `<div class="box">
      <h2>${plural(count)} ${count === 1 ? "matches" : "match"} without the filters</h2>
      <button type="button" class="main" data-reset>Show ${count === 1 ? "it" : `all ${count}`}</button></div>`;
  }
  if (found.kind === "broad") {
    return `<div class="box"><p>Nearly every company has “Private” or “Limited” in its name. Add the word that makes this one different, such as <b>Girnar</b> or <b>Bluepeak</b>.</p></div>`;
  }
  if (found.kind === "unreadable") {
    return `<div class="box"><p>Names in this list are in English. Type the name in letters A to Z, or type the company number.</p></div>`;
  }

  // Shorter searches that work with the filters in use, or else without them
  const inFilters = (result) => matches("state")(result) && matches("status")(result);
  let { missing, ideas } = suggest(text, index, inFilters);
  const noFilters = !ideas.length && (picked.state || picked.status);
  if (noFilters) ideas = suggest(text, index).ideas;
  let problem = "No company has all of these words together";
  if (missing.length > 2) problem = "Some of these words are not in any name here";
  else if (missing.length) problem = `${listWords(missing)} ${missing.length === 1 ? "is" : "are"} not in any name here`;

  const buttons = ideas.map(({ phrase, count }, i) =>
    `<button type="button" class="${i === 0 ? "main" : "second"}" data-search="${escapeHtml(capital(phrase))}" ${noFilters ? "data-reset" : ""}>Show ${plural(count)} for ${quote(capital(phrase))}${noFilters ? " without the filters" : ""}</button>`
  );
  const oneWord = ideas.length === 1 && !ideas[0].phrase.includes(" ");
  const advice = oneWord ? `${listWords([ideas[0].phrase])} is. Search for that word alone.` : "A shorter search does find something.";
  return `
    ${ideas.length ? `<div class="box"><h2>${problem}</h2><p>${advice}</p><div class="buttons">${buttons.join("")}</div></div>` : ""}
    <h2>Other ways to find it</h2>
    <p>Have a bill or letterhead from the company? Type the last 6 digits of its company number.</p>
    <div class="buttons">
      <button type="button" class="second" data-home="query">Clear and search again</button>
      <button type="button" class="second" data-home="browse">Browse by state</button>
    </div>`;
}

// ---------- Filters ----------

// A plain button, or a filled one with a cross when a filter is in use
function filterButton(field, canFilter) {
  const value = picked[field];
  return `
    <div class="filter ${value ? "on" : ""}">
      <button type="button" data-pick="${field}" aria-haspopup="dialog" ${canFilter ? "" : "disabled"}>${escapeHtml(value || ANY[field])}${value ? "" : ARROW}</button>
      ${value ? `<button type="button" data-unpick="${field}" aria-label="Clear ${escapeHtml(value)}">${CROSS}</button>` : ""}
    </div>`;
}

// Opens the list of states or statuses. The number beside each one says how
// many companies it would show, so nobody picks a choice that leads nowhere.
function openPicker(field) {
  const other = field === "state" ? "status" : "state";
  const results = search($("query").value, index).results.filter(matches(other));
  const option = (value) => {
    const count = value ? results.filter(({ company }) => company[field] === value).length : results.length;
    const usable = count || value === picked[field] || !value;
    return `
      <label class="${usable ? "" : "off"}">
        <input type="radio" name="${field}" value="${escapeHtml(value)}"
          ${value === picked[field] ? "checked autofocus" : ""} ${usable ? "" : "disabled"}>
        <span>${escapeHtml(value || ANY[field])}${STATUSES[value] ? `<small>${STATUSES[value]}</small>` : ""}</span>
        <span>${count || "None"}</span>
      </label>`;
  };
  $("picker-title").textContent = capital(field);
  $("options").innerHTML = ["", ...choices[field]].map(option).join("");
  updatePickerButton();

  // On a laptop the list hangs below its button
  const button = document.querySelector(`[data-pick="${field}"]`).parentElement.getBoundingClientRect();
  $("picker").style.setProperty("--top", `${button.bottom + 8}px`);
  $("picker").style.setProperty("--right", `${document.documentElement.clientWidth - button.right}px`);
  $("picker").dataset.field = field;
  $("picker").showModal();
}

function updatePickerButton() {
  const results = search($("query").value, index).results;
  const count = results.filter(matches("state")).filter(matches("status")).length;
  $("picker-done").textContent = `Show ${plural(count)}`;
}

function drawBrowse() {
  const count = (field, value) =>
    index.entries.filter(({ company }) => company[field] === value).length;
  $("browse-state").innerHTML = choices.state.map((state) =>
    `<button type="button" data-state="${escapeHtml(state)}"><span>${escapeHtml(state)}</span><span>${count("state", state)}</span></button>`
  ).join("");
  $("browse-status").innerHTML = choices.status.map((status) =>
    `<button type="button" data-status="${status}"><span><b class="status ${statusClass(status)}">${status}</b> <small>${STATUSES[status]}</small></span><span>${count("status", status)}</span></button>`
  ).join("");
}

// ---------- Recent searches, kept only in this browser ----------

const RECENT_KEY = "recent-searches";
const RECENT_MAX = 5;
let recent = []; // newest first
let pause; // timer that waits for the typing to stop

function loadRecent() {
  try {
    const saved = JSON.parse(localStorage.getItem(RECENT_KEY));
    if (Array.isArray(saved)) recent = saved.filter((text) => typeof text === "string").slice(0, RECENT_MAX);
  } catch {
    // Storage is blocked or damaged. Start with an empty list.
  }
  drawRecent();
}

function saveRecent(list) {
  recent = list;
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
  } catch {
    // Storage is blocked. The list still works until the page is closed.
  }
  drawRecent();
}

// Keeps the search now in the box, if it finds something. The page searches on
// every key, so this runs only once the person has stopped typing or moved on.
function remember() {
  clearTimeout(pause);
  const text = $("query").value.trim();
  if (text.length < 3 || text.length > 1000 || !search(text, index).results.length) return;

  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const others = recent.filter((old) => !same(old, text));
  // "girnar" and then "girnar infra" is one search that grew, so keep the longer one
  const grew = others[0] && text.toLowerCase().startsWith(others[0].toLowerCase());
  saveRecent([text, ...(grew ? others.slice(1) : others)].slice(0, RECENT_MAX));
}

function drawRecent() {
  $("recent").hidden = !recent.length;
  $("recent-list").innerHTML = recent
    .map((text) => `<li><button type="button" data-search="${escapeHtml(text)}">${escapeHtml(shorten(text))}</button></li>`)
    .join("");
}

// ---------- Shareable address: ?q=girnar&state=Delhi ----------

function saveToAddress(values) {
  const used = Object.entries(values).filter(([, value]) => value);
  const params = new URLSearchParams(used.map(([key, value]) => [key, value.slice(0, 200)]));
  const next = used.length ? `?${params}` : location.pathname;
  try {
    // Leaving the first page adds a step, so the Back button returns to it
    if (used.length && !location.search) history.pushState(null, "", next);
    else if (next !== location.search) history.replaceState(null, "", next);
  } catch {
    // Some previews do not allow this. The search still works.
  }
}

function readFromAddress() {
  const params = new URLSearchParams(location.search);
  const known = (field) => {
    const value = params.get(field) ?? "";
    return choices[field].includes(value) ? value : "";
  };
  $("query").value = params.get("q") ?? "";
  picked = { state: known("state"), status: known("status") };
}

// ---------- Clicks and typing ----------

let redraw; // timer that waits for a short pause in the typing

// Something changed: show the new results from the top
async function startAgain() {
  clearTimeout(redraw);
  visible = PAGE_SIZE;
  await render();
  scrollTo(0, 0);
}

// Redrawing on every key makes the page jump about, so wait for a short pause.
// Wait longer before saying "no match", as the name may only be half typed.
function typing() {
  $("clear").hidden = !$("query").value;
  clearTimeout(redraw);
  redraw = setTimeout(() => {
    if (search($("query").value, index).results.length) startAgain();
    else redraw = setTimeout(startAgain, 400);
  }, 200);
}

async function goHome(target) {
  remember();
  $("query").value = "";
  picked = { state: "", status: "" };
  if (target === "query") $("query").focus();
  await startAgain();
  if (target === "browse") $("browse").scrollIntoView();
}

async function copyNumber(button) {
  let word = "Copied";
  try {
    await navigator.clipboard.writeText(button.dataset.copy);
  } catch {
    getSelection().selectAllChildren(button.parentElement.querySelector("code"));
    word = "Selected";
  }
  button.textContent = word;
  setTimeout(() => (button.innerHTML = COPY), 1500);
}

function clicked(button) {
  const { search: phrase, copy, pick, unpick, state, status, home, reset, forget } = button.dataset;
  if (copy) return copyNumber(button);
  if (pick) return openPicker(pick);
  if (home) return goHome(home);
  if (forget !== undefined) {
    saveRecent([]);
    return $("query").focus();
  }

  if (reset !== undefined) picked = { state: "", status: "" };
  if (phrase) $("query").value = phrase;
  else if (unpick) picked[unpick] = "";
  else if (state) picked.state = state;
  else if (status) picked.status = status;
  else if (reset === undefined) return;
  startAgain();
  if (phrase) remember();
}

function listen() {
  $("query").addEventListener("input", () => {
    typing();
    clearTimeout(pause);
    pause = setTimeout(remember, 2000);
  });
  $("query").addEventListener("change", remember); // Enter, or a click elsewhere
  $("form").addEventListener("submit", (event) => {
    event.preventDefault();
    startAgain();
    $("query").blur(); // closes the phone keyboard so the results show
  });
  $("clear").addEventListener("click", () => {
    remember();
    $("query").value = "";
    startAgain();
    $("query").focus();
  });
  $("more").addEventListener("click", () => {
    visible += PAGE_SIZE;
    render();
  });
  $("options").addEventListener("change", (event) => {
    picked[event.target.name] = event.target.value;
    startAgain();
    updatePickerButton();
  });
  $("picker").addEventListener("click", (event) => {
    const outside = event.target === $("picker");
    const chosenOnLaptop = event.target.closest("label:not(.off)") && matchMedia("(min-width: 721px)").matches && event.detail > 0;
    if (outside) $("picker").close();
    if (chosenOnLaptop) setTimeout(() => $("picker").close());
  });
  $("picker").addEventListener("close", () =>
    document.querySelector(`[data-pick="${$("picker").dataset.field}"]`)?.focus()
  );
  document.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (button) clicked(button);
  });
  addEventListener("popstate", () => {
    $("picker").close();
    readFromAddress();
    visible = PAGE_SIZE;
    render();
  });
}

async function start() {
  try {
    const response = await fetch("companies.csv");
    if (!response.ok) throw new Error(response.status);
    index = buildIndex(parseCsv(await response.text()));
  } catch {
    $("home").innerHTML = `<section><h2>The company list did not load</h2>
      <p>Check your connection, then reload the page.</p></section>`;
    return;
  }
  const states = new Set(index.entries.map(({ company }) => company.state));
  choices = { state: [...states].sort(), status: Object.keys(STATUSES) };
  drawBrowse();
  loadRecent();
  const typedEarly = $("query").value; // typed while the list was loading
  readFromAddress();
  if (typedEarly) $("query").value = typedEarly;
  listen();
  render();
}

start();
