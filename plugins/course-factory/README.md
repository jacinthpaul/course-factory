# Course Factory (v0.3)

A Claude Code plugin that turns a topic into a static course website: modules, lessons, MCQs with explanations, glossary, flashcards, cheat sheet and final exam. It researches the web, Confluence, Jira, local folders and meeting transcripts, stops for your approval before writing, and stops again before publishing. Months later, **Review & update** checks every source for changes and rebuilds only the lessons affected.

**New in v0.3: tighter reviews**
- **Blocking quality gates** (`references/quality-rules.json`, enforced by `cf check` and `cf validate`):
  - Answer cues: a correct option clearly longer than every distractor is an error, and so is a course where the correct option is the longest, or the shortest, in more than 35% of questions. Duplicate options and options that echo the stem are flagged.
  - AI slop: stock phrases ("delve", "game-changer", "it's important to note"…), vague attributions ("studies show") and emoji are errors; filler openers, exclamation marks and em-dash overuse are warnings.
  - Grounding: every passage of 12 words or more carries a citation marker such as `[^A1.S2]`, pointing at a source the lesson lists. Each lesson needs a high-trust source, and at least 60% of the course's citations must point to high-trust sources.
  - Sources: exam-dump and AI-chat sites are rejected, forums and social sites are capped at low trust and blogs at medium, and every source needs a one-line `trustReason`.
- **Citations on the site:** numbered superscripts in lessons that open the lesson's Sources tab.
- **Independent reviews:** the `verifier` checks claim by claim against each cited source, plus source quality and writing quality. A new `quiz-auditor` answers every question blind (stems and options only) to catch answers guessable from wording, then checks the key, ambiguity and whether the lesson teaches it.
- **Publish gate on reviews:** `cf review-status` shows each module's reviews. `cf publish` refuses while any review is missing, out of date (the content changed after it) or has open errors. Only the person can accept a finding, with `cf waive` and a reason.
- **Evals for the factory itself** (`/course-factory:run-evals`, details in `evals/README.md`):
  - 33 deterministic gate cases: a clean course passes, and each planted defect trips its check.
  - 7 agent cases on a fictional fixture with known answers, scored in code and by an `eval-grader` agent against a rubric.
  - An end-to-end run on a folder of traps, and a process audit of any real course (`cf eval trail`).

**From v0.2:** course sites use the EPAM UUI **Electric** look (light and dark), laid out by a dedicated `ui-designer` agent and measured by `cf ui-check`.

Works for three kinds of course:
- **Certification prep:** the official exam guide sets the modules and their weights; original exam-style questions.
- **Project onboarding:** built from Confluence, Jira, repos and meetings, with learning paths by role; kept internal.
- **General topic:** for example "How to Write Effective Evals".

## Install

You need Claude Code and Node 18 or later. Node comes with Claude Code only if you installed Claude Code through npm; check with `node --version`.

**Option A: from GitHub (recommended; supports updates)**
```text
/plugin marketplace add jacinthpaul/course-factory
/plugin install course-factory@course-factory-marketplace
```
From a local copy instead: `/plugin marketplace add /path/to/course-factory` (the folder that holds `.claude-plugin/marketplace.json`).

**Option B: try it for one session**
```bash
claude --plugin-dir /path/to/course-factory/plugins/course-factory
```

For Confluence or Jira sources, connect an Atlassian/Confluence MCP server in Claude Code first. Without one, the factory carries on with your other sources and tells you what it couldn't read.

## Use

Run these from the project folder where your courses should live. Each course gets its own folder, `courses/<course-id>/`.

| Command | What it does |
|---|---|
| `/course-factory:new-course` | Opens the intake form or runs a short interview, then runs the full pipeline |
| `/course-factory:new-course path/to/course-brief.json` | Starts from a brief you saved with the form |
| `/course-factory:review-course courses/<id>` | Review & update: health check, change plan, rebuild, new version |
| `/course-factory:course-library` | Lists courses, versions and review due dates |
| `/course-factory:run-evals` | Runs the factory's own evals: `gates` (seconds, no model calls), `agents`, `e2e`, or `trail courses/<id>` |

**The intake form** is `ui/intake.html` in this plugin. Open it in any browser and fill it in. It saves `course-brief-<topic>.json` and sends nothing anywhere.

## The pipeline

1. **Intake:** course type, topic, audience and level, depth (Quick primer 30–60 min, Standard 2–4 h, Deep dive 8 h+), assessments, sources in trust order, style, reviewers, hosting, review reminder.
2. **Research:** parallel `researcher` agents, one per area. Every source is recorded with its trust level, and every note line cites a source.
3. **Blueprint:** objectives, modules, lessons, source map, open questions.
4. **Gate 1:** you approve the blueprint.
5. **Build:** parallel `lesson-writer` agents, one per module, plus one for the extras.
6. **UI pass:** parallel `ui-designer` agents lay each module out for the course site, presentation only; `cf ui-check` measures the result.
7. **Independent reviews:** `cf validate`, then a `verifier` (claim by claim against sources, source quality, AI slop) and a `quiz-auditor` (blind-answer test, key, ambiguity) per module. Open errors go back to a lesson-writer, at most two rounds.
8. **Gate 2:** you review the quality scorecard, any open findings and the draft site; you fix or waive each open error with a reason.
9. **Publish:** only with Gate 1, a Gate 2 newer than the content and clean reviews. Fingerprints every source, sets the version and the next review date, builds the site and archives a copy.

The architecture picture (skills, agents, checks and gates in one view) is [docs/architecture.png](../../docs/architecture.png) in the repository.

**Review & update:** `cf health` re-checks each source (web pages, files and folders automatically; Confluence and Jira through MCP). A light research round looks for anything new. The `change-analyst` agent proposes a minimal plan (update, add, merge, retire or keep), which you approve. Only the affected lessons are rebuilt, laid out and verified. The result is published as v1.1 with a "What's new" page. Lesson and question ids never change, so learner progress carries over.

## What you get

`courses/<id>/site/` is a self-contained static site (`index.html`, `app.js`, `styles.css`, `course-data.js`). Open `index.html` locally, or host the folder on any static host. Use internal hosting for anything internal. The site uses the UUI Electric look. It follows the learner's light or dark setting, or you can fix it to one with `style.theme` in the brief: `electric`, `electric-light` or `electric-dark`. It includes:
- Progress saved in the learner's browser
- Lesson quizzes with feedback on every option
- A final exam with a pass mark
- Glossary and flashcards
- A printable cheat sheet
- Sources with trust levels
- A "What's new" page, plus role filtering for onboarding courses
- Dark mode, phone-friendly layout and keyboard access

Diagrams render with Mermaid, loaded from a CDN. Offline, the diagram source shows instead. Fonts (Source Sans 3, Roboto Mono) load from Google Fonts; offline, the system font is used.

## Guardrails built in

- Nothing is written before Gate 1, and nothing is published before Gate 2. `cf publish` refuses if Gate 2 approval is older than the content, or if any review is missing, stale or has open errors.
- `cf check` and `cf validate` block on structural problems (zero or several correct answers, missing explanations, "all/none of the above", duplicate ids, unknown sources, client data on public hosting) and on the quality rules above. Thresholds live in `references/quality-rules.json`; the skills tell agents to fix content, never to loosen rules.
- Writing rules cover grounding, paraphrasing (no copied passages), plain style, redaction for project and client content, and original questions only for certifications.
- Local file paths are stripped from the published site.

## Files

```
course-factory/
  .claude-plugin/plugin.json
  skills/new-course | review-course | course-library | run-evals      entry points (/course-factory:…)
  agents/researcher | lesson-writer | ui-designer | verifier | quiz-auditor | change-analyst | eval-grader
  references/   schemas, depth tiers and course types, writing rules, UI rules, sources, gates, quality-rules.json
  scripts/cf.mjs   deterministic CLI: init, sources, blueprint, check, assemble, validate, ui-check, quiz-blind,
                   quiz-score, review-status, waive, build, publish, health, status, log, eval
  site-template/   the course website (UUI Electric; vendor/ holds the UUI theme tokens, MIT)
  ui/intake.html   the intake form
  evals/           gate cases, agent cases, the Orion fixture and its inbox of traps (see evals/README.md)
```

`node scripts/cf.mjs help` lists the CLI commands. You can run them by hand too.

## Known limits

- Courses built with v0.1 or v0.2 have no citation markers or `trustReason`, so they fail the new gates. Run `/course-factory:review-course` on them to add both before the next publish.
- Agent evals run on a small fictional fixture. Passing them shows the agents follow the process on known material; it does not prove every course is right, which is why Gate 2 stays human.

- The intake form saves a file; it doesn't yet show live progress. A full console with live run status and gate screens is planned for Phase 2.
- `.docx`, `.pptx` and `.xlsx` sources need `pandoc`, `markitdown` or LibreOffice installed, or exports to PDF or text.
- Web fingerprints can flag cosmetic page changes. The review skill re-reads flagged pages and judges whether the change matters.
- No SCORM/xAPI export or completion tracking across learners yet.
