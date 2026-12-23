# Company search

A search page over 600 made-up companies. It finds a company by its name, an old name or its company number, even when the spelling is off.

## Run it

    npm start     # opens a local server; the page needs one to load the list
    npm test      # runs the search tests

There is nothing to install or build. The page is plain HTML, CSS and JavaScript, so it can go on any static host as it is.

## Files

| File | What it does |
| --- | --- |
| `search.js` | The search. No page code, so it can be tested alone. |
| `app.js` | Reads the search box and filters, draws the results. |
| `index.html`, `style.css` | The page and its look. |
| `logo.png`, `icon.png` | The FileSure logo, and its mark for the browser tab. |
| `companies.csv` | The company list, unchanged. |
| `tests/` | 39 difficult searches with the companies each should find, and checks for every bug fixed so far. |
| `NOTES.md` | Design decisions, and mistakes made along the way. |
| `chats/` | The conversations with Claude behind this project. |

## How the search works

1. If the text has a company number in it, use that. Spaces, lower case, O typed for 0, and words around it ("CIN: ...") are fine. The last six digits are enough.
2. Otherwise, split the text into words. "Pvt" and "Ltd" become "Private" and "Limited", and these never decide a match.
3. For each word, find the words in the list it could mean. Try exact spelling or the start of a word first, then words that sound the same, then words with one or two typos. Stop at the first step that finds something.
4. A company matches when every word is found in its current name, or every word is found in its old name.
5. Companies with the name today come first, then those that used to have it.
6. If a text of six words or more matches nothing, look for company names inside it, such as in a sentence pasted from a letter. The page says which name it used.
7. If a full company number is one or two characters off, show the closest one and mark what differs.

## Recent searches

Clicking the search box shows the last five searches that found something. They are kept in the browser's own storage and never sent anywhere, and "Clear" removes them. A search is kept when it is opened: with Enter, or by picking a line from the list.

The font is Geist, under the SIL Open Font License (`fonts/LICENSE.txt`).
