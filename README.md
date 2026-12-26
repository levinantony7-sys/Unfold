# UNFOLD.

**Think beyond the obvious.**

Case practice for people preparing for senior operations roles: plant heads, supply-chain leads, ops consultants. Work real-number problems, compare your answers with a model answer, and train the quick maths operators use every day.

## What's inside

- **Case library**: 10 cases across manufacturing, inventory, supply chain, commercial, procurement, service operations and leadership. Each has a brief, data exhibits, step-by-step questions, hints, model answers and takeaways. Filter by domain, difficulty and progress.
- **Case workspace**: timer against a target time, autosaved answers, hints, reveal-and-rate ("Missed it", "Partly there", "Nailed it").
- **Brain gym**: generated 10-question sets on percentages, unit economics, flow and capacity, and inventory, with worked explanations.
- **Toolkit**: the UNFOLD method, 17 frameworks linked to the cases that use them, and a searchable glossary.
- **Progress**: completion board, self-ratings, brain-gym score chart, day streak, plus export, import and reset.
- **Add a case**: type it into a form, upload a Word file (.docx) or plain-text file that fills the form for you, or paste JSON. Check, preview and save it to the library. A Word template is at `assets/unfold-case-template.docx`.

## Getting started

`index.html` is the landing page and `app.html` is the practice app. Serve the folder with any static server (the landing page loads its case data over http, so opening the file directly leaves out the real-world cases), for example:

```
npx http-server -p 5500 -c-1
```

## Project structure

```
index.html          landing page (built from .taste-skill/index.template.html by .taste-skill/build.py)
app.html            practice app shell and navigation
assets/landing.css  landing page styles
assets/hero-map.js  the unfolding 3D map on the first screen (WebGL2, no library)
assets/fan-line.js  the ceiling-fan factory: belt, machines, queue and truck (WebGL2, no library)
assets/landing.js   landing page tools: costing sheet, today's case, fan line, method, maths, case finder
assets/styles.css   practice app styles
assets/system.css, ui/, layout/, motion/, moments/, scenes/, diagrams/   design kit used by the landing page
assets/data.js      cases, frameworks, method and glossary (edit content here)
assets/drills.js    brain-gym question generators
assets/docx.js      reads Word and text files in the browser and turns them into a case
assets/app.js       router, pages and local progress storage (app.html#today opens the case of the day)
assets/unfold-case-template.docx   Word template for writing a case
```

To add a built-in case, append an object to `CASES` in `assets/data.js`. The "Add a case" page lists the fields.

## Data and privacy

Answers, progress and added cases are stored in the browser's localStorage. Nothing is sent to a server and there are no accounts, so progress does not sync between devices. Use Export progress on the Progress page to move it.
