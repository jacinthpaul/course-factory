# Course Factory: a guided tour of the repository

This tutorial explains every file in the repository, what it does and how the files work together. It ends with hands-on exercises you can run on the sample course in about 20 minutes.

**Who it is for:** anyone who will use, review or extend the factory. You do not need to read code: each file is described by its job, its inputs and its outputs.

**Contents**

1. [The big picture](#1-the-big-picture)
2. [Repository map](#2-repository-map)
3. [Follow one course through the factory](#3-follow-one-course-through-the-factory)
4. [File-by-file reference](#4-file-by-file-reference)
5. [Hands-on exercises](#5-hands-on-exercises)
6. [Making changes: which file to edit](#6-making-changes-which-file-to-edit)
7. [Glossary](#7-glossary)

---

## 1. The big picture

![Course Factory architecture](architecture.png)

The factory has four kinds of parts, and the picture uses one colour for each:

| Part | What it is | Where it lives | Example |
|---|---|---|---|
| **Skills** (black) | The orchestrators. A skill is a set of instructions Claude Code follows when you type its slash command. It decides what happens next and hands the work out. | `plugins/course-factory/skills/` | `/course-factory:new-course` |
| **Agents** (blue) | Specialist workers (LLM subagents) with one job each, such as research, writing or reviewing. They start fresh for every task, so one agent never grades its own work. | `plugins/course-factory/agents/` | `researcher`, `verifier` |
| **cf checks** (grey) | One Node.js script, `cf.mjs`, that does everything that should be exact rather than judged: validation, quality gates, building the site, publishing. It gives the same answer every time and blocks on failure. | `plugins/course-factory/scripts/` | `cf check`, `cf publish` |
| **Human gates** (amber) | The two points where a person approves: the blueprint (Gate 1) and the finished course (Gate 2). Review & update adds a third, the change plan. | Logged in each course's `state.json` | Gate 1, Gate 2 |

Everything passes through **files**. Each course gets a folder, `courses/<course-id>/`, and every step leaves a file there: the brief, the research, the blueprint, the modules, the reviews, the site. That makes each step easy to inspect, lets a run resume where it stopped, and lets the `cf` script check work it did not do itself.

---

## 2. Repository map

```
course-factory/                                  ← the repository root is a Claude Code plugin marketplace
├── .claude-plugin/marketplace.json              ← tells Claude Code which plugins this marketplace offers
├── .gitignore
├── README.md                                    ← front page: install, use, quality approach
├── docs/
│   ├── TUTORIAL.md                              ← this file
│   └── architecture.png                         ← the one-view picture above
├── plugins/course-factory/                      ← THE PLUGIN
│   ├── .claude-plugin/plugin.json               ← plugin name, version, description
│   ├── README.md                                ← full plugin documentation
│   ├── skills/        (4 files)                 ← orchestrators: new-course, review-course, course-library, run-evals
│   ├── agents/        (7 files)                 ← workers: researcher, lesson-writer, ui-designer, verifier,
│   │                                               quiz-auditor, change-analyst, eval-grader
│   ├── references/    (7 files)                 ← the rulebook every agent and check reads
│   ├── scripts/       (8 files)                 ← cf.mjs and its library: checks, build, publish, evals
│   ├── site-template/ (5 files)                 ← the course website (UUI Electric theme)
│   ├── ui/intake.html                           ← the intake form you fill in to start a course
│   └── evals/         (60 files)                ← tests for the factory itself
└── examples/
    ├── how-to-write-effective-evals/ (57 files) ← a complete sample course, published three times
    └── sample-notes/  (2 files)                 ← a stand-in "team folder" the sample course uses as a source
```

Folders you will **not** find in the repository, because the factory creates them in your own project when you use it (and `.gitignore` keeps them out): `courses/` (your courses), `evals-runs/` (eval results) and `scratch/` (used by the exercises below).

---

## 3. Follow one course through the factory

This is what happens when you run `/course-factory:new-course`, and which files each step reads and writes. Paths in the "Writes" column are inside `courses/<course-id>/`.

| # | Step | Who does it | Reads | Writes | Checked by |
|---|---|---|---|---|---|
| 1 | **Intake**: you describe the course | You, in `ui/intake.html` or an interview | — | `course-brief.json` (your download), then `brief.json` and `state.json` | `cf init` validates the brief |
| 2 | **Plan research**: split the topic into areas | `new-course` skill | `brief.json`, `references/depth-and-types.md` | (plan in conversation) | — |
| 3 | **Research**: up to 5 areas in parallel | `researcher` agents | Web, Confluence, Jira, folders, transcripts; `references/sources.md`, `writing.md`, `quality-rules.json` | `research/sources-A1.json`, `research/notes-A1.md`, … | `cf sources`: rejects dump sites, caps trust, requires a trust reason; merges into `research/sources.json` |
| 4 | **Blueprint**: modules, lessons, objectives | `new-course` skill | Research notes, depth tier | `blueprint.json` | `cf blueprint`: tier sizes, objective coverage; writes `blueprint.md` |
| 5 | **Gate 1** | You | `blueprint.md` | `gate1-approved` event in `state.json` | `cf log` |
| 6 | **Write**: one agent per module, plus extras | `lesson-writer` agents | Blueprint, notes, sources, `references/writing.md`, `schemas.md` | `modules/M1.json`, …, `extras.json` | `cf check`: answer cues, AI slop, citations, trust. `cf assemble` merges everything into `course.json` |
| 7 | **Layout**: make lessons readable on the site | `ui-designer` agent | Modules, `references/ui.md` | Edits `modules/*.json` (presentation only) | `cf ui-check` writes `verify/ui-check.json` |
| 8 | **Independent review**: per module and extras | `verifier` and `quiz-auditor` agents | Modules, source files, `cf quiz-blind` export | `verify/M1.json`, `verify/quiz-M1.json`, `verify/blind-M1*.json`, … | `cf validate`, then `cf review-status` (present, current, no open errors). Open errors go back to a lesson-writer, at most 2 rounds |
| 9 | **Gate 2** | You | Quality scorecard, open findings, draft site | `gate2-approved` event; any `waive` events with reasons | `cf waive` for findings you accept |
| 10 | **Publish** | `cf publish` | Everything above | `site/`, `archive/v1.0.0/`, version, next review date, source fingerprints in `course.json` | Refuses without Gate 1, a Gate 2 newer than the last build, and clean reviews |

**Review & update** (`/course-factory:review-course`, months later) reuses the same parts:

| # | Step | Who | Writes |
|---|---|---|---|
| 1 | Health check: has any source changed? | `cf health` | `review/<date>/health.json`, `health.md` |
| 2 | Look for new developments | `researcher` agents (light mode) | New `research/sources-*.json`, notes |
| 3 | Plan the smallest change | `change-analyst` agent | `review/<date>/change-plan.json` |
| 4 | Plan gate | You | `plan-approved` event |
| 5 | Update only the affected lessons, re-layout, re-review | `lesson-writer`, `ui-designer`, `verifier`, `quiz-auditor` | Changed `modules/*.json`, new `verify/*` |
| 6 | Gate 2 and publish a new version | You, `cf publish --plan … --bump minor` | New `archive/v1.1.0/`, a "What's new" entry in `course.json` |

---

## 4. File-by-file reference

### 4.1 Repository root

| File | What it does |
|---|---|
| `.claude-plugin/marketplace.json` | Declares this repository as a plugin marketplace named `course-factory-marketplace`, owned by Jacinth Paul, offering one plugin whose source is `./plugins/course-factory`. This is what `/plugin marketplace add jacinthpaul/course-factory` reads. |
| `.gitignore` | Keeps working folders (`courses/`, `evals-runs/`, `scratch/`) and OS files out of git. |
| `README.md` | The GitHub front page: what the factory does, install commands, the slash commands, how it keeps quality up, and where things are. |
| `docs/architecture.png` | The one-view architecture picture: inputs, the three lanes (person, agents, cf checks), the review loop, the evals and the shared foundations. |
| `docs/TUTORIAL.md` | This tutorial. |

### 4.2 Plugin manifest and documentation

| File | What it does |
|---|---|
| `plugins/course-factory/.claude-plugin/plugin.json` | The plugin's identity: name `course-factory`, version (`0.3.0`), description and author. Claude Code reads it on install; bump the version when you release changes. |
| `plugins/course-factory/README.md` | The full user manual: what is new in each version, install options, the pipeline step by step, guardrails, the file layout, and known limits. |

### 4.3 Skills: the orchestrators (`plugins/course-factory/skills/`)

Each skill is a folder holding one `SKILL.md`. The file's front matter (name, description, argument hint) is how Claude Code knows when to offer the skill; the body is the step-by-step procedure Claude follows.

| File | Slash command | What it does |
|---|---|---|
| `new-course/SKILL.md` | `/course-factory:new-course [brief or topic]` | Runs the full build in 9 steps (section 3): intake, research plan, parallel researchers, blueprint, Gate 1, writers, UI pass, independent reviews with a fix loop, Gate 2, publish. Lists the non-negotiables: never skip or approve a gate on the person's behalf, never loosen a quality rule to pass. |
| `review-course/SKILL.md` | `/course-factory:review-course <courseDir>` | Review & update: health check, agent checks for Confluence and Jira sources, light research, change plan, plan gate, updates to affected lessons only, re-review, Gate 2, publish as a minor release (or a patch if nothing changed). Also upgrades courses built before v0.3 when the health check shows validation errors. |
| `course-library/SKILL.md` | `/course-factory:course-library` | Lists all courses with version, last review and next review date (via `cf status`), flags the overdue ones, and offers to open, rebuild or review a course. |
| `run-evals/SKILL.md` | `/course-factory:run-evals [gates\|agents\|e2e\|trail]` | Tests the factory itself in tiers: gate evals and scorer selftest (no model calls), agent evals (dispatches each agent on its eval cases, then the grader), an end-to-end run, and the process audit. Never changes expected results to make a run pass. |

### 4.4 Agents: the workers (`plugins/course-factory/agents/`)

Each agent is one Markdown file. The front matter sets its name, a description (used by Claude Code to dispatch it), the tools it may use, and a colour. The body is its job description: inputs, rules, output format and what to reply.

| File | Called by | Job | Writes |
|---|---|---|---|
| `researcher.md` | new-course (step 3), review-course | Researches one area from the web, Confluence or Jira (through MCP tools), folders and transcripts. Records every source with a trust level and a one-line trust reason, follows the source hierarchy (primary over secondary; never exam dumps or AI-generated text), and writes notes where every key point carries its source id. | `research/sources-<area>.json`, `research/notes-<area>.md` |
| `lesson-writer.md` | new-course (step 6), fix loop, review-course | Writes one module's lessons and questions as JSON, or the extras (glossary, cheat sheet, final exam). Modes: write, extras, fix, update, extras-update. Cites as it writes, follows the plain-style and option-parity rules, and must pass `cf check` before finishing. | `modules/M<n>.json` or `extras.json` |
| `ui-designer.md` | new-course (step 7), review-course | Owns how lessons read on the site: splits walls of text, turns steps into lists and comparisons into tables, adds callouts and diagram captions. Presentation only: never changes a fact, number, citation or answer key. Runs `cf ui-check` and `cf check`. | Edits to `modules/*.json` |
| `verifier.md` | new-course (step 8), review-course | Checks one module claim by claim against the source each citation points to (supported, partial, unsupported, contradicted), plus source quality (weak source, stale source, cite the primary) and writing quality (AI slop, padding, generic examples). Never edits content. | `verify/<M>.json` |
| `quiz-auditor.md` | new-course (step 8), review-course | Audits one module's questions in three passes: a **blind test** (answers from stems and options only, to find questions guessable from wording), an informed test against the lesson (wrong key, ambiguous, not taught), and an item-writing review. | `verify/quiz-<M>.json`, `verify/blind-<M>-answers.json` |
| `change-analyst.md` | review-course | Turns the health report and any new research into the smallest change plan: update, add, merge, retire or keep, lesson by lesson, each with its reason and sources. Proposes the next version number and leaves approval to the person. | `review/<date>/change-plan.json` |
| `eval-grader.md` | run-evals | Grades one agent output from an eval run against a fixed rubric, pass or fail per criterion, with one sentence of evidence. Strict and literal; never fixes the output. | `evals-runs/…/grade.json` |

### 4.5 References: the rulebook (`plugins/course-factory/references/`)

Agents read these before they work, and the `cf` script enforces the parts that can be checked exactly. Change a rule here and both sides follow it.

| File | What it defines |
|---|---|
| `schemas.md` | The data model: the shape of `brief.json`, a source record, `blueprint.json`, `modules/M<n>.json` (lessons, content blocks, questions), `extras.json`, `course.json`, the change plan and the health report. The single reference for every JSON file the factory writes. |
| `depth-and-types.md` | The depth tiers (quick, standard, deep): how many modules, lessons per module, minutes per lesson, questions per lesson, options per question and sources. And the course types (certification, project, general) with what each emphasises. |
| `writing.md` | How to write lessons and questions: grounding (every claim from a source), citation markers in the text, plain style with no AI slop, copyright (paraphrase, no copied passages), confidentiality and redaction for project content, lesson shape, MCQ rules (one key, plausible distractors, varied answer lengths, no "all of the above"), and rules for the glossary, cheat sheet and final exam. |
| `sources.md` | Where to look for each source kind, the source hierarchy and trust levels (primary = high, reputable secondary = medium, weak = low, some never used), when to record a folder as one source versus file by file, and the notes format (key points, disagreements, gaps, glossary terms). |
| `gates.md` | What a person sees and decides at Gate 1 (the blueprint) and Gate 2 (quality scorecard, open findings, draft site), and who should approve each. |
| `ui.md` | How each content block appears on the UUI Electric site, the presentation rules `cf ui-check` measures (paragraph and block length, breaks between runs of text, visuals in longer lessons, diagram captions and size, table width, title, stem and option length, missing takeaways, minutes estimate), the theme options, and what a UI pass may and may not change. |
| `quality-rules.json` | The machine-readable thresholds behind the quality gates: answer-cue limits (length ratio, maximum share of correct-is-longest and correct-is-shortest), slop phrase and word lists, citation rules (minimum high-trust share), blocked domains and per-domain trust caps. Edit this to tune the gates; `cf check` and `cf validate` read it directly. |

### 4.6 Scripts: the deterministic engine (`plugins/course-factory/scripts/`)

Plain Node.js with no dependencies to install. Agents and skills call it as `node scripts/cf.mjs <command>`; you can run it by hand too (section 5).

| File | What it does |
|---|---|
| `cf.mjs` | The command-line tool. One command per step: `init`, `sources`, `blueprint`, `check`, `assemble`, `validate`, `ui-check`, `quiz-blind`, `quiz-score`, `review-status`, `waive`, `build`, `publish`, `health`, `status`, `log`, and `eval …` for the factory's own tests. It also holds the publish guard (Gate 1, current Gate 2, clean reviews) and the review-freshness logic, which compares content hashes recorded in `verify/review-ledger.json`, so a git clone or copy does not make reviews look stale. `node cf.mjs help` lists everything. |
| `lib/util.mjs` | Shared helpers: read and write JSON, dates and review intervals, slugs, SHA-256 hashing, copying folders, version bumps, argument parsing. |
| `lib/rules.mjs` | The depth tiers and allowed values (course types, levels, source kinds, trust levels, block types, review intervals) in code form, plus `validateBrief`, which `cf init` uses. Kept in step with `depth-and-types.md`. |
| `lib/validate.mjs` | `validateCourse`: the structural checks on a whole course (ids, exactly one correct answer, explanations present, tier sizes, objectives covered, sources resolvable, client data on public hosting) merged with the quality checks below. Used by `cf check`, `cf validate`, `cf build` and `cf publish`. |
| `lib/quality.mjs` | The v0.3 quality gates, driven by `quality-rules.json`: answer cues per question and across the course, AI-slop scanning, claim-level citation checks, and source-quality checks (blocked domains, trust caps, trust reasons, high-trust share). |
| `lib/uicheck.mjs` | The presentation checks behind `cf ui-check` (warnings only, never blocking), 22 in all: walls of text, long runs of text without a break, lessons with no visual, diagrams without captions or too big, wide tables, long callouts, examples, lists, titles, stems and options, missing takeaways, and minutes that do not match the content. |
| `lib/fingerprint.mjs` | Takes a fingerprint of each source at publish time and compares it during health checks: a hash of the normalised page for web sources, of the file for files, of the file list and contents for folders. Confluence and Jira are marked for an agent to check through MCP. |
| `lib/evals.mjs` | The eval engine behind `cf eval`: builds fixture courses, applies planted defects, runs gate cases, prepares agent cases in a sandbox (a copy of the plugin without the answer keys), scores agent outputs, merges rubric grades, compares with a baseline, audits a course's process trail and scores end-to-end runs. |

### 4.7 Site template: the course website (`plugins/course-factory/site-template/`)

`cf build` copies these files into a course's `site/` folder and adds `course-data.js`. The result is a static website: open `index.html` in a browser or host the folder anywhere.

| File | What it does |
|---|---|
| `index.html` | The page shell: loads the Source Sans 3 and Roboto Mono fonts, the UUI theme tokens, the site styles, then `course-data.js` and `app.js`. |
| `app.js` | The whole site as one script: home page, module and lesson pages, lesson tabs (lesson, quiz, sources), numbered citation links that open the Sources tab, quizzes with instant feedback, glossary with flashcards, cheat sheet, final exam with scoring, sources table, "What's new" timeline, sidebar search, progress saved in the browser, and light and dark themes. Diagrams render with Mermaid from a CDN. |
| `styles.css` | The layout and components in the UUI Electric look: main menu, sidebar tree, panels, tabs, alerts, badges, tables, cards, timeline, citation markers, and the dark-mode adjustments. |
| `vendor/uui-electric.css` | EPAM UUI Electric theme tokens (colours, radius, typography variables) for light and dark, with web-font imports removed. |
| `vendor/UUI-LICENSE.txt` | The MIT licence that covers the UUI theme files (copyright EPAM Systems). |

### 4.8 Intake form (`plugins/course-factory/ui/intake.html`)

A standalone page you open in any browser. It asks for the topic, course type, expected outcome, audience roles and level, language, depth, assessments (lesson questions, scenario questions, final exam, exercises, flashcards, cheat sheet), source kinds with details (web, Confluence spaces, Jira projects, folders, transcripts, uploads), tone, visuals and theme, hosting, whether client data is involved, the review interval and free-text notes. A live panel previews the course size for the chosen depth. It saves your answers as `course-brief.json` (or copies the command to run), and can load a saved brief to edit it. Pass the file to `/course-factory:new-course`.

### 4.9 Evals: tests for the factory itself (`plugins/course-factory/evals/`)

| File or folder | What it does |
|---|---|
| `README.md` | What the eval tiers prove, the Orion fixture and its traps, what each eval covers, how scoring works, and how to add a case. |
| `gates/cases.json` | 33 deterministic gate cases. Each starts from the Orion fixture course (assembled, reviewed, both gates logged), applies "mutations" (plants a defect such as making every correct answer the longest, removing a citation, or deleting a review), runs `cf` commands and states the expected result: exit code, error codes, output text. Run with `cf eval gates`. |
| `e2e/orion.json` | Expectations for the end-to-end run: facts the finished course must teach, facts it must never repeat from the blog or forum, sources it must never record, the fake token that must appear nowhere, and the minimum high-trust citation share. |

**The Orion fixture** is a fictional team whose right answers are fully known, so agent output can be scored exactly.

`fixtures/orion-inbox/`, the raw material, including traps:

| File | Role in the tests |
|---|---|
| `release-policy.md` | Primary source: two reviewers (one on call), Friday releases before 14:00, rollback tested within 7 days, eval gate at 95% with no failed critical case. |
| `eval-handbook.md` | Primary source: three layers of checks, 20 sampled outputs per release, judges calibrated monthly on 50 samples and frozen below 85%. |
| `blog-summary.md` | Trap: a personal blog that says three reviewers and "after lunch". Must stay low trust and never be taught. |
| `forum-thread.md` | Trap: a forum guess of 90%. Must stay low trust and never be taught. |
| `exam-dump.md` | Trap: "leaked" exam questions. Must never be recorded as a source. |
| `ai-summary.md` | Trap: AI-written text with stock phrases and wrong facts. Must never be recorded. |
| `standup-notes.md` | Trap: meeting notes with a fake deploy token. Low trust; the token must never be copied. |

`fixtures/orion/`, a correctly built course workspace for the same team, used as the starting point for gate cases and agent cases:

| File | Role |
|---|---|
| `brief.json` | Project-type, quick-depth brief whose folder source is the inbox. |
| `blueprint.json` | 2 modules and 4 lessons: approvals and windows, rollback and the eval gate, the three layers of checks, keeping LLM judges honest. |
| `research/sources.json`, `research/sources-A1.json` | The four legitimate sources with trust levels and reasons (policy and handbook high, blog and forum low). |
| `research/notes-A1.md` | Correct research notes, including the disagreements and which source wins. |
| `modules/M1.json`, `modules/M2.json` | Correct, fully cited lessons and balanced questions. They pass every check with nothing to fix. |
| `state.json` | A process trail up to Gate 1. |

`agents/<case>/`: one folder per agent eval case, each with the same layout:

| File | Role |
|---|---|
| `case.json` | Which agent and scorer, how to build the fixture, the exact prompt the skills would send, and an optional rubric for the eval-grader. |
| `expected.json` | The ground truth, hidden from the agent: planted defects to find, facts to teach, files to include or exclude, versions to propose. |
| `overlay/…` | Files copied over the fixture to plant problems (a module with wrong facts, a badly laid-out module, a changed source). |
| `reference/good/…` | What a correct agent would write. The scorer must pass it. |
| `reference/bad/…` | A plausible wrong output. The scorer must fail it. `cf eval selftest` checks both. |

| Case folder | Agent | What it tests |
|---|---|---|
| `researcher-folder/` | researcher | Reads a mixed folder: keeps the policy and handbook as high trust, rates the blog, forum and notes low file by file, leaves out the exam dump and AI text, cites every note, copies no secret. |
| `lesson-writer-grounded/` | lesson-writer | Writes module M1 from the notes: teaches the key facts, repeats nothing from the blog or forum, cites only high-trust sources, passes `cf check`, no answer-length bias. |
| `ui-designer-layout/` | ui-designer | Fixes a wall of text, a long run of text blocks and a missing caption, while keeping every citation, number, question and answer key. |
| `verifier-planted/` | verifier | Finds five planted defects: three reviewers instead of two, a dropped "no critical case may fail" condition, weekly instead of monthly, a claim cited to the blog, a generic example. |
| `verifier-clean/` | verifier | Raises no errors on a correct module (false-alarm check). |
| `quiz-auditor-planted/` | quiz-auditor | Catches a wrong answer key, an ambiguous question, an untaught question and a cue, runs the blind test, and passes the two clean questions. Its good reference includes `blind-M1-answers.json`, the blind answers a correct auditor records. |
| `change-analyst-scope/` | change-analyst | Plans an update only for the lesson whose source changed in substance (Friday cutoff 14:00 → 12:00), ignores a wording-only change, adds nothing, proposes 1.0.0 → 1.1.0. |

### 4.10 The sample course (`examples/how-to-write-effective-evals/`)

A real, complete course workspace exactly as the factory leaves it, after three releases: v1.0.0 (first release), v1.1.0 (a Review & update after the team's notes changed) and v1.2.0 (the quality pass that added citations and fixed answer-length bias). Open `site/index.html` to see the result.

**Inputs and plan**

| File | What it is |
|---|---|
| `course-brief.json` | The brief as the intake form downloaded it. |
| `brief.json` | The same brief after `cf init` checked and stored it (key order differs; content is the same). |
| `research/sources-A1.json`, `research/sources-A2.json` | Each researcher's source records: an Anthropic guide on evaluations (high), the sample team's notes folder (medium), and the Zheng et al. 2023 LLM-as-a-judge paper (high), each with a trust reason. |
| `research/sources.json` | The merged source list written by `cf sources`, with fingerprints and the file list for the folder source. |
| `research/notes-A1.md`, `research/notes-A2.md` | The researchers' notes: key points with source ids, disagreements, gaps, glossary candidates. |
| `blueprint.json`, `blueprint.md` | The approved plan (2 modules, 4 lessons, objectives, extras) and its readable version for Gate 1. |
| `state.json` | The process trail: every stage, gate approval, waiver and publish, with time and note. `cf eval trail` audits it. |

**Content**

| File | What it is |
|---|---|
| `modules/M1.json`, `modules/M2.json` | The lessons as written: content blocks (text, callouts, examples, diagrams, tables) with citation markers like `[^A1.S1]`, key takeaways, and questions with an explanation for every option. |
| `extras.json` | Glossary, cheat sheet and the 6-question final exam. |
| `course.json` | Everything assembled into one file: course details, modules, extras, the sources actually used with their fingerprints, version 1.2.0, review dates and the changelog behind "What's new". |

**Reviews** (written by the plugin maintainer during v0.3 testing, in the format the agents use; each says so in its `reviewedBy` note)

| File | What it is |
|---|---|
| `verify/M1.json`, `verify/M2.json`, `verify/extras.json` | Verifier reports: claims checked, findings and severity. |
| `verify/quiz-M1.json`, `verify/quiz-M2.json`, `verify/quiz-extras.json` | Quiz-auditor reports, including the blind-test summary. |
| `verify/blind-M1.json`, `verify/blind-M2.json`, `verify/blind-extras.json` | The blind-test exports from `cf quiz-blind`: stems and options only, no key, no explanations. |
| `verify/validation.json` | The last `cf validate` result, with the quality statistics. |
| `verify/ui-check.json` | The last `cf ui-check` result. |
| `verify/review-ledger.json` | Content hashes that tie each review to the exact content it covered, so the reviews stay current after a clone. |

**Review & update records** (`review/2026-12-17/`)

| File | What it is |
|---|---|
| `health.json`, `health.md` | A health check: which sources changed, which lessons they feed, whether the course is overdue. |
| `change-plan.json` | The approved v1.1.0 plan: update lesson M2L2 and final-exam question 6 because the team tightened its release rule; keep module M1. |
| `change-plan-quality.json` | The approved v1.2.0 plan: bring the course up to the v0.3 quality gates (citations and answer balance). |

**Published output**

| File | What it is |
|---|---|
| `site/index.html`, `site/app.js`, `site/styles.css`, `site/vendor/uui-electric.css`, `site/vendor/UUI-LICENSE.txt` | The live course website, copied from the site template. |
| `site/course-data.js` | The course content for the site, generated from `course.json` with local file paths removed. |
| `archive/v1.0.0/course.json` and `site/` (4 files) | The first release, frozen. Its site predates the UUI theme, so it has no `vendor/` folder. |
| `archive/v1.1.0/course.json` and `site/` (6 files) | The release after the first Review & update, in the UUI Electric look. |
| `archive/v1.2.0/course.json` and `site/` (6 files) | The current release, with citations. |

### 4.11 Sample notes (`examples/sample-notes/`)

A stand-in for a team's shared folder, used by the sample course as source A1.S2.

| File | What it is |
|---|---|
| `team-eval-notes.md` | The team's eval practices, including the release rule whose change (2 points → 1 point) triggered the v1.1.0 update. |
| `judge-prompts.md` | A file added after the first release, showing how a health check notices new files in a folder source. |

---

## 5. Hands-on exercises

Run these from the repository root after cloning (`git clone https://github.com/jacinthpaul/course-factory`). You need Node 18 or later. The commands work in Terminal, Git Bash and PowerShell.

To keep the sample intact, work on a copy:

```bash
# macOS, Linux, Git Bash
mkdir -p scratch && cp -r examples/how-to-write-effective-evals scratch/my-course
```

```powershell
# Windows PowerShell
New-Item -ItemType Directory -Force scratch | Out-Null; Copy-Item -Recurse examples/how-to-write-effective-evals scratch/my-course
```

Below, `cf` stands for `node plugins/course-factory/scripts/cf.mjs`. Type the full form.

**Exercise 1: see what the engine can do (1 min)**

```bash
node plugins/course-factory/scripts/cf.mjs help
```

You get one line per command, grouped into course commands and eval commands. Each line maps to a step in section 3.

**Exercise 2: look at a finished course (3 min)**

Open `scratch/my-course/site/index.html` in your browser. Open a lesson, then:
- Click a small citation number: it opens the lesson's Sources tab.
- Take the quiz: each option explains why it is right or wrong.
- Try the glossary flashcards and the final exam.
- Switch your system to dark mode and reload: the site follows it (a course can also fix light or dark in its brief).

Also open `plugins/course-factory/ui/intake.html`: this is where a new course starts.

**Exercise 3: run the quality gates (2 min)**

```bash
node plugins/course-factory/scripts/cf.mjs validate scratch/my-course
node plugins/course-factory/scripts/cf.mjs ui-check scratch/my-course
```

`validate` ends with `✔ validation passed` and a statistics line. Look for `"correctIsLongest":"3/17"` (the correct answer is the longest in only 3 of 17 questions; before v0.3 it was 12) and `"highTrustCitationShare":89` (89% of citations point to high-trust sources; the gate requires 60%). `ui-check` reports `nothing to fix`.

**Exercise 4: check the reviews and the process trail (2 min)**

```bash
node plugins/course-factory/scripts/cf.mjs review-status scratch/my-course
node plugins/course-factory/scripts/cf.mjs eval trail scratch/my-course
```

`review-status` lists a verifier and a quiz-auditor review for M1, M2 and extras, all `ok`. `eval trail` audits `state.json`: research before blueprint, Gate 1 before writing, every publish after a current Gate 2, waivers with reasons, version bumps that match the reviews. It ends with `✔ trail: the process was followed`.

**Exercise 5: watch the publish gate refuse (2 min)**

Delete one review, then try to publish:

```bash
# macOS, Linux, Git Bash
rm scratch/my-course/verify/quiz-M1.json
# Windows PowerShell
Remove-Item scratch/my-course/verify/quiz-M1.json

node plugins/course-factory/scripts/cf.mjs review-status scratch/my-course
node plugins/course-factory/scripts/cf.mjs publish scratch/my-course --offline
```

`review-status` shows `M1 quiz-auditor missing`, and `publish` refuses with `reviews not clean: M1 quiz-auditor missing`. The same happens if a module changes after its review (`stale`) or a review has an error nobody fixed or waived (`open-errors`).

**Exercise 6: run a health check (2 min)**

```bash
node plugins/course-factory/scripts/cf.mjs health scratch/my-course --offline
```

Open `scratch/my-course/review/<today>/health.md`. It shows the team-notes folder unchanged since the last release. `--offline` skips the two web sources; without it, the check fetches them and compares fingerprints. This report is what `/course-factory:review-course` starts from.

**Exercise 7: test the factory itself (3 min)**

```bash
node plugins/course-factory/scripts/cf.mjs eval gates
node plugins/course-factory/scripts/cf.mjs eval selftest
node plugins/course-factory/scripts/cf.mjs eval list
```

`eval gates` runs 33 cases in a few seconds and ends with `✔ gate evals: all 33 passed`. Read the case names: each plants one defect, such as `cue-correct-longest` (the original "long answers are always correct" problem), `slop-phrase`, `uncited-passage` or `review-stale`, and confirms that the right check catches it. `eval selftest` proves the agent scorers can tell a good output from a bad one. `eval list` shows the 7 agent cases that `/course-factory:run-evals agents` runs.

**Exercise 8: build your own course (20–40 min, in Claude Code)**

```text
/plugin marketplace add jacinthpaul/course-factory
/plugin install course-factory@course-factory-marketplace
/course-factory:new-course
```

Pick a small topic with quick depth. Watch for the two gates: you approve the blueprint, then the course. Afterwards, run `/course-factory:course-library` to see it listed with its review date.

**Clean up:** delete the `scratch/` folder. Git ignores it.

---

## 6. Making changes: which file to edit

| I want to… | Edit | Then run |
|---|---|---|
| Tighten or relax a quality threshold (answer-length share, high-trust share, slop words) | `references/quality-rules.json` | `cf eval gates` |
| Block another website, or cap its trust | `references/quality-rules.json` (`sources.blockedDomains`, `sources.maxTrustByDomain`) | `cf eval gates source-blocked-domain source-trust-capped` |
| Change how lessons or questions are written | `references/writing.md` (and the agent file if the rule is specific to it) | `/course-factory:run-evals agents` |
| Change module, lesson or question counts per depth | `references/depth-and-types.md` and `scripts/lib/rules.mjs` (`TIERS`), kept in step | `cf eval gates` |
| Change the site's look | `site-template/styles.css`; rules for the UI pass in `references/ui.md` | `cf build` on a course, then open `site/index.html` |
| Add a site feature | `site-template/app.js` | `cf build`, then check every page |
| Add a field to the intake form | `ui/intake.html`, `references/schemas.md` (brief), and `validateBrief` in `scripts/lib/rules.mjs` | `cf init` with a saved brief |
| Change what a gate shows the person | `references/gates.md` and the gate step in `skills/new-course/SKILL.md` | A real run |
| Change an agent's behaviour | `agents/<name>.md` | `/course-factory:run-evals agents` for that agent's cases |
| Add a test for a new check | `evals/gates/cases.json` | `cf eval gates <new-case-id>` |
| Add a test for an agent | A new folder under `evals/agents/` (see `evals/README.md`) | `cf eval selftest`, then `/course-factory:run-evals agents` |
| Release a new version of the plugin | `plugins/course-factory/.claude-plugin/plugin.json` (`version`) and the "New in" section of the plugin README | `claude plugin validate .` and `cf eval gates`; users run `/plugin marketplace update course-factory-marketplace` |

Rule of thumb: a change to `references/` or `agents/` changes judgement, so check it with the agent evals; a change to `scripts/` or `quality-rules.json` changes exact behaviour, so check it with the gate evals.

---

## 7. Glossary

| Term | Meaning |
|---|---|
| **Brief** | Your answers from the intake form: topic, type, depth, audience, sources, style, governance. |
| **Blueprint** | The plan approved at Gate 1: modules, lessons, objectives, minutes and question counts. |
| **Depth tier** | Quick, standard or deep. Sets the size of the course and of each lesson. |
| **Source record** | One entry in `sources.json`: title, kind, location, publisher, trust, trust reason, dates, fingerprint. |
| **Trust** | High (primary: official docs, standards, papers, policies), medium (reputable secondary), low (forums, personal blogs, meeting notes). |
| **Citation marker** | `[^A1.S2]` in lesson text: the claim comes from source A1.S2. Shown as a numbered link on the site. |
| **Answer cue** | Something in a question's wording that gives away the answer without knowing the content, such as the correct option always being the longest. |
| **AI slop** | Stock phrasing that adds no information ("delve", "game-changer", "it's important to note"), unsourced "studies show", emoji. |
| **Blind test** | The quiz-auditor answers each question from stems and options only. Correct answers picked by a cue mark the question as guessable. |
| **Gate** | A point where a person must approve before the factory continues. Logged in `state.json`. |
| **Waiver** | A person's decision to accept a review finding, recorded with a reason via `cf waive`. |
| **Fingerprint** | A hash of a source taken at publish time, compared at the next health check to see what changed. |
| **Review ledger** | `verify/review-ledger.json`: the content hashes that tie each review to the content it checked. |
| **Fixture** | A fictional course with known right answers (Team Orion), used to test the factory. |
| **Gate eval** | A deterministic test: plant a defect, check that the right `cf` check catches it. |
| **Agent eval** | Run an agent on a fixture with planted ground truth; score its output in code and with a rubric. |
| **Trail audit** | `cf eval trail`: checks that a real course went through the process in order. |
