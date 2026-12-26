# Course site UI rules

Course sites have one clean, reading-first design: a light page (or a dark one), a translucent top bar with **Course Factory** at the top left, the course title beside it, a Course pill, a Menu with every page and the learner's progress, and a light/dark button. A thin blue-to-violet line along the top fills as the learner scrolls. Type is Inter, with JetBrains Mono for small uppercase labels and code. The template lives in `site-template/` (`index.html`, `styles.css`, `app.js`); all colours are tokens at the top of `styles.css`. Course content never contains HTML or CSS: the template decides how everything looks, and the content decides what goes in which block.

## Page layout

- **Lesson page: one scroll, no tabs.** A label line (`MODULE 2 · LESSON 3 OF 5 · 8 MIN`), a large title, a **By the end** box with the lesson's objectives, then the lesson. Each `###` heading in the lesson's text starts a numbered section. Then Key takeaways, **Check your understanding** (the quiz) and Sources, then cards for the previous and next lesson.
- **"In this lesson" sidebar.** Start, each numbered section, Key takeaways, Check yourself and Sources, each with a circle: the circle fills with a check as the learner scrolls past, and the current section has a grey pill. Under it, the module's lessons with done marks. On a phone the sidebar folds into a bar at the top of the page.
- **Other pages** (home, module, glossary, cheat sheet, exam, sources, what's new, before you start, capstone) use the same top bar and a course outline in the sidebar: modules with their lessons, done marks, the role picker, and a search box for courses with more than 12 lessons.
- **Suggest content.** Part of feedback, not a page of its own: a button in each lesson's "Was this lesson helpful?" box opens the form there, and the Give feedback page has it under the feedback questions (the home page links to it). It is a form for a correction or an addition (lesson, what the course says now, the suggestion, where to check it), then the reader's name with a "Credit me by name" tick box. Everything stays in the browser until the reader downloads or copies the file and sends it.
- **Contributors.** Once a release uses a reader's suggestion, What's new lists the contributors and marks each change "Contributed by …"; the home page and the lesson say so too. Readers who did not ask for credit count as "1 reader".
- **Glossary terms** used in a lesson get a lavender highlight the first time they appear; hovering or focusing one shows its definition.
- **Celebration.** When the learner finishes the last lesson, a short burst of confetti and a "Course complete" ribbon appear once (no motion if the learner's device asks for reduced motion).
- **Certificate of completion (Standard and Deep dive courses).** A Certificate page in the menu shows the lessons still to do; once every lesson is done it shows the certificate: Course Factory mark, the learner's name, the course title, lessons, time, version, final exam score if taken, and the completion date. The learner types their name (and can edit it later); it stays in their browser. No download for now; printing the page leaves out the menus and buttons. Turn it off with `assessments.certificate: false`. Quick primers and demos never show it.

## How each content block appears

| Block | Rendered as | Use it for |
|---|---|---|
| `text` | Body copy, 17px, about 680px wide; `###` headings start numbered sections; lists and pipe tables (rounded, with small uppercase column labels) | The explanation |
| `callout` `tone: tip` | Green tinted box with a small uppercase TIP label | A rule of thumb, a good practice |
| `callout` `tone: note` | Blue tinted box, NOTE label | Context, a definition, "good to know" |
| `callout` `tone: warning` | Amber tinted box, WATCH OUT label | A common mistake, a risk |
| `example` | Peach tinted box, EXAMPLE label, with the example's title in bold | A concrete, step-by-step case |
| `generic` | Slim grey strip with an accent edge: a small uppercase heading (INDUSTRY PRACTICE, NOT CONTOSO-SPECIFIC), what is generic in bold and one sentence on who to ask. When the text after it starts with a heading, the strip appears under that heading | Generic content in a course for one company or need |
| `code` | Light (or dark) code panel, JetBrains Mono | Code or config, only for audiences that use it |
| `diagram` | Mermaid on a white card with a dotted grid, themed in the site's blue, with a centred caption under it. A wide diagram keeps at least 80% of its natural size and scrolls sideways in its card, so its text stays readable | Flows, structures, decisions |
| `keyTakeaways` | One rounded card per line, each with a green check | 2–4 lines to remember |
| Lesson quiz | "Check your understanding" section: a count of answered questions, one card per question (QUESTION 1 OF 3), full-width option rows, then green/red feedback with the reason | Questions |
| `primers` and `onboarding.links` (project courses) | A "Before you start" page (in the menu and as a card on the home page): the core time, then primers grouped by technology with a 101 or Refresher chip, time and reason, then "Project links" (recordings get a play icon). Modules a primer is tagged for show a "New to …?" note above the lesson list. Primers have their own section on the Sources page, not the main table | 101 and refresher links; kickoff, KT and deck links |
| `furtherReading` (module) | "Further reading" list at the end of the module page, in each lesson's Sources section and as its own section on the Sources page: book icon, linked title, authors · year · publisher, the `why` line, an "Original work" chip | 1 or 2 origin papers, standards or white papers |

Citation markers in the text are small numbered chips; selecting one scrolls to the lesson's Sources section.

## Presentation rules (what `cf ui-check` measures)

- Paragraphs under ~110 words. Split longer ones, or turn sequences into numbered lists and options into tables.
- Never four text blocks in a row: break the run with an example, a callout, a table or a diagram. A lesson of 6+ minutes has at least one of these.
- Tables: at most 5 columns and short cells (a phrase each), so they read on a phone.
- Lists: at most 9 items; group longer ones under `###` subheadings.
- Callouts: one point each, under ~70 words. Examples under ~180 words.
- Diagrams: under 12 nodes, always a caption, no `style` / `classDef` lines (the theme styles them).
- Lesson titles under 70 characters; course title under 60 (the top bar truncates); module summaries under 40 words (they sit on cards).
- Question stems under 60 words; options under 28 words and similar in length.
- 2–4 key takeaways per lesson. Glossary definitions under ~45 words (they also become flashcards). Cheat sheet fits one printed page (~450 words).
- Headings inside lesson text use `###` (the lesson title is the page heading). Each one becomes a numbered entry in "In this lesson", so keep them short (a few words).
- Reading time in `minutes` matches the content: about 200 words a minute, plus a minute per question and half a minute per table, diagram or example.

## Site theme options (`brief.style.theme`)

- `auto` (default): follows the learner's system light or dark setting.
- `light` / `dark`: starts light or dark.

The learner's theme button always wins, and is remembered in their browser.

## Look and feel (`brief.style`)

The person chooses these in the brief form (step 06b, with a live preview), in the interview, or later with `cf design <courseDir>`. They change the look only, never the layout rules above.

| Option | Values | What changes on the site |
|---|---|---|
| `accent` | `blue` (default), `violet`, `teal`, `green`, `amber`, `rose`, `slate`, or a hex colour | Links, buttons, the progress line, the logo mark, focus rings, quiz highlights and diagram borders, in light and dark. Dark colours, the gradient partner and the soft tints are derived in `scripts/lib/design.mjs`; every one reaches 4.5:1 contrast |
| `font` | `sans` (Inter), `serif`, `system` | `serif` sets lesson text, the lesson title and section headings in Source Serif 4 (menus and labels stay sans); `system` uses the device's font |
| `textSize` | `standard`, `large` | `large` makes lesson text about 12% bigger with a slightly wider measure |
| `motion` | `full`, `reduced` | `reduced` turns off the celebration and every transition for all learners (devices that ask for reduced motion always get this) |
| `siteName` | up to 30 characters | Replaces "Course Factory" at the top left; the footer still says "Made with Course Factory" |
| `uiNotes` | free text | Not shown: copied to memory → Style and format, where the ui-designer and writers read it |

`cf validate` blocks an unknown value (`design-option`), a hex accent under 4.5:1 on the light page (`design-contrast`, with a darker shade suggested) and a site name that will not fit (`design-site-name`). Content still never carries colours or CSS. Older values (`electric`, `electric-light`, `electric-dark`, `internal`, `pshq`, `plain`) still work: anything ending in `light` or `dark` means that, the rest mean `auto`.

## What a UI pass may and may not change

May: split or merge paragraphs, turn prose into lists or tables, move a tip or warning that is already in the text into a callout, turn an existing worked case into an `example` block, add captions, simplify a diagram, shorten titles and summaries, rebalance option lengths without changing their meaning, fix `minutes`.

May not: add, remove or change any fact, number, source id, objective, question meaning or which option is correct; change any id; add HTML or CSS. Every sentence that ends up in a block must already be supported by the lesson's sources.
