# Notes

## Design decisions

- **Say a shared name once, then show what differs.** 308 of the 600 companies share their exact name with another. So the name appears once, and each row under it starts with the state and year. The last six digits of the number are bold because they are different for every company in the list.
- **The name's current holder comes first.** Companies that used to have it follow under their own heading.
- **Shrink the header after a search.** The big title helps on a first visit, then gets in the way of the results.
- **Say what went wrong.** "Girnar Motors" says that "Motors" is not in any name, and offers the 24 Girnar companies. A wrong digit in a company number is marked.
- **Say when a match is a guess.** If nothing is spelt exactly as typed, the page says these are the closest names. "Tata Motors" finds nothing, and the page does not show unrelated companies.
- **No dead ends in the filters.** Each choice shows how many companies it leads to, and a choice with none cannot be picked.
- **Paid-up capital is left out on a phone.** State, year, status and number are enough to tell companies apart there.

- **Look like filesure.in.** Mohit asked for one consistent design and sent screenshots of the site. The white bar, the purple backdrop with plus signs, the search box with its button, the white cards and the tinted status labels follow it, with colours measured from the screenshots. Menus and buttons for things this page cannot do, such as Pricing or a search for directors, were left out. The colours are at the top of `style.css`.
- **Keep the page still while someone types.** Matches show in a list under the search box, and the page behind it does not change. It changes once, when the person presses Enter, picks a company or picks "See all". The same list shows recent searches when the box is clicked. "No match" waits a moment, because the name may be half typed. This is `openList()` and `showResults()` in `app.js`.

The first version came from one Claude chat. A second one reviewed it and drew a mockup, and Mohit chose to apply all of it.

## Mistakes the AI made

- **The wrong company came first, and every test passed.** Searching "girnar infra" put "Girnar Infra (India) Limited" above "Girnar Infra Private Limited". The ranking treated the extra word "India" the same as the ending "Private". The tests checked which companies were found but not the order for a plain name. Claude found it by trying about 45 searches that were not in the test file and reading the results. The fix is in `difference()` in `search.js`, with a test: "a plain name beats the same name with India added".
- **The highlight drew the eye to the wrong place.** The first version marked the matching words in every name. In a list of near-twins, those are the words that are the same in each row. Claude saw it in screenshots. Now only old names are marked, where the mark explains why the company was found.
- **Holding down one key found 24 companies.** A long run of "z" matched every Zephyrus company. The sound step removes doubled letters, so "zzzzzz" became "z", and Zephyrus starts with "z". Claude found it while testing very long input in a browser. Now the sound step needs at least four letters, and a test covers it.
- **The mockup said something untrue when filtered.** With Telangana chosen, it said "2 companies have this exact name" for Manthan Logistics Private Limited, when five do. Claude noticed while building it. The page now says "2 of 5 companies with this exact name".
- **Long text missed a name typed as two words.** "Lotus Field Software" worked in the search box but was not found inside a pasted sentence. Claude found it by trying nine sample texts. The fix is in `searchInside()` in `search.js`.
- **One word crashed the search, and every test passed.** Searching "constructor" stopped the page updating. Short forms such as "pvt" were kept in a plain JavaScript object, and every plain object also has a hidden built-in property called `constructor`. So the lookup gave back a function instead of a word. It came up when Mohit asked Claude to go through the code again, only to break it. The fix is to use a `Map`, which holds only what is put in it, and a test covers it.
- **"No company matches" flashed while a correct name was being typed.** "Girnar Infra Pv" found nothing on the way to "Girnar Infra Pvt". The same review found it. A test now types every name in the list letter by letter.
- **The page changed on every letter.** The first letter swapped the home page for the results, and each letter after it redrew them. Mohit noticed it by using the page. Claude had only checked still pictures, which do not show movement. Its first fix added a pause and a glide, which made the same swap softer, and Mohit said the whole page still seemed to refresh. The real fix was a different design: a list under the search box, and a page that waits for a choice.
- **The logo swelled up during the glide.** Once the logo became a link, that link was as wide as the page on the home screen, so the browser stretched the logo while shrinking it to its new place. Claude found it by going through a recording frame by frame. The fix is `justify-self: start` on `.brand` in `style.css`.
- **Picking a filter threw away new text.** With "girnar" on the page and "quillon" typed over it, picking a state went back to "girnar". Once the page stopped changing while typing, the box and the page could hold different searches, and the filters only looked at the page. A last check by hand found it. Filters now use the text in the box: `startPicker()` and `filterResults()` in `app.js`.
- **"Show 600 companies" showed the home page.** The page took "no search and no filter" to mean the home page, so choosing "All states" could never show the full list. The fix is `listAll` in `app.js`.
