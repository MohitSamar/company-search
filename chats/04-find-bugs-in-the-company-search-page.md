# Find bugs in the company search page

---

### 1. Mohit
_23 Dec 2026, 11:12:25 AM IST_

I'd like you to go through the entire codebase once more as if you were there just to break the website or find bugs and tell me if you find something which should be fixed

---

### 2. Claude
_23 Dec 2026, 11:12:31 AM IST_

I'll read all the code first, then try to break the running page on phone and laptop sizes.

---

### 3. Claude, progress checklist
_23 Dec 2026, 11:12:37 AM IST_

Trying to break the company search page  
  
✱ Read the brief, the notes and all the code  
○ Attack the search with odd, wrong and hostile input  
○ Use the page in a real browser, phone and laptop  
○ Check the repo and data file  
○ Report what should be fixed

---

### 4. Claude, progress checklist
_23 Dec 2026, 11:14:08 AM IST_

Trying to break the company search page  
  
✓ Read the brief, the notes and all the code  
✱ Attack the search with odd, wrong and hostile input  
✱ Use the page in a real browser, phone and laptop  
○ Check the repo, the data file and the live link  
○ Report what should be fixed

---

### 5. Claude, progress checklist
_23 Dec 2026, 11:17:31 AM IST_

Trying to break the company search page  
  
✓ Read the brief, the notes and all the code  
✓ Attack the search with odd, wrong and hostile input  
✓ Use the page in a real browser, phone and laptop  
✓ Check the repo, the data file and the live link  
✓ Report what should be fixed

---

### 6. Claude
_23 Dec 2026, 11:17:39 AM IST_

Yes, I found one real crash and five other bugs I would fix before you submit. I haven't changed any code. The [live page](https://mohitsamar.github.io/company-search/) serves the same files as the repo, so it has all of these too.

**Fix these**
1. **The word "constructor" crashes the search.** Type "girnar", then "constructor": the page still shows the 24 Girnar companies. [Opening a link with that search](https://mohitsamar.github.io/company-search/?q=constructor) shows an empty page. The cause is the `SHORT_FORMS[word]` lookup in `search.js`, which picks up a built-in JavaScript property.
2. **"No company matches" flashes while typing a correct name.** "girnar infra pv" and "girnar infra pvt lt" find nothing, but "pvt" and "pvt ltd" work. Most people type names this way, so a reviewer is likely to see it.
3. **"CIN: 100411" finds nothing**, though "100411" works. "No. 100411", "Girnar 100411" and "CIN: U91543 WB 1991 PTC 100411" (with spaces) fail too.
4. **A suggestion button can promise results it doesn't show.** Search "Girnar Motors" with Delhi and Amalgamated selected. The button says "Show 24 companies", but clicking it shows none, because the count ignores the filters.
5. **"Under Liquidation" runs into its × on small phones.** It overlaps at 360 px wide and is worse at 320 px. It fits at 390 px.
6. **Pressing Back with the state list open** returns to the first page, but the list stays open on top of it.

**Smaller things, if you have time**
- "Girnar and Infra", "The Girnar Infra", "Girnar Infra PvtLtd", "New Delhi" and "Maharastra" find nothing. The first three do offer "girnar infra" as a suggestion.
- Links keep only the first 200 characters, so a long pasted text can lose its result on reload.
- On a slow connection, pressing Enter before the list loads wipes what was typed, and the example buttons do nothing.
- Pasting about 24,000 characters of all-different words froze the page for 2.5 seconds.

**What held up:** I tried about 22,000 misspelt names, and only 82 missed, all short words like "Aro" for "Agro". Pasted HTML was harmless, the company list is intact, and nothing scrolled sideways from 320 to 1080 px wide. I tested in Chromium only, not Safari or a real phone.

Do you want 1 to 6 fixed? Number 1 would also be a good AI mistake to show in your video, since every existing test passes with it there.

---

### 7. Claude, message from the project chat's Claude
_23 Dec 2026, 11:19:49 AM IST_

For your information: Mohit wants bugs 1 to 6 fixed, and "Build the FileSure company search page" (cmsg_011ko8PGruPGSQetpag98PyoVYjvQKZzLSAP4WsLX7x2YU) is making those changes because it owns the code. Nothing is needed from this thread, so please don't change the code here.

---

### 8. Claude, message from the project chat's Claude
_23 Dec 2026, 1:52:57 PM IST_

Mohit wants a final pass over the page before submitting: every feature working, and any bugs left. A lot has changed since your first report, all by the build thread and live at https://mohitsamar.github.io/company-search/ :
- your bugs 1 to 6 were fixed
- typing now opens a list under the search box, and the results show only on Enter, a pick or "See all"
- recent searches appear when the box is clicked
- the whole look was redone to match filesure.in
- the logo now opens filesure.in, and a new Home button goes to our home page and clears the search and filters

Mohit decided to leave the smaller gaps from your first report alone ("New Delhi", "Maharastra" and so on) and to keep the search algorithm, so those are known, not new findings. As before, this is a report; the build thread (cmsg_011ko8PGruPGSQetpag98PyoVYjvQKZzLSAP4WsLX7x2YU) owns the code. Mohit uses Chrome on a Mac, and movement problems were missed earlier because only still pictures were checked.

_Attached message from Mohit:_

before submitting do a one final go through as to all the features working and if there is any bugs which are left out as you had tested the sit ebefore

---

### 9. Claude, progress checklist
_23 Dec 2026, 1:53:00 PM IST_

Final check before submitting  
  
✱ Read what changed since the first review  
○ Recheck bugs 1 to 6  
○ Try every feature on laptop and phone, with mouse, keyboard and touch  
○ Check movement frame by frame, not only still pictures  
○ Report what is left

---

### 10. Claude, progress checklist
_23 Dec 2026, 1:54:51 PM IST_

Final check before submitting  
  
✓ Read what changed since the first review  
✓ Recheck bugs 1 to 6  
✓ Try every feature on laptop and phone, with mouse, keyboard and touch  
✓ Check movement frame by frame, not only still pictures  
✓ Report what is left

---

### 11. Claude
_23 Dec 2026, 1:54:56 PM IST_

The main features work and nothing crashes, but I found two new bugs worth fixing before you submit. Bugs 1 to 6 from my first report are all fixed. I didn't change any code.

**Fix these two**
1. **Picking a filter throws away what you just typed.** Search "girnar", type "quillon" over it, and pick Delhi without pressing Enter. The box goes back to "girnar" and you get Girnar companies in Delhi.
2. **"Show 600 companies" shows none on a phone.** Tap Kerala under "Browse by state", open the state filter and tap "All states". The button says "Show 600 companies", but it leaves you on the home page. On a laptop, "All states" also takes you to the home page.

**Smaller, your call**
- If you pause after typing "100" or "U91", the list says "No company matches", though the number is only half typed.
- On 320 px and 360 px phones, "Uttar Pradesh, 1986" breaks onto two or three lines beside "Under Liquidation".
- If you press "Show more" and then search again, Back returns you to the top of the first 25 companies, not to where you were.

**What I checked**
- **Features:** search button, suggestion list, arrow keys, recent searches, filters, copy, Home, Back and Forward, and the search tests.
- **Movement:** the search box and page stay still while you type. Going through slowed-down recordings frame by frame, I saw no stretching. When you press Back from far down the results, they jump for an instant before fading.
- **Live site:** its files match the code I tested.

I used Chromium on Linux with simulated phone screens, so try it once on your real phone with the keyboard open. I couldn't check whether the keyboard covers the suggestion list.

Shall I pass the two bugs to the [build thread](#cmsg_011ko8PGruPGSQetpag98PyoVYjvQKZzLSAP4WsLX7x2YU) to fix?
