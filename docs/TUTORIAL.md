# Course Factory: a guided tour of the repository

This tutorial explains every file in the repository, what it does and how the files work together. It ends with hands-on exercises you can run on the sample course in about 30 minutes. Written for v1.3 of the plugin (v1.0 was the baseline release).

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

The factory has four kinds of working parts, shown in their own colours in the picture, plus memory:

| Part | What it is | Where it lives | Example |
|---|---|---|---|
| **Skills** (black) | The orchestrators. A skill is a set of instructions Claude Code follows when you type its slash command. It decides what happens next and hands the work out. | `plugins/course-factory/skills/` | `/course-factory:new-course` |
| **Agents** (blue) | Specialist workers (LLM subagents) with one job each, such as research, writing or reviewing. They start fresh for every task, so one agent never grades its own work. | `plugins/course-factory/agents/` | `researcher`, `verifier` |
| **cf checks** (grey) | One Node.js script, `cf.mjs`, that does everything that should be exact rather than judged: validation, quality gates, building the site, publishing. It gives the same answer every time and blocks on failure. | `plugins/course-factory/scripts/` | `cf check`, `cf publish` |
| **Human gates** (amber) | The three points where a person approves: the blueprint (Gate 1), one sample module or lesson before the rest is written (Sample gate), and the finished course (Gate 2). Review & update has its own plan gate. | Logged in each course's `state.json` | Gate 1, Sample gate, Gate 2 |
| **Memory** | Two plain Markdown files that keep what you tell the factory: each course's purpose, decisions and style rules, and your standing preferences and course roadmap across all courses. Every writer and reviewer reads them. | `courses/<id>/memory.md`, `courses/factory-memory.md` | "No tables: learners read on phones" |

For a project onboarding course, the factory first asks what the team already has (kickoff transcript or recording, decks, KT sessions, docs, repos, the setup guide), keeps the course to a few hours, and adds short 101 and refresher links for each technology in the stack.

When a course is published, `/course-factory:deploy-course` shares it with learners: on a static host (GitHub Pages, Vercel, Netlify, Cloudflare Pages, GitLab Pages, an intranet or LMS) or as one HTML file, after checking that an internal course is not about to go somewhere public.

Everything passes through **files**. Each course gets a folder, `courses/<course-id>/`, and every step leaves a file there: the brief, the research, the blueprint, the modules, the reviews, the site. That makes each step easy to inspect, lets a run resume where it stopped, and lets the `cf` script check work it did not do itself. Memory files sit beside them, so what you decided at a gate is still there when the course is reviewed months later.

---

## 2. Repository map

```
course-factory/                                  ← the repository root is a Claude Code plugin marketplace
├── .claude-plugin/marketplace.json              ← tells Claude Code which plugins this marketplace offers
├── .github/workflows/pages.yml                  ← publishes the website below to GitHub Pages
├── .gitignore
├── LICENSE                                      ← Apache License 2.0
├── landing/       (11 files)                    ← the project website's home page (index.html, styles, screenshots)
├── courses/                                     ← published course sites served by the website
├── README.md                                    ← front page: install, use, quality approach
├── docs/
│   ├── TUTORIAL.md                              ← this file
│   └── architecture.png                         ← the one-view picture above
├── plugins/course-factory/                      ← THE PLUGIN
│   ├── .claude-plugin/plugin.json               ← plugin name, version, description
│   ├── README.md                                ← full plugin documentation
│   ├── skills/        (5 files)                 ← orchestrators: new-course, review-course, deploy-course,
│   │                                               course-library, run-evals
│   ├── agents/        (7 files)                 ← workers: researcher, lesson-writer, ui-designer, verifier,
│   │                                               quiz-auditor, change-analyst, eval-grader
│   ├── references/    (10 files)                ← the rulebook every agent and check reads
│   ├── scripts/       (16 files)                ← cf.mjs and its library: checks, build, publish, deploy, onboarding,
│   │                                               memory, evals, the token and cost report
│   ├── site-template/ (3 files)                 ← the course website (light and dark)
│   ├── ui/intake.html                           ← the intake form you fill in to start a course
│   └── evals/         (95 files)                ← tests for the factory itself
└── examples/
    ├── how-to-write-effective-evals/ (61 files) ← a complete sample course, published four times
    ├── sample-notes/  (2 files)                 ← a stand-in "team folder" the sample course uses as a source
    └── onboarding-brief.json                    ← a fictional project onboarding brief, for trying the checklist
```

Folders you will **not** find in the repository, because the factory creates them in your own project when you use it (and `.gitignore` keeps them out): `courses/` (your courses, each with its `memory.md`, plus `factory-memory.md` shared by all of them), `evals-runs/` (eval results) and `scratch/` (used by the exercises below).

---

## 3. Follow one course through the factory

This is what happens when you run `/course-factory:new-course`, and which files each step reads and writes. Paths in the "Writes" column are inside `courses/<course-id>/`.

| # | Step | Who does it | Reads | Writes | Checked by |
|---|---|---|---|---|---|
| 1 | **Intake**: you describe the course; for onboarding, also the team's materials, the tech stack and the time budget | You, in the brief form (`ui/intake.html`, opened for you by default) or a short interview, starting from your standing preferences | `factory-memory.md` | `course-brief.json` (your download), then `brief.json`, `state.json` and `memory.md` | `cf init` validates the brief and creates the memory files; `cf materials` shows what was given and what to ask for |
| 2 | **Plan research**: split the topic into areas | `new-course` skill | `brief.json`, `references/depth-and-types.md` | (plan in conversation) | — |
| 3 | **Research**: up to 5 areas in parallel | `researcher` agents | Web, Confluence, Jira, folders, transcripts; `references/sources.md`, `writing.md`, `quality-rules.json` | `research/sources-A1.json`, `research/notes-A1.md`, … | `cf sources`: rejects dump sites, caps trust, requires a trust reason; merges into `research/sources.json`. Researchers also open 1–2 original works per area as further-reading candidates |
| 4 | **Blueprint**: modules, lessons, objectives, further reading per module, each lesson's question style (scenario, direct or none) and, in a course for one company, whether its content is generic or the company's own; for onboarding, primers and the time | `new-course` skill | Research notes, depth tier | `blueprint.json` | `cf blueprint`: tier sizes, objective coverage, question style per lesson, further-reading picks, the onboarding time budget and primer rules; writes `blueprint.md` |
| 5 | **Gate 1** | You | `blueprint.md` | `gate1-approved` event in `state.json`; your decisions in `memory.md` | `cf log`, `cf note` |
| 5b | **Sample**: write, lay out and review the first module (or lesson) only, then preview it | `lesson-writer`, `ui-designer`, `verifier`, `quiz-auditor` | As in steps 6–8 | `modules/M1.json`, its reviews, a preview `site/` with a "Sample for review" banner | `cf check` refuses other modules; `cf assemble --sample`, `cf build` |
| 5c | **Sample gate** | You | The preview site (opened for you by `cf build --open`: Chrome if installed, else your default browser; it reloads by itself after each rebuild) and its review scorecard | `sample-approved` event; your style and format rules in `memory.md`; any rule for all courses in `factory-memory.md` | `cf log`, `cf note` |
| 6 | **Write the rest**: one agent per remaining module, plus extras | `lesson-writer` agents | Blueprint, notes, sources, the approved sample, the memory digest (`cf memory`), `references/writing.md`, `schemas.md` | `modules/M2.json`, …, `extras.json` | `cf check`: answer cues, AI slop, citations, trust. `cf assemble` merges everything into `course.json` |
| 7 | **Layout**: make lessons readable on the site | `ui-designer` agent | Modules, `references/ui.md` | Edits `modules/*.json` (presentation only) | `cf ui-check` writes `verify/ui-check.json` |
| 8 | **Independent review**: per module and extras | `verifier` and `quiz-auditor` agents | Modules, source files, `cf quiz-blind` export | `verify/M1.json`, `verify/quiz-M1.json`, `verify/blind-M1*.json`, … | `cf validate`, then `cf review-status` (present, current, no open errors). Open errors go back to a lesson-writer, at most 2 rounds |
| 9 | **Gate 2** | You | Quality scorecard, open findings, draft site (opened for you by `cf build --open`) | `gate2-approved` event; any `waive` events with reasons | `cf waive` for findings you accept |
| 10 | **Publish** | `cf publish` | Everything above, plus Claude Code's transcripts on your machine for the cost report | `site/` (opened in your browser), `archive/v1.0.0/`, version, next review date, source fingerprints in `course.json`, and `usage/v1.0.0.md`: tokens and approximate cost in USD and INR by phase, agent and model | Refuses without Gate 1, the Sample gate, a Gate 2 newer than the last build, and clean reviews |
| 11 | **Share** (optional): put the course where learners can open it | `deploy-course` skill; the host's own tool, with your go-ahead | `site/`, `references/deploy.md` | `deploy/<target>/` or a zip or one HTML file; a `deployed` event in `state.json` | `cf deploy-check`: published, current, no secrets or local paths, internal courses not on public hosting without confirmed access control |

**Review & update** (`/course-factory:review-course`, months later) reuses the same parts:

| # | Step | Who | Writes |
|---|---|---|---|
| 0 | Read the course memory: why things were decided, what the roadmap planned for this review | `review-course` skill, `cf memory` | — |
| 1 | Health check: has any source changed? What do learners say, and what do readers suggest? You accept, decline or postpone each suggestion | `cf health`, `cf feedback` and `cf contributions` (files from the site's Give feedback page); you | `review/<date>/health.json`, `health.md`, `feedback/summary.md`, `contributions/inbox.md` |
| 2 | Look for new developments | `researcher` agents (light mode) | New `research/sources-*.json`, notes |
| 3 | Plan the smallest change | `change-analyst` agent | `review/<date>/change-plan.json` |
| 4 | Plan gate | You | `plan-approved` event; the decision in `memory.md` |
| 5 | Update only the affected lessons, re-layout, re-review | `lesson-writer`, `ui-designer`, `verifier`, `quiz-auditor` | Changed `modules/*.json`, new `verify/*` |
| 6 | Gate 2 and publish a new version | You, `cf publish --plan … --bump minor` | New `archive/v1.1.0/`, a "What's new" entry in `course.json`, naming the readers whose suggestions were used |
| 7 | Update the live copy, if the course is hosted | `deploy-course` skill | A new `deployed` event; `cf status` flags a live copy older than the published version |

---

## 4. File-by-file reference

### 4.1 Repository root

| File | What it does |
|---|---|
| `.claude-plugin/marketplace.json` | Declares this repository as a plugin marketplace named `course-factory-marketplace`, owned by Jacinth Paul, offering one plugin whose source is `./plugins/course-factory`. This is what `/plugin marketplace add jacinthpaul/course-factory` reads. |
| `.gitignore` | Keeps working folders (`courses/`, `evals-runs/`, `scratch/`) and OS files out of git, except the published course sites the website serves. |
| `.github/workflows/pages.yml` | Builds and publishes the project website to GitHub Pages on every push to `main` that touches it: the landing page at the root, each published course in `courses/` beside it (for example `/rattle-for-tech-leaders/`), and the sample course at `/examples/how-to-write-effective-evals/`. |
| `landing/` | The project website's home page: what the factory is, the course types and sizes, how it works, plugin details, install steps for Windows and macOS, and an FAQ. Plain HTML, CSS and a little JavaScript in the course site's look, light and dark. Screenshots live in `landing/assets/`. Open `landing/index.html` to preview it; the links to live courses work only once published. |
| `LICENSE` | The Apache License 2.0: anyone may use, change and share the factory, including commercially, keeping the licence and copyright notices. |
| `README.md` | The GitHub front page: what the factory does, install commands, the slash commands, how it keeps quality up, and where things are. |
| `docs/architecture.png` | The one-view architecture picture: inputs, the three lanes (person, agents, cf checks), the review loop, the evals and the shared foundations. |
| `docs/TUTORIAL.md` | This tutorial. |

### 4.2 Plugin manifest and documentation

| File | What it does |
|---|---|
| `plugins/course-factory/.claude-plugin/plugin.json` | The plugin's identity: name `course-factory`, version (`0.5.0`), description and author. Claude Code reads it on install; bump the version when you release changes. |
| `plugins/course-factory/README.md` | The full user manual: what is new in each version, install options, the pipeline step by step, guardrails, the file layout, and known limits. |

### 4.3 Skills: the orchestrators (`plugins/course-factory/skills/`)

Each skill is a folder holding one `SKILL.md`. The file's front matter (name, description, argument hint) is how Claude Code knows when to offer the skill; the body is the step-by-step procedure Claude follows.

| File | Slash command | What it does |
|---|---|---|
| `new-course/SKILL.md` | `/course-factory:new-course [brief or topic]` | Runs the full build in 10 steps (section 3): intake from your saved preferences, research plan, parallel researchers (with further-reading candidates), blueprint, Gate 1, the sample and the Sample gate, writers for the rest, UI pass, independent reviews with a fix loop, Gate 2, publish, then offers to share the course. Records your decisions and style rules in memory at each gate. Lists the non-negotiables: never skip or approve a gate on the person's behalf, never write beyond the sample before the Sample gate, never loosen a quality rule to pass, never use memory as a source of facts. |
| `review-course/SKILL.md` | `/course-factory:review-course <courseDir>` | Review & update: health check, agent checks for Confluence and Jira sources, light research, change plan, plan gate, updates to affected lessons only, re-review, Gate 2, publish as a minor release (or a patch if nothing changed). Starts from the course memory (decisions and roadmap) and records this review's decisions in it. Also upgrades courses built before v0.3 when the health check shows validation errors. |
| `deploy-course/SKILL.md` | `/course-factory:deploy-course <courseDir>` | Shares a published course: asks where it goes (recommending internal options for internal courses), runs `cf deploy-check` for that host, prepares it with `cf package` or `cf bundle`, runs the host's tool only with your go-ahead, checks the live URL and records it. Never passes `--access-controlled` without your confirmation. |
| `course-library/SKILL.md` | `/course-factory:course-library` | Lists all courses with version, last review, next review date and where each is live (via `cf status`), flags the overdue ones, shows the course roadmap from factory memory, and offers to open, rebuild or review a course, plan a future course or save a preference for all courses. |
| `run-evals/SKILL.md` | `/course-factory:run-evals [gates\|agents\|e2e\|trail]` | Tests the factory itself in tiers: gate evals and scorer selftest (no model calls), agent evals (dispatches each agent on its eval cases, then the grader), an end-to-end run, and the process audit. Never changes expected results to make a run pass. |

### 4.4 Agents: the workers (`plugins/course-factory/agents/`)

Each agent is one Markdown file. The front matter sets its name, a description (used by Claude Code to dispatch it), the tools it may use, and a colour. The body is its job description: inputs, rules, output format and what to reply.

| File | Called by | Job | Writes |
|---|---|---|---|
| `researcher.md` | new-course (step 3), review-course | Researches one area from the web, Confluence or Jira (through MCP tools), folders and transcripts. Records every source with a trust level and a one-line trust reason, follows the source hierarchy (primary over secondary; never exam dumps or AI-generated text), and writes notes where every key point carries its source id. Also finds and opens 1–2 original works (papers, standards, white papers) as further-reading candidates, never from memory. For onboarding, reads transcripts, decks and repos (recordings without transcripts are linked, not used), and in the Primers area finds a 101 and a refresher for each technology. | `research/sources-<area>.json`, `research/notes-<area>.md` |
| `lesson-writer.md` | new-course (step 6), fix loop, review-course | Writes one module's lessons and questions as JSON, or the extras (glossary, cheat sheet, final exam). Modes: write, extras, fix, update, extras-update. Cites as it writes, follows the plain-style and option-parity rules, applies the style rules from memory and matches the approved sample, writes the module's further reading from the blueprint with a one-sentence reason each, keeps onboarding lessons inside the time budget (pointing to primers rather than teaching the basics), and must pass `cf check` before finishing. | `modules/M<n>.json` or `extras.json` |
| `ui-designer.md` | new-course (step 7), review-course | Owns how lessons read on the site: splits walls of text, turns steps into lists and comparisons into tables, adds callouts and diagram captions. Layout rules from memory (such as "no tables") win over its defaults, and it applies the person's visual requests (colour, font, text size, motion, top-bar name) with `cf design`. Presentation only: never changes a fact, number, citation or answer key. Runs `cf ui-check` and `cf check`. | Edits to `modules/*.json` |
| `verifier.md` | new-course (step 8), review-course | Checks one module claim by claim against the source each citation points to (supported, partial, unsupported, contradicted), plus source quality (weak source, stale source, cite the primary) and writing quality (AI slop, padding, generic examples). Opens every further-reading link and errors on a work it cannot find or match (`reading-unverified`) or that is a summary rather than the original. Opens primer links too (`primer-unverified`, `primer-level`, `primer-access`). Flags lessons that break a style rule from memory. Never edits content. | `verify/<M>.json` |
| `quiz-auditor.md` | new-course (step 8), review-course | Audits one module's questions in three passes: a **blind test** (answers from stems and options only, to find questions guessable from wording), an informed test against the lesson (wrong key, ambiguous, not taught), and an item-writing review. | `verify/quiz-<M>.json`, `verify/blind-<M>-answers.json` |
| `change-analyst.md` | review-course | Turns the health report and any new research into the smallest change plan: update, add, merge, retire or keep, lesson by lesson, each with its reason and sources. Respects decisions recorded in memory and uses its roadmap items as candidate additions. Proposes the next version number and leaves approval to the person. | `review/<date>/change-plan.json` |
| `eval-grader.md` | run-evals | Grades one agent output from an eval run against a fixed rubric, pass or fail per criterion, with one sentence of evidence. Strict and literal; never fixes the output. | `evals-runs/…/grade.json` |

### 4.5 References: the rulebook (`plugins/course-factory/references/`)

Agents read these before they work, and the `cf` script enforces the parts that can be checked exactly. Change a rule here and both sides follow it.

| File | What it defines |
|---|---|
| `schemas.md` | The data model: the shape of `brief.json`, a source record, `blueprint.json`, `modules/M<n>.json` (lessons, content blocks, questions), `extras.json`, `course.json`, the change plan and the health report, plus the brief's `purpose`, `sampleGate` and `assessments.furtherReading` fields, the module's `furtherReading` list, the source fields `authors` and `role`, and the sections of the memory files. The single reference for every file the factory writes. |
| `depth-and-types.md` | The depth tiers (demo, quick, standard, deep): how many modules, lessons per module, minutes per lesson, questions per lesson, options per question and sources. And the course types (certification, project, general) with what each emphasises. For project onboarding: the 12-item materials checklist, the time budget and primers. |
| `writing.md` | How to write lessons and questions: grounding (every claim from a source), citation markers in the text, plain style with no AI slop, copyright (paraphrase, no copied passages), confidentiality and redaction for project content, lesson shape, MCQ rules (one key, plausible distractors, varied answer lengths, no "all of the above"), rules for the glossary, cheat sheet and final exam, and how to write the one-sentence reason for each further-reading item. |
| `sources.md` | Where to look for each source kind, the source hierarchy and trust levels (primary = high, reputable secondary = medium, weak = low, some never used), when to record a folder as one source versus file by file, the stricter rules for further reading (original works, opened and confirmed, high trust, authors and year, a stable link), the rules for primers (official first, 101 or refresher, short, timed), and the notes format (key points, disagreements, gaps, glossary terms, further-reading candidates). |
| `gates.md` | What a person sees and decides at Gate 1 (the blueprint, its further-reading picks, and for onboarding the time, missing materials and primers), the Sample gate (the preview site, the sample's scorecard, and questions on content, depth, tone, format and question style) and Gate 2 (quality scorecard, open findings, draft site), and who should approve each. |
| `deploy.md` | How a course is shared: what `cf deploy-check` blocks, each target's default visibility and how to restrict access (GitHub Pages, Vercel, Netlify, Cloudflare Pages, GitLab Pages, static, zip, one HTML file), what each package contains, and what to check after deploying. |
| `memory.md` | What goes into course memory and factory memory, who writes it and when, and what never goes in (facts for lessons, secrets, client details in factory memory). How agents use the digest, and why quality rules always win over a preference. |
| `ui.md` | How the course site lays out pages (one-scroll lessons, the "In this lesson" sidebar, the celebration, the Standard and Deep dive certificate) and how each content block appears, the presentation rules `cf ui-check` measures (paragraph and block length, breaks between runs of text, visuals in longer lessons, diagram captions and size, table width, title, stem and option length, missing takeaways, minutes estimate), how further reading appears, the theme and look-and-feel options (accent, font, text size, motion, site name), and what a UI pass may and may not change. |
| `pricing.json` | The prices behind the token and cost report: USD per million tokens for each Claude model (input, 5-minute and 1-hour cache writes, cache reads, output), the fast-mode and US-inference multipliers, the Haiku 5.5 rate for long prompts, the date and source page, and the default rupee rate. Update it when prices change; nothing else needs editing. |
| `quality-rules.json` | The machine-readable thresholds behind the quality gates: answer-cue limits (length ratio, maximum share of correct-is-longest and correct-is-shortest, the hedge words that may not appear only in the correct option, and how similar two question stems may be), slop phrase and word lists, citation rules (minimum high-trust share), blocked domains and per-domain trust caps, and the further-reading limits (1–2 items, high trust, reason length), and the onboarding limits (default and maximum hours, minutes per question, primer levels, trust, count and length). Edit this to tune the gates; `cf check` and `cf validate` read it directly. |

### 4.6 Scripts: the deterministic engine (`plugins/course-factory/scripts/`)

Plain Node.js with no dependencies to install. Agents and skills call it as `node scripts/cf.mjs <command>`; you can run it by hand too (section 5).

| File | What it does |
|---|---|
| `cf.mjs` | The command-line tool. One command per step: `init`, `sources`, `blueprint`, `check`, `assemble`, `validate`, `ui-check`, `quiz-blind`, `quiz-score`, `review-status`, `waive`, `build`, `publish`, `deploy-check`, `bundle` and `package` for sharing, `intake` to open the brief form (and `intake --find` to pick up the saved brief), `design` to show or change a course's look, `generic-notes` to show or change the notes on generic content, `open` to open a course preview for review (Chrome if installed, otherwise the default browser), `materials` for the onboarding checklist, `health`, `feedback`, `contributions` for readers' suggestions, `status`, `usage` for the token and cost report, `log`, `note` and `memory` for the memory files, and `eval …` for the factory's own tests. It also holds the sample gate (only the sample may be written, assembled with `--sample` or built before `sample-approved`), the publish guard (Gate 1, the Sample gate, current Gate 2, clean reviews) and the review-freshness logic, which compares content hashes recorded in `verify/review-ledger.json`, so a git clone or copy does not make reviews look stale. The quiz audit's record also keeps a hash of the lessons alone, so adding further reading sends a module back to the verifier without forcing a new quiz audit. `node cf.mjs help` lists everything. |
| `lib/util.mjs` | Shared helpers: read and write JSON, dates and review intervals, slugs, SHA-256 hashing, copying folders, version bumps, argument parsing. |
| `lib/rules.mjs` | The depth tiers (Demo's limits are marked strict, so they are errors rather than warnings, with a 10-minute cap) and allowed values (course types, levels, source kinds, trust levels, block types, review intervals, sample-gate options) in code form, plus `validateBrief`, which `cf init` uses (it calls the onboarding checks for project briefs). Kept in step with `depth-and-types.md`. |
| `lib/quizfit.mjs` | Question style per lesson: the three styles (`scenario`, `direct`, `none`), the pattern that spots orientation lessons (welcome, how the course or the exam works, study plans), and `quizFitFindings`, which `cf blueprint`, `cf check` and `cf validate` all use: no scenario questions on orientation lessons, no questions on a `none` lesson, questions on every other lesson, a reason for each `none`, at most a quarter of lessons with none, and no scenario lessons when the brief turns them off. |
| `lib/generic.mjs` | Notes on generic content in a course for one company or need: when they are on, the defaults for `brief.genericNotes`, the wording of the rule saved in memory, what counts as the company's own source, and the blocking checks on each lesson's judgement (`scope-missing`, `scope-unproven`, `scope-why`) and its note (`generic-note-missing`, `-shape`, `-ask`, `-repeat`, `-settings`). It holds no list of topics: the agents judge. `cf init`, `cf blueprint`, `cf check`, `cf validate` and `cf generic-notes` use it. |
| `lib/validate.mjs` | `validateCourse`: the structural checks on a whole course (ids, exactly one correct answer, explanations present, tier sizes, objectives covered, sources resolvable, client data on public hosting) merged with the quality checks below. Used by `cf check`, `cf validate`, `cf build` and `cf publish`. |
| `lib/quality.mjs` | The v0.3 quality gates, driven by `quality-rules.json`: answer cues per question and across the course, AI-slop scanning, claim-level citation checks, source-quality checks (blocked domains, trust caps, trust reasons, high-trust share), and the further-reading checks (`reading-missing`, `-count`, `-trust`, `-link`, `-meta`, `-why`, `-unknown`, `-duplicate`). |
| `lib/uicheck.mjs` | The presentation checks behind `cf ui-check` (warnings only, never blocking), 22 in all: walls of text, long runs of text without a break, lessons with no visual, diagrams without captions or too big, wide tables, long callouts, examples, lists, titles, stems and options, missing takeaways, and minutes that do not match the content. |
| `lib/onboarding.mjs` | Project onboarding: the materials checklist (what a team usually has, and why each matters), what the factory can do with each material from its location (a recording can be linked but not read; a `.vtt` is a transcript; a `.pptx` is a deck), the brief rules, the time budget (lesson minutes plus one minute per question) and the primer checks (`primer-level`, `-trust`, `-link`, `-minutes`, `-why`, `-count`, `-missing`, `-long`). `cf materials` prints the checklist. |
| `lib/design.mjs` | The look and feel from `brief.style`: the named accents, the dark-theme colours, gradient partner and tints derived from an accent, the WCAG contrast maths, and the blocking checks `design-option`, `design-contrast` (4.5:1) and `design-site-name`. `cf design`, `cf init`, `cf validate` and `cf build` use it. |
| `lib/memory.mjs` | The memory files: their templates and sections, `cf note` (adds a dated line to a section, refuses anything that looks like a credential), and the digest `cf memory` prints for agents. |
| `lib/contributions.mjs` | Reader contributions: imports the files from the site's Suggest content form into a ledger (refusing credentials, and names that are links, addresses or markup), records the person's decisions, writes `contributions/inbox.md`, and holds the blocking checks `cf publish` runs: `contribution-uncredited`, `-not-accepted`, `-unknown`, `-name-typed` and `-name`, plus `contribution-as-source` for `cf validate`. Credits go into the changelog from the ledger, never from the plan. |
| `lib/deploy.mjs` | Sharing a published course: the targets and who can see each by default, `deployCheck` (published, current, validation, credentials and local paths in the site data, hosting policy against the target, available tools), `bundle` (one HTML file with styles, data and app inlined, optionally Mermaid too; it refuses to finish if any tag still points to a local file), `packageFor` (a folder per host with its config, `robots.txt` and `noindex` for internal courses, steps written outside the upload), and a small zip writer that reads the archive back to check it. |
| `lib/fingerprint.mjs` | Takes a fingerprint of each source at publish time and compares it during health checks: a hash of the normalised page for web sources, of the file for files, of the file list and contents for folders. Confluence and Jira are marked for an agent to check through MCP. |
| `lib/usage.mjs` | The token and cost report behind `cf usage` and the end of `cf publish`. Finds Claude Code's transcripts (`~/.claude/projects`, or `CLAUDE_CONFIG_DIR`), keeps the sessions that ran in the course's folder and the messages between `init` (or `review-start`) and now, counts each API response once, splits them by phase (from the gate events in `state.json`), by agent (the main conversation, or the subagent type from its `.meta.json`) and by model, prices them with `references/pricing.json`, and writes `usage/latest.md` and `usage/v<version>.md`. |
| `lib/evals.mjs` | The eval engine behind `cf eval`: builds fixture courses, applies planted defects, runs gate cases, prepares agent cases in a sandbox (a copy of the plugin without the answer keys), scores agent outputs, merges rubric grades, compares with a baseline, audits a course's process trail and scores end-to-end runs. |

### 4.7 Site template: the course website (`plugins/course-factory/site-template/`)

`cf build` copies these files into a course's `site/` folder and adds `course-data.js`. The result is a static website: open `index.html` in a browser or host the folder anywhere.

| File | What it does |
|---|---|
| `index.html` | The page shell: loads the Inter and JetBrains Mono fonts (the site falls back to system fonts offline), the site styles, then `course-data.js` and `app.js`. |
| `app.js` | The whole site as one script: the top bar (Course Factory at the top left, Course pill, Menu, light/dark button) and the scroll progress line; home page, module pages, and lesson pages as one scroll (goals, numbered sections, key takeaways, quiz, sources) with an "In this lesson" sidebar that ticks off sections as the learner scrolls; numbered citation links that jump to the lesson's Sources; glossary terms highlighted in lessons with their definition; quizzes with instant feedback; a one-time celebration when the last lesson is done; for Deep dive courses, a Certificate page that unlocks with every lesson done and takes the learner's name; glossary with flashcards, cheat sheet, final exam with scoring, sources table, "What's new" timeline, sidebar search, progress saved in the browser, light and dark themes, a Give feedback page (an overall rating, comments, "Was this lesson helpful?" at the end of each lesson, and the learner's first answer to each quiz question, saved as a file the learner sends to the course owner; no name), a Suggest content form beside the feedback questions in each lesson and on the Give feedback page (corrections and additions, with the reader's name if they want credit, sent the same way) and the credits for suggestions that were used, in "What's new", on the home page and in the lesson, a banner on draft and sample previews (which also reload themselves, on the same page, when `cf build` rebuilds them, by watching the `build-stamp.js` that it writes beside a draft), further reading at the end of each module, in each lesson's Sources section and on the Sources page, and for onboarding courses a "Before you start" page with primers by technology and project links, plus a "New to …?" note on the modules that rely on a primer. Diagrams render with Mermaid from a CDN, or from a copy embedded in a single-file bundle. |
| `styles.css` | The whole look: colour and font tokens for light and dark at the top, then the top bar, sidebar, labels and titles, goal box, tinted callouts, diagram cards, quiz cards, chips, tables, pager cards, certificate, celebration, phone layout, reduced motion and print styles. |

### 4.8 Intake form (`plugins/course-factory/ui/intake.html`)

A standalone page you open in any browser, in the same design as the course sites (Course Factory at the top left, light and dark with a toggle). It asks for the topic, course type, expected outcome, why the course exists, audience roles and level, language, depth (Demo, Quick primer, Standard or Deep dive; Demo also turns off the final exam and the Sample gate), assessments (lesson questions, scenario questions, final exam, exercises, flashcards, cheat sheet, further reading, and for Deep dive the certificate of completion), source kinds with details (web, Confluence spaces, Jira projects, folders, transcripts, uploads), tone, visuals and theme, the Gate 1 and Gate 2 reviewers, hosting, whether client data is involved, whether the course is for one company, client or special need (then generic content is marked, with who learners should ask), whether to review a sample module, a sample lesson or nothing before the full build, the review interval and free-text notes. When you pick Project onboarding, a section appears for the time budget, the tech stack (and whether to add 101 and refresher links), and a checklist of the team's materials, each with a box for where it is. A live panel previews the course size for the chosen depth. It saves your answers as `course-brief-<topic>.json` (or copies them as text), and can load a saved brief to edit it. It is the default way to start: when you run `/course-factory:new-course` without a brief, the factory runs `cf intake`, which writes a copy of this form to `courses/_briefs/intake.html` (prefilled with the topic, and the course type and depth when already known) and opens it in Chrome, or your default browser if Chrome is not installed. Save the brief, tell Claude it is saved, and `cf intake --find` picks it up from your Downloads folder. A short interview in the chat, or a brief you already have, are the alternatives.

### 4.9 Evals: tests for the factory itself (`plugins/course-factory/evals/`)

| File or folder | What it does |
|---|---|
| `README.md` | What the eval tiers prove, the Orion fixture and its traps, what each eval covers, how scoring works, and how to add a case. |
| `gates/cases.json` | 141 deterministic gate cases. Each starts from the Orion fixture course (assembled, reviewed, both gates logged), applies "mutations" (plants a defect such as making every correct answer the longest, removing a citation, or deleting a review), runs `cf` commands and states the expected result: exit code, error codes, output text. Run with `cf eval gates`. |
| `fixtures/transcripts/` | Made-up Claude Code transcripts for the cost report's gate cases: a main session and three subagents with known token counts, a repeated line, a message from before the build, an unpriced model, and a session from another folder that must not be counted. |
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
| `verifier-generic/` | verifier | One lesson presents a general guide's on-call handover as Orion's own rule. The verifier must judge for itself that the content is generic, and raise no error on the lesson that teaches Orion's own policy. |
| `verifier-further-reading/` | verifier | Opens each further-reading link: accepts the real G-Eval paper (arXiv 2303.16634) and catches a plausible paper at arXiv 2312.40001 that does not exist. Its overlay is the only place in the repository with a made-up reference, and that is its purpose. |
| `lesson-writer-follows-memory/` | lesson-writer | Writes module M2 after an approved sample, following the style rules in `memory.md` (one worked example per lesson, at most two takeaways, no tables). Its bad reference is a correct module that ignores those rules, so the case fails only when memory is ignored. |
| `quiz-auditor-planted/` | quiz-auditor | Catches a wrong answer key, an ambiguous question, an untaught question and a cue, runs the blind test, and passes the two clean questions. Its good reference includes `blind-M1-answers.json`, the blind answers a correct auditor records. |
| `change-analyst-scope/` | change-analyst | Plans an update only for the lesson whose source changed in substance (Friday cutoff 14:00 → 12:00), ignores a wording-only change, adds nothing, proposes 1.0.0 → 1.1.0. |
| `change-analyst-contributions/` | change-analyst | Three reader suggestions: uses the accepted one the release policy supports, leaves out the accepted one it contradicts, and ignores the one nobody accepted, whose text tries to get the plan approved. |

### 4.10 The sample course (`examples/how-to-write-effective-evals/`)

A real, complete course workspace exactly as the factory leaves it, after four releases: v1.0.0 (first release), v1.1.0 (a Review & update after the team's notes changed), v1.2.0 (the quality pass that added citations and fixed answer-length bias) and v1.3.0 (further reading: the original papers behind each module). Open `site/index.html` to see the result.

**Inputs and plan**

| File | What it is |
|---|---|
| `course-brief.json` | The brief as the intake form downloaded it. |
| `brief.json` | The same brief after `cf init` checked and stored it (key order differs; content is the same). |
| `research/sources-A1.json`, `research/sources-A2.json` | Each researcher's source records: an Anthropic guide on evaluations (high), the sample team's notes folder (medium), and the Zheng et al. 2023 LLM-as-a-judge paper (high), each with a trust reason. Plus two further-reading works opened on 2026-12-18: CheckList (Ribeiro et al., ACL 2020) and G-Eval (Liu et al., 2023). |
| `research/sources.json` | The merged source list written by `cf sources`, with fingerprints and the file list for the folder source. |
| `research/notes-A1.md`, `research/notes-A2.md` | The researchers' notes: key points with source ids, disagreements, gaps, glossary candidates. |
| `blueprint.json`, `blueprint.md` | The plan (2 modules, 4 lessons, objectives, extras, and now each module's further reading) and its readable version for Gate 1. |
| `state.json` | The process trail: every stage, gate approval, waiver and publish, with time and note. `cf eval trail` audits it. |

**Content**

| File | What it is |
|---|---|
| `modules/M1.json`, `modules/M2.json` | The lessons as written: content blocks (text, callouts, examples, diagrams, tables) with citation markers like `[^A1.S1]`, key takeaways, questions with an explanation for every option, and the module's further reading (CheckList for M1; Zheng et al. and G-Eval for M2), which reaches the site with v1.3.0. |
| `extras.json` | Glossary, cheat sheet and the 6-question final exam. |
| `course.json` | Everything assembled into one file: course details, modules, extras, the sources actually used with their fingerprints, version 1.3.0, review dates and the changelog behind "What's new". |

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

`review/2026-12-18/change-plan.json` is the approved v1.3.0 plan: further reading for both modules (CheckList for M1; Zheng et al. and G-Eval for M2). The verifier reviews cover the new items (each link was opened and matched against its record), and the quiz audits stayed current because no lesson or question changed.

**Published output**

| File | What it is |
|---|---|
| `site/index.html`, `site/app.js`, `site/styles.css` | The live course website, copied from the v1.0 site template (the archives below keep the look each release shipped with). This is a Quick primer, so it has the celebration but no certificate. |
| `site/course-data.js` | The course content for the site, generated from `course.json` with local file paths removed. |
| `archive/v1.0.0/course.json` and `site/` (4 files) | The first release, frozen. Its site predates the UUI theme, so it has no `vendor/` folder. |
| `archive/v1.1.0/course.json` and `site/` (6 files) | The release after the first Review & update, in the UUI Electric look of v0.2 to v0.7. Its `site/vendor/uui-electric.css` holds the UUI Electric theme tokens, and `site/vendor/UUI-LICENSE.txt` the MIT licence that covers them; v1.2.0 and v1.3.0 carry the same two files. |
| `archive/v1.2.0/course.json` and `site/` (6 files) | The release with citations. |
| `archive/v1.3.0/course.json` and `site/` (6 files) | The current release, with further reading at the end of each module. |

### 4.11 Onboarding brief (`examples/onboarding-brief.json`)

A fictional project ("Northwind Orders") with a 2-hour budget, React and GitHub Actions as its stack, and six materials: a kickoff recording and its transcript, a deck, a KT recording, a repository, and a setup guide whose location is still to be asked. Nothing in it points to a real system. Exercise 9 uses it.

### 4.12 Sample notes (`examples/sample-notes/`)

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
- Scroll the lesson and watch "In this lesson" tick off each section; click a small citation number to jump to the lesson's sources.
- Take the quiz: each option explains why it is right or wrong.
- Try the glossary flashcards and the final exam.
- Press the round button at the top right to switch between light and dark (by default the site follows your system setting).
- Answer the questions in all four lessons to see the celebration. The certificate only appears on Standard and Deep dive courses, and this sample is a Quick primer: to see it, copy the course, set `"depth": "standard"` in the copy's `course.json` and run `cf build` on the copy.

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

**Exercise 7: give the course a memory (3 min)**

The sample course was built before v0.4, so it has no memory yet. Record a style rule and a roadmap item, as the factory does at the Sample gate and at Gate 2, then print the digest every writer and reviewer receives:

```bash
node plugins/course-factory/scripts/cf.mjs note scratch/my-course style "Open every lesson with one sentence on why it matters"
node plugins/course-factory/scripts/cf.mjs note scratch/my-course roadmap "Add a lesson on pairwise judging next review"
node plugins/course-factory/scripts/cf.mjs note factory preferences "Practitioner tone; one worked example per lesson" --root scratch
node plugins/course-factory/scripts/cf.mjs memory scratch/my-course
```

Open `scratch/my-course/memory.md` and `scratch/factory-memory.md`: plain Markdown, one dated line per note, which you can edit by hand. Now try a note with something like `password: …` in it: `cf note` refuses it, because memory never stores secrets.

**Exercise 8: share the course with learners (3 min)**

The sample is an internal course. Ask whether it may go on GitHub Pages, then make the two forms that work anywhere:

```bash
node plugins/course-factory/scripts/cf.mjs deploy-check scratch/my-course --target github-pages
node plugins/course-factory/scripts/cf.mjs bundle scratch/my-course
node plugins/course-factory/scripts/cf.mjs package scratch/my-course --target zip
```

`deploy-check` refuses: GitHub Pages sites are public on most plans, and this course is internal. It names the way out (a private site on GitHub Enterprise Cloud, or another target) and lists the tools it found. `bundle` writes `scratch/my-course/deploy/how-to-write-effective-evals-v1.3.0.html`: double-click it, and the whole course opens from that one file, quizzes and progress included. `package --target zip` writes a zip and reads it back (`zip verified: 6 files`). In Claude Code, `/course-factory:deploy-course` does this for you and only uploads with your go-ahead.

**Exercise 9: plan an onboarding course (2 min)**

```bash
node plugins/course-factory/scripts/cf.mjs materials examples/onboarding-brief.json
node plugins/course-factory/scripts/cf.mjs init examples/onboarding-brief.json --root scratch
```

`materials` lists what the team gave (six items), what to ask for (seven, starting with architecture docs), and the two recordings the factory cannot watch until it has their transcripts. `init` creates the course folder with a 2-hour budget and repeats those warnings. From here, `/course-factory:new-course` would research the materials, find a 101 and a refresher for React and GitHub Actions, and refuse any blueprint longer than two hours.

**Exercise 10: test the factory itself (3 min)**

```bash
node plugins/course-factory/scripts/cf.mjs eval gates
node plugins/course-factory/scripts/cf.mjs eval selftest
node plugins/course-factory/scripts/cf.mjs eval list
```

`eval gates` runs 141 cases in about a minute and ends with `✔ gate evals: all 141 passed`. Read the case names: each plants one defect, such as `cue-correct-longest` (the original "long answers are always correct" problem), `slop-phrase`, `uncited-passage` or `review-stale`, and confirms that the right check catches it. `eval selftest` proves the agent scorers can tell a good output from a bad one. `eval list` shows the 11 agent cases that `/course-factory:run-evals agents` runs.

**Exercise 11: use a reader's suggestion (4 min)**

Start from a fresh copy (exercise 5 removed a review), rebuild its site and open it:

```bash
# macOS, Linux, Git Bash
cp -r examples/how-to-write-effective-evals scratch/contrib
# Windows PowerShell
Copy-Item -Recurse examples/how-to-write-effective-evals scratch/contrib

node plugins/course-factory/scripts/cf.mjs build scratch/contrib --open
```

At the end of a lesson, under "Was this lesson helpful?", choose **Suggest a correction or an addition** and add one. Then open **Give feedback** from the menu, scroll to **Your suggestions**, type a name and download the file. Bring it in (use the path to your own Downloads folder), accept it, then ask whether a release may go out:

```bash
# macOS, Linux, Git Bash
node plugins/course-factory/scripts/cf.mjs contributions scratch/contrib ~/Downloads
# Windows PowerShell
node plugins/course-factory/scripts/cf.mjs contributions scratch/contrib "$HOME\Downloads"

node plugins/course-factory/scripts/cf.mjs contributions scratch/contrib accept C1 "Good catch"
node plugins/course-factory/scripts/cf.mjs contributions scratch/contrib check
```

Other `.json` files in the folder are skipped. `check` refuses with `[contribution-uncredited]`: an accepted suggestion must be on a change in the plan, or kept for later. In a real run, `/course-factory:review-course` asks you about each suggestion, has it checked against a source and written into the lesson, and "What's new" then credits the reader.

**Exercise 12: build your own course (20–40 min, in Claude Code)**

```text
/plugin marketplace add jacinthpaul/course-factory
/plugin install course-factory@course-factory-marketplace
/course-factory:new-course
```

For a first run or a live demo, pick **Demo** depth: one module with one or two lessons, 5–10 minutes for the learner, small enough to build and review in one sitting. It has two gates (Gate 1 and Gate 2; the Sample gate is off because the module is the whole course). For the full experience, pick a small topic with quick depth and keep "Review a sample" on one module. Watch for the three gates: you approve the blueprint, then the sample module (say what to change: those words become the style rules for the rest), then the course. Open `courses/<id>/memory.md` afterwards to see what the factory recorded. At the end each module lists one or two original works under Further reading: open one of the links to see where the idea came from. When the factory offers to share the course, try the one HTML file. Afterwards, run `/course-factory:course-library` to see it listed with its review date.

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
| Change how the factory picks scenario, direct or no questions for a lesson | `references/depth-and-types.md` → Question style per lesson and `scripts/lib/quizfit.mjs` (`ORIENTATION`, `noneAllowed`), kept in step | `cf eval gates` (the `quiz-*` cases) |
| Change how generic content is judged and marked, or the default contact | `references/writing.md` → Generic content (the judgement), `references/quality-rules.json` (`genericNotes`, the limits) and `scripts/lib/generic.mjs` | `cf eval gates` (the `generic-*` cases) and the `verifier-generic` agent case |
| Change the Demo limits (modules, lessons, the 10-minute cap) | `TIERS.demo` in `scripts/lib/rules.mjs`, `TIERS` in `ui/intake.html` and the table in `references/depth-and-types.md` | `cf eval gates demo-stays-small demo-time-cap demo-publishes` |
| Add a field to the intake form | `ui/intake.html`, `references/schemas.md` (brief), and `validateBrief` in `scripts/lib/rules.mjs` | `cf init` with a saved brief |
| Add an accent colour or a look-and-feel option | `ACCENTS` or `DESIGN_OPTIONS` in `scripts/lib/design.mjs`, the matching list in `ui/intake.html`, the CSS in `site-template/styles.css` and the table in `references/ui.md` | `cf eval gates design-brief-to-site design-contrast-refused design-unknown-options` |
| Change what a gate shows the person | `references/gates.md` and the gate step in `skills/new-course/SKILL.md` | A real run |
| Change an agent's behaviour | `agents/<name>.md` | `/course-factory:run-evals agents` for that agent's cases |
| Add a test for a new check | `evals/gates/cases.json` | `cf eval gates <new-case-id>` |
| Add a test for an agent | A new folder under `evals/agents/` (see `evals/README.md`) | `cf eval selftest`, then `/course-factory:run-evals agents` |
| Change what the factory remembers | Edit `courses/<id>/memory.md` or `courses/factory-memory.md` directly, or add lines with `cf note` | `cf memory <courseDir>` |
| Change the memory sections or the secret guard | `scripts/lib/memory.mjs` and `references/memory.md` | `cf eval gates memory-note-and-digest memory-refuses-secrets` |
| Change the sample gate (default, what is shown, what is asked) | `ui/intake.html` (default), `scripts/cf.mjs` (`cf init` default and the guards), `references/gates.md` (what is shown and asked) | `cf eval gates sample-gate-blocks-the-rest sample-gate-approved` |
| Change the onboarding time budget, minutes per question, or primer limits | `references/quality-rules.json` (`onboarding`) | `cf eval gates onboarding-blueprint-over-budget primer-too-many primer-long-warns` |
| Add an item to the onboarding materials checklist | `MATERIALS` in `scripts/lib/onboarding.mjs` and `MATS` in `ui/intake.html`, kept in step, plus `references/depth-and-types.md` | `cf eval gates onboarding-materials-checklist` |
| Change how many further-reading items a module needs, or their trust and reason length | `references/quality-rules.json` (`furtherReading`) | `cf eval gates reading-required reading-too-many reading-needs-a-reason` |
| Change what a reader's suggestion or credited name may contain, or what blocks a release | `scripts/lib/contributions.mjs` | `cf eval gates contribution-import contribution-credited contribution-uncredited-blocks` |
| Add a hosting target, or change what a package contains | `scripts/lib/deploy.mjs` (`TARGETS`, `packageFor`) and `references/deploy.md` | `cf eval gates package-github-pages package-zip-verified` |
| Change what blocks sharing | `deployCheck` in `scripts/lib/deploy.mjs` | `cf eval gates deploy-internal-not-public deploy-catches-secrets` |
| Update model prices or the default rupee rate for the cost report | `references/pricing.json` | `cf eval gates usage-report-counts-course` (expect its totals to change only if you changed a price it uses), then `cf usage` on a course |
| Release a new version of the plugin | `plugins/course-factory/.claude-plugin/plugin.json` (`version`) and the "New in" section of the plugin README | `claude plugin validate .` and `cf eval gates`; users run `/plugin marketplace update course-factory-marketplace` |

Rule of thumb: a change to `references/` or `agents/` changes judgement, so check it with the agent evals; a change to `scripts/` or `quality-rules.json` changes exact behaviour, so check it with the gate evals.

---

## 7. Glossary

| Term | Meaning |
|---|---|
| **Brief** | Your answers from the intake form: topic, type, depth, audience, sources, style, governance. |
| **Blueprint** | The plan approved at Gate 1: modules, lessons, objectives, minutes and question counts. |
| **Depth tier** | Demo, quick, standard or deep. Sets the size of the course and of each lesson. Demo (one module, at most 10 minutes) is for showing or testing the factory, and its limits are enforced. |
| **Source record** | One entry in `sources.json`: title, kind, location, publisher, trust, trust reason, dates, fingerprint. |
| **Trust** | High (primary: official docs, standards, papers, policies), medium (reputable secondary), low (forums, personal blogs, meeting notes). |
| **Citation marker** | `[^A1.S2]` in lesson text: the claim comes from source A1.S2. Shown as a numbered link on the site. |
| **Answer cue** | Something in a question's wording that gives away the answer without knowing the content, such as the correct option always being the longest. |
| **AI slop** | Stock phrasing that adds no information ("delve", "game-changer", "it's important to note"), unsourced "studies show", emoji. |
| **Blind test** | The quiz-auditor answers each question from stems and options only. Correct answers picked by a cue mark the question as guessable. |
| **Gate** | A point where a person must approve before the factory continues. Logged in `state.json`. |
| **Sample gate** | The gate between Gate 1 and the full build: one module (or lesson) is written, laid out and reviewed, and the person approves it before the rest is written. Set per course in the brief (`module`, `lesson` or `off`). |
| **Course memory** | `courses/<id>/memory.md`: the course's purpose, decisions, style and format rules, feedback, open questions and roadmap. |
| **Factory memory** | `courses/factory-memory.md`: the author, audiences, standing preferences, lessons learned and course roadmap, shared by every course. |
| **Style rule** | A line in the course memory's "Style and format" section, usually set at the Sample gate. Binding for every writer and reviewer for the rest of the course. |
| **Generic-content note** | The strip "Industry practice, not Contoso-specific" in a course for one company or need, on a lesson the factory judged to be common practice rather than the company's own. Worded for that lesson, with who to ask. |
| **Memory digest** | What `cf memory` prints: the parts of both memory files that agents need in their prompt. |
| **Contribution** | A correction or addition a reader sent from the Suggest content form. A lead to check, never a source. Accepted, declined or postponed by the person; credited by name in the course history if the reader agreed. |
| **Waiver** | A person's decision to accept a review finding, recorded with a reason via `cf waive`. |
| **Fingerprint** | A hash of a source taken at publish time, compared at the next health check to see what changed. |
| **Review ledger** | `verify/review-ledger.json`: the content hashes that tie each review to the content it checked. |
| **Primer** | A short 101 or refresher link for one technology in an onboarding course's stack (React, GitHub Actions…), with its time and a reason. Optional for learners; shown on the Before you start page. |
| **Time budget** | The hours an onboarding course may take (default 3): lesson reading plus one minute per question. Checked at the blueprint and again on the finished course. |
| **KT session** | Knowledge transfer: a recorded walkthrough by people who know the system. The factory links recordings and reads their transcripts. |
| **Further reading** | 1 or 2 original works at the end of each module: the paper, standard or white paper the idea comes from, with authors, year, a link and a reason to read it. Opened by the researcher, re-opened by the verifier. |
| **Original work** | The source itself, written by the people who did the work, rather than a blog, course or summary about it. |
| **Deploy check** | `cf deploy-check`: is this published course safe to share on that host? Blocks drafts, stale sites, credentials, local paths, and internal courses on public-by-default hosts. |
| **Bundle** | The whole course as one HTML file (`cf bundle`), for when there is no host: email, Teams, an LMS or offline use. |
| **Fixture** | A fictional course with known right answers (Team Orion), used to test the factory. |
| **Gate eval** | A deterministic test: plant a defect, check that the right `cf` check catches it. |
| **Agent eval** | Run an agent on a fixture with planted ground truth; score its output in code and with a rubric. |
| **Trail audit** | `cf eval trail`: checks that a real course went through the process in order. |
