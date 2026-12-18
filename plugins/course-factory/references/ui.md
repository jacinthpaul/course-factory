# Course site UI rules (UUI Electric)

Course sites use the EPAM UUI **Electric** look: Source Sans typography, the Electric colour tokens (light and dark), a black main menu with the Electric gradient line under the active item, a lesson sidebar with search and collapsible modules, and white panels on a light grey app background. The template lives in `site-template/`; its colours come from `site-template/vendor/uui-electric.css` (UUI theme tokens, MIT). Course content never contains HTML or CSS: the template decides how everything looks, and the content decides what goes in which block.

## How each content block appears

| Block | Rendered as | Use it for |
|---|---|---|
| `text` | Body copy, 17px, max ~760px wide; `###` headings, lists and pipe tables (UUI data-table style) | The explanation |
| `callout` `tone: tip` | Green UUI success alert with a check icon | A rule of thumb, a good practice |
| `callout` `tone: note` | Blue UUI info alert | Context, a definition, "good to know" |
| `callout` `tone: warning` | Amber UUI warning alert | A common mistake, a risk |
| `example` | Bordered panel with a grey "Worked example" header | A concrete, step-by-step case |
| `code` | Dark code panel, Roboto Mono | Code or config, only for audiences that use it |
| `diagram` | Mermaid, themed with Electric blue, with a caption under it | Flows, structures, decisions |
| `keyTakeaways` | Panel with the Electric gradient top line and check marks | 2–4 lines to remember |
| Lesson quiz | "Check your understanding" tab, UUI radio options, green/red feedback | Questions |
| `primers` and `onboarding.links` (project courses) | A "Before you start" page (in the top menu and as a card on the home page): the core time, then primers grouped by technology with a 101 or Refresher badge, time and reason, then "Project links" (recordings get a play icon). Modules a primer is tagged for show a "New to …?" note above the lesson list. Primers have their own section on the Sources page, not the main table | 101 and refresher links; kickoff, KT and deck links |
| `furtherReading` (module) | "Further reading" list at the end of the module page, in each lesson's Sources tab and as its own section on the Sources page: book icon, linked title, authors · year · publisher, the `why` line, an "Original work" badge | 1 or 2 origin papers, standards or white papers |

## Presentation rules (what `cf ui-check` measures)

- Paragraphs under ~110 words. Split longer ones, or turn sequences into numbered lists and options into tables.
- Never four text blocks in a row: break the run with an example, a callout, a table or a diagram. A lesson of 6+ minutes has at least one of these.
- Tables: at most 5 columns and short cells (a phrase each), so they read on a phone.
- Lists: at most 9 items; group longer ones under `###` subheadings.
- Callouts: one point each, under ~70 words. Examples under ~180 words.
- Diagrams: under 12 nodes, always a caption, no `style` / `classDef` lines (the theme styles them).
- Lesson titles under 70 characters; course title under 60 (the menu truncates); module summaries under 40 words (they sit on cards).
- Question stems under 60 words; options under 28 words and similar in length.
- 2–4 key takeaways per lesson. Glossary definitions under ~45 words (they also become flashcards). Cheat sheet fits one printed page (~450 words).
- Headings inside lesson text use `###` (the lesson title is the page heading).
- Reading time in `minutes` matches the content: about 200 words a minute, plus a minute per question and half a minute per table, diagram or example.

## Site theme options (`brief.style.theme`)

- `electric` (default): follows the learner's system light or dark setting.
- `electric-light` / `electric-dark`: always light or always dark.

Older values (`internal`, `pshq`, `plain`) are treated as `electric`.

## What a UI pass may and may not change

May: split or merge paragraphs, turn prose into lists or tables, move a tip or warning that is already in the text into a callout, turn an existing worked case into an `example` block, add captions, simplify a diagram, shorten titles and summaries, rebalance option lengths without changing their meaning, fix `minutes`.

May not: add, remove or change any fact, number, source id, objective, question meaning or which option is correct; change any id; add HTML or CSS. Every sentence that ends up in a block must already be supported by the lesson's sources.
