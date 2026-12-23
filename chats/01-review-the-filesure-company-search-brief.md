# Review the FileSure company search brief

---

### 1. Claude
_23 Dec 2026, 10:24:33 AM IST_

Review the FileSure company search brief

---

### 2. Claude, progress checklist
_23 Dec 2026, 10:24:36 AM IST_

Reviewing the FileSure brief  
  
✱ Read the brief and check for other files  
○ Report deliverables, gaps and first steps

---

### 3. Claude, progress checklist
_23 Dec 2026, 10:24:46 AM IST_

Reviewing the FileSure brief  
  
✓ Read the brief and check for other files  
✓ Report deliverables, gaps and first steps

---

### 4. App note
_23 Dec 2026, 10:24:48 AM IST_

Updated project memory

---

### 5. Claude
_23 Dec 2026, 10:24:53 AM IST_

**To start the build, I need the company list.** Please download the CSV from the brief page and add it to this project. Only the screenshot is here so far.

**Due Saturday 26 December, 11:59 pm India time**, through the "Send your work" tab. FileSure estimates about 3 hours of work. You need to send:
1. A live page that anyone can open without signing in.
2. A public GitHub repository with all the code.
3. Every AI chat you had for this task, unedited. That includes the ones in this project.
4. A video of 10 minutes or less with your screen, face and voice. It should show the page working, one design decision you're proud of, a code walkthrough, and one thing the AI got wrong and how you caught it.

They won't review the project without the chats and the video.

**The page:** it searches 600 made-up companies by name, old name or company number, even with typos. It also filters by state and status, helps people tell similar companies apart, and suggests what to try when nothing matches.

**What they judge**
- Whether it finds misspelt names, old names and near-twins.
- Design, which counts as much as the code: clear on first use, good on phone and laptop, and sensible with empty, wrong or very long input.
- How you prompt and steer the AI, and whether you can explain what you built. If you're shortlisted, you'll change the page live on a 30-minute call.

**Only you can do these**
- Add the CSV.
- Give access to a GitHub account and a free host.
- Share or export your AI chats.
- Record the video and submit.

**What should come first**
1. Check the CSV for near-twins, old names, and missing or messy values.
2. Build the search and test it against a list of difficult searches.
3. Design the page for phone and laptop, including the empty and no-match states.
4. Put an early version online, and note AI mistakes as they happen so you have a real one for the video.

---

### 6. Claude, message from the project chat's Claude
_23 Dec 2026, 10:28:06 AM IST_

Mohit added the company list you asked for; companies.csv is on the attached message. My reading, since the message has no words, is that the first step you recommended can go ahead: check the list for near-twins, old names, and missing or messy values, and draft the difficult searches with the company each should find. Please also save an unchanged copy as companies.csv in /mnt/project-files so other threads can use it. Building the page is separate work that Mohit has not started yet, so please leave that out.

_Attached message from Mohit:_

_[Attached file: companies.csv]_

---

### 7. Claude, progress checklist
_23 Dec 2026, 10:28:08 AM IST_

Checking the company list  
  
✱ Save an unchanged copy and profile the data  
○ Find near-twins, old names and messy values  
○ Draft difficult searches with expected results

---

### 8. App note
_23 Dec 2026, 10:29:12 AM IST_

Updated project memory

---

### 9. Claude, progress checklist
_23 Dec 2026, 10:29:12 AM IST_

Checking the company list  
  
✓ Save an unchanged copy and profile the data  
✓ Find near-twins, old names and messy values  
✓ Draft difficult searches with expected results

---

### 10. Claude
_23 Dec 2026, 10:29:17 AM IST_

The company list is clean and ready to build on. The hard part will be near-twins: **308 of the 600 companies share their exact name with at least one other**.

**What I found**
- **Near-twins:** there are five companies called "Manthan Logistics Private Limited", for example. In 8 pairs, the name, state and status all match, so filters can't separate them. Each result should also show the year it was incorporated and its company number.
- **Similar names:** many differ only by "India", "(India)", or "Private Limited" versus "Limited". The search should give those words little weight.
- **Old names:** 90 companies have one. For 77 of them, a company in the list uses that name today, ignoring those same words. Results need a "Formerly …" label so people can see why a company matched.
- **Messy values:** I found no missing values apart from blank old names, no duplicate company numbers and no broken dates. State, year and company type all agree with the company number. Old names mix "Pvt Ltd" and "Private Limited", so the search should treat them as the same.
- **Company numbers:** the last six digits are unique, so searching just those can work too.

**Difficult searches:** I drafted 39, most with the exact companies each should find. They cover misspellings, old names, near-twins, company numbers, no matches and odd input. I took the expected answers from the list, but there is no search page to run them on yet.

Please skim the "Old name also in use" rows. I suggested showing the current holder of a name first, then companies that used to have it. That order is a design choice you may be asked to explain.
