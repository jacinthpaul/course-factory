# Course Factory data model

Every course lives in its own workspace folder, `courses/<course-id>/`, under the project the user runs Claude Code in. All files are JSON or Markdown so people can read and diff them.

```
courses/<course-id>/
  brief.json              intake answers (from the form or the interview)
  state.json              stage, gate decisions, history (written by `cf log`)
  research/
    notes-<area>.md       research notes per area, every claim tagged with a source id
    sources-<area>.json   sources found for that area
    sources.json          merged list (written by `cf sources`)
  blueprint.json          objectives, modules, lessons, source map, open questions
  blueprint.md            readable version for Gate 1 (written by `cf blueprint`)
  modules/M1.json …       one file per module, written by lesson-writer agents
  extras.json             glossary, cheat sheet, final exam, capstone
  course.json             assembled course (written by `cf assemble`)
  verify/
    validation.json       deterministic checks (written by `cf validate`)
    M1.json …             verifier findings per module
    gate2.md              what the SME reviews at Gate 2
  review/<date>/          health.json, health.md, change-plan.json (Review & update)
  site/                   the built static site (written by `cf build`)
  feedback/               learners' feedback files (responses/) and summary.md / summary.json (written by `cf feedback`)
  contributions/          readers' suggestions: contributions.json (the ledger) and inbox.md (written by `cf contributions`)
  archive/v<version>/     previous course.json and site, kept on every publish
```

IDs are stable for the life of a course. Never renumber an existing module, lesson or question during an update: learner progress is keyed on them. New items get new IDs (next free number); retired items are removed and recorded in the changelog.

---

## brief.json

Produced by the intake form (`ui/intake.html`) or by the interview in the `new-course` skill.

```json
{
  "briefVersion": 1,
  "courseType": "general",
  "topic": "How to Write Effective Evals",
  "outcome": "Design an eval suite for an LLM feature: pick metrics, write code-based and LLM-judge checks, and read results to decide ship or fix.",
  "purpose": "Teams ship LLM features without a way to tell whether a change made them better or worse",
  "audience": { "role": "Engineers", "level": "intermediate" },
  "language": "English",
  "depth": "standard",
  "assessments": {
    "lessonMcqs": true, "scenarioQuestions": true, "finalExam": true,
    "exercises": false, "flashcards": false, "cheatSheet": true,
    "furtherReading": true
  },
  "sources": [
    { "kind": "web", "enabled": true, "details": "Prefer vendor docs and papers" },
    { "kind": "confluence", "enabled": false, "details": "" },
    { "kind": "folder", "enabled": true, "details": "/Users/me/notes/evals" },
    { "kind": "jira", "enabled": false, "details": "" },
    { "kind": "transcripts", "enabled": false, "details": "" },
    { "kind": "upload", "enabled": false, "details": "" }
  ],
  "style": {
    "tone": "practitioner", "visuals": "diagrams", "theme": "auto",
    "accent": "teal", "font": "sans", "textSize": "standard", "motion": "full",
    "siteName": "", "uiNotes": "More diagrams, fewer tables"
  },
  "governance": {
    "gate1Reviewer": "", "gate2Reviewer": "",
    "hosting": "internal", "clientData": false, "reviewEvery": "6m", "sampleGate": "module"
  },
  "feedback": { "email": "" },
  "genericNotes": { "on": true, "notSpecificTo": "Contoso", "ask": "your delivery lead" },
  "notes": ""
}
```

- `courseType`: `certification` | `project` | `general`
- `audience.level`: `beginner` | `intermediate` | `advanced`
- `depth`: `demo` | `quick` | `standard` | `deep` (see `depth-and-types.md`). `demo` is one module of one or two lessons, at most 10 minutes, for showing or testing the factory.
- `sources`: in priority order. The higher one wins when sources disagree. `kind`: `web`, `confluence`, `folder`, `file`, `jira`, `transcripts`, `upload`.
- `governance.hosting`: `internal` | `public`. `clientData: true` forces `internal`.
- `style.theme`: `auto` (follows the learner's light or dark setting) | `light` | `dark`. The learner can still switch with the theme button. Briefs from before v1.0 used `electric`, `electric-light` and `electric-dark`; these still work and mean the same.
- Look and feel (brief form step 06b, or `cf design` later; all optional, see `ui.md` → Look and feel):
  - `style.accent`: `blue` (default) | `violet` | `teal` | `green` | `amber` | `rose` | `slate`, or a hex colour such as `#1d4ed8`. A hex colour must reach 4.5:1 contrast on the light page; `cf validate` blocks it otherwise (`design-contrast`) and suggests a darker shade. Dark-theme colours are derived and checked in code.
  - `style.font`: `sans` (Inter, default) | `serif` (a book-like serif for lesson text and headings) | `system` (the device's own font).
  - `style.textSize`: `standard` | `large` (lesson text about 12% larger).
  - `style.motion`: `full` | `reduced` (no celebration animation, no smooth scrolling, for every learner).
  - `style.siteName`: up to 30 characters shown at the top left instead of "Course Factory" (`design-site-name`).
  - `style.uiNotes`: layout and design wishes in the person's words. `cf init` copies them into the course memory's **Style and format** section, so the ui-designer and the writers follow them. Never shown on the site.
  Unknown values are refused (`design-option`), by `cf init` for the brief and by `cf validate` for the course.
- `assessments.certificate` (Standard and Deep dive): a certificate of completion that unlocks when every lesson is done; the learner adds their name. On by default for `standard` and `deep`; `false` turns it off. Quick primers and demos never have one (see `ui.md`).
- `assessments.scenarioQuestions`: scenario questions where they fit. The factory still picks `scenario`, `direct` or `none` lesson by lesson; `false` means direct questions only.
- `governance.reviewEvery`: `3m` | `6m` | `12m` | `on-change`
- `governance.sampleGate`: `module` (default for new briefs) | `lesson` | `off`. What the person reviews at the Sample gate, after Gate 1 and before the rest of the course is written. A brief without the field (built before v0.4) behaves as `off`.
- `feedback.email` (optional): where learners send the feedback file from the site's **Give feedback** page; shown on that page. Without it, the page tells learners to send the file to whoever shared the course. `cf feedback <courseDir> <files>` collects the files into `feedback/summary.md` for Review & update.
- The same address receives the file from the **Suggest content** form on the same page.
- `genericNotes` (see `writing.md` → Generic content; `cf init` fills in the defaults and `cf generic-notes` changes them later):
  - `on`: judge every lesson and mark generic content. Default: true when the brief names a company, client or need in `notSpecificTo`, when `courseType` is `project` or when `clientData` is true, unless factory memory says "Generic content notes: off"; false otherwise. A course built before v1.9 has no setting and is not checked until `cf generic-notes <courseDir> --on`.
  - `notSpecificTo`: the company, client or need as learners see it in the note's heading, at most 40 characters. Left out, the heading says "client", "project" or "company". Filling it in means the name may appear in the course.
  - `ask`: who learners should ask, at most 40 characters. Default "your delivery lead".
- `purpose`: why the course exists, in the person's words. Copied into `memory.md`.
- `onboarding` (project courses only; `cf init` adds the defaults):

```json
"onboarding": {
  "timeBudgetHours": 3,
  "primers": true,
  "techStack": ["React", "GitHub Actions"],
  "materials": [
    { "kind": "kickoff", "title": "Client kickoff", "location": "https://contoso.sharepoint.com/.../kickoff.vtt" },
    { "kind": "decks", "location": "C:/Projects/Orion/decks" },
    { "kind": "kt-sessions", "title": "KT 2: deployments", "location": "https://.../kt-2.mp4" }
  ]
}
```

  - `timeBudgetHours`: 0.5 to 8, default 3. Caps the core course (lesson minutes plus one minute per question).
  - `materials[].kind`: `kickoff`, `decks`, `kt-sessions`, `architecture`, `repos`, `setup`, `wiki`, `tracker`, `team`, `glossary`, `release`, `standards`, `other`. `location` is a path, a link, or a space or board key; `(ask the team)` means it exists but the location is still to be asked. The format (recording, transcript, deck, document, folder, link) is read from the location.
  - `techStack`: the technologies a new joiner works with; each gets primers when `primers` is true.

## memory.md and factory-memory.md

Plain Markdown, created by `cf init`, added to with `cf note`. Not part of `course.json` and never published. See `memory.md` in this folder for what goes where.

```markdown
## Style and format
_Rules from the sample gate. Every writer and reviewer follows them for the rest of the course._
- 2026-12-18: Open every lesson with one sentence on why the topic matters.
```

Sections: course memory `purpose`, `decisions`, `style`, `feedback`, `questions`, `roadmap`; factory memory `about`, `audiences`, `preferences`, `lessons`, `roadmap`. `cf memory <courseDir>` prints the digest given to agents.

---

## Source record (research/sources-<area>.json and course.json `sources`)

```json
{
  "id": "A2.S3",
  "title": "Evaluate model outputs (vendor guide)",
  "kind": "web",
  "location": "https://example.com/docs/evals",
  "publisher": "Example Inc.",
  "trust": "high",
  "trustReason": "Vendor's official documentation for its eval tooling",
  "official": false,
  "retrievedAt": "2026-12-17",
  "published": "",
  "lastModified": "2026-11-02",
  "version": "",
  "fingerprint": "",
  "note": "Primary reference for rubric design"
}
```

- `id`: `A<area>.S<n>`, unique across the course. Research area 2's third source is `A2.S3`.
- `kind`: `web` | `confluence` | `jira` | `file` | `folder` | `transcript` | `upload`
- `location`: URL, absolute file or folder path, or Confluence/Jira URL.
- `trust`: `high` | `medium` | `low`. Transcripts are always `low`. Capped by domain (see `sources.md`).
- `trustReason`: required. Why this source is authoritative for what it supports.
- `official`: `true` only for a vendor's own docs or repository on a shared host such as GitHub.
- `own` (optional): `true` when a web page is the company's own (its public handbook, for example); `false` when a file it supplied is general material, such as a textbook. Used to check a lesson's `scope`.
- `version`: exam-guide version, Confluence page version, or similar, when known.
- `fingerprint`: filled by `cf publish` (sha256 of the content). Leave empty.
- `official`: `true` when the page is the vendor's own on a shared host (GitHub's docs or its own repos, for example), which lifts the host's trust cap.
- `authors`: who wrote it ("Ribeiro, Wu, Guestrin, Singh" or "Marco Tulio Ribeiro et al."). Required for further reading unless `publisher` names the body that issued it.
- `role`: `"further-reading"` marks an original work picked for a module's Further reading list; `"primer"` marks a 101 or refresher link for the tech stack (see `sources.md`). Leave it out for ordinary sources.

A further-reading record:

```json
{
  "id": "A1.S5",
  "title": "Beyond Accuracy: Behavioral Testing of NLP Models with CheckList",
  "kind": "web",
  "location": "https://aclanthology.org/2020.acl-main.442/",
  "publisher": "Association for Computational Linguistics (ACL 2020)",
  "authors": "Marco Tulio Ribeiro, Tongshuang Wu, Carlos Guestrin, Sameer Singh",
  "published": "2020-07",
  "trust": "high",
  "trustReason": "The peer-reviewed paper that introduced capability-based behavioural testing for language models",
  "role": "further-reading",
  "retrievedAt": "2026-12-18",
  "fingerprint": ""
}
```

---

## blueprint.json (Gate 1)

```json
{
  "courseId": "how-to-write-effective-evals",
  "title": "How to Write Effective Evals",
  "subtitle": "Measure LLM features before you ship them",
  "courseType": "general",
  "depth": "standard",
  "audience": { "role": "Engineers", "level": "intermediate" },
  "language": "English",
  "objectives": [ { "id": "O1", "text": "Pick metrics that match a feature's risk" } ],
  "modules": [
    {
      "id": "M1",
      "title": "Why evals, and what to measure",
      "summary": "One or two sentences.",
      "objectives": ["O1"],
      "weight": null,
      "lessons": [
        {
          "id": "M1L1",
          "title": "What an eval is",
          "goal": "Learner can explain …",
          "minutes": 8,
          "objectives": ["O1"],
          "sources": ["A1.S1", "A1.S2"],
          "mcqs": 3,
          "quizStyle": "scenario",
          "roles": []
        }
      ],
      "furtherReading": ["A1.S5"]
    }
  ],
  "extras": {
    "glossary": true,
    "cheatSheet": true,
    "flashcards": false,
    "finalExam": { "questions": 20, "passMark": 70 },
    "capstone": "Design an eval suite for a support chatbot"
  },
  "openQuestions": [
    { "id": "Q1", "question": "Stay tool-agnostic or teach one framework?", "options": ["Tool-agnostic", "Pick one"], "why": "Sources split evenly" }
  ],
  "gaps": ["Module 4 has only one high-trust source"]
}
```

- `quizStyle` (every lesson): `scenario` | `direct` | `none`, the factory's call on what kind of check the lesson needs (see `depth-and-types.md` → Question style per lesson). `none` sets `mcqs` to 0 and needs `quizWhy`, one sentence on why there is nothing to check. `cf blueprint` refuses a lesson without it, and `cf assemble` copies it (and `quizWhy`) onto the module's lesson when the writer leaves it out.
- `scope` (every lesson, when `brief.genericNotes.on` is true): `generic` | `mixed` | `specific` | `neutral` (with `scopeWhy`), the factory's call on whether the content is generic or the company's own (see `writing.md` → Generic content). `cf blueprint` refuses a lesson without it.
- `weight`: certification courses only, the exam domain's percentage.
- `roles`: project onboarding only, which roles need the lesson (empty = everyone).
- `furtherReading` (module): the 1 or 2 original works picked for the module, by source id. Shown at Gate 1 so the person can swap them. `cf blueprint` warns when a module has none while `brief.assessments.furtherReading` is on.
- `primers` (project onboarding, top level of the blueprint):

```json
"primers": [
  { "topic": "GitHub Actions", "level": "101", "source": "P.S2", "minutes": 30, "modules": ["M3"],
    "why": "A hands-on first workflow, so the release pipeline lessons make sense on day one." }
]
```

  `topic` comes from the tech stack; `level` is `101` or `refresher`; at most two per topic; `minutes` is how long it takes; `why` is one sentence (6 to 40 words) on what the learner needs it for here; `modules` (optional) shows the primer on those module pages. `cf assemble` copies them to `course.json`.

---

## modules/M<n>.json (written by lesson-writer)

```json
{
  "id": "M1",
  "title": "Why evals, and what to measure",
  "summary": "…",
  "objectives": ["O1"],
  "weight": null,
  "lessons": [
    {
      "id": "M1L1",
      "title": "What an eval is",
      "minutes": 8,
      "objectives": ["O1"],
      "sources": ["A1.S1"],
      "roles": [],
      "blocks": [
        { "type": "text", "md": "Test sets should mirror real traffic [^A1.S1]. Markdown paragraph(s), each claim followed by a citation marker…" },
        { "type": "callout", "tone": "tip", "title": "Rule of thumb", "md": "…" },
        { "type": "example", "title": "Worked example", "md": "…" },
        { "type": "code", "lang": "python", "code": "print('hi')", "caption": "" },
        { "type": "diagram", "mermaid": "flowchart LR\n  A-->B", "caption": "" }
      ],
      "keyTakeaways": ["…", "…"],
      "quiz": [
        {
          "id": "M1L1Q1",
          "stem": "A team ships a summariser…. Which metric should they check first?",
          "options": [
            { "id": "a", "text": "…", "correct": false, "why": "…" },
            { "id": "b", "text": "…", "correct": true,  "why": "…" },
            { "id": "c", "text": "…", "correct": false, "why": "…" },
            { "id": "d", "text": "…", "correct": false, "why": "…" }
          ],
          "objective": "O1",
          "sources": ["A1.S1"],
          "difficulty": "medium"
        }
      ]
    }
  ],
  "exercise": { "title": "…", "md": "…", "solutionMd": "…" },
  "furtherReading": [
    { "source": "A1.S5", "why": "The paper that introduced behavioural test matrices; read it for the full list of capability tests and how the authors found bugs in production models." }
  ]
}
```

- Block `type`: `text` | `callout` (`tone`: `tip` | `note` | `warning`) | `example` | `code` | `diagram` (Mermaid) | `generic` (a note that content is generic: `about`, `ask` and an optional `kind`, see `writing.md` → Generic content).
- `scope` (every lesson, when `genericNotes.on` is true): `generic` | `mixed` | `specific` | `neutral` (with `scopeWhy`). Inherited from the blueprint when left out; the writer changes it when the finished lesson turns out otherwise.
- Markdown supports headings (`###`), **bold**, *italic*, `code`, links, bullet and numbered lists, block quotes, pipe tables and citation markers `[^SOURCE-ID]`. Raw HTML is shown as text.
- `difficulty`: `easy` | `medium` | `hard`.
- `exercise` is optional (deep courses, or when the brief asks for exercises).
- `furtherReading`: 1 or 2 items, from the blueprint, each with a source of role `further-reading` and a one-sentence `why` (8 to 45 words). Shown at the end of the module page, in each lesson's Sources tab and on the course Sources page.

---

## extras.json

```json
{
  "glossary": [ { "term": "LLM-as-judge", "definition": "…", "sources": ["A3.S1"] } ],
  "cheatSheet": { "md": "Markdown, one page" },
  "finalExam": { "passMark": 70, "questions": [ { "id": "FX1", "...": "same shape as a lesson MCQ" } ] },
  "capstone": { "title": "…", "md": "…" }
}
```

Every key is optional; include the ones the blueprint's `extras` asks for.

---

## course.json (assembled by `cf assemble`)

Everything above in one file, plus:

```json
{
  "schemaVersion": 1,
  "id": "how-to-write-effective-evals",
  "version": "1.0.0",
  "status": "draft",
  "builtAt": "2026-12-17",
  "reviewedAt": "2026-12-17",
  "reviewEvery": "6m",
  "nextReviewAt": "2027-06-17",
  "hosting": "internal",
  "clientData": false,
  "changelog": [
    { "version": "1.0.0", "date": "2026-12-17", "summary": "First release", "changes": [] }
  ]
}
```

Project courses also carry `primers` (from the blueprint) and `onboarding`: `{ timeBudgetHours, primers, techStack, links }`, where `links` are the materials with https locations, shown as "Project links" on the Before you start page. Local paths never reach the site, and links are dropped when hosting is public.

`status`, `version`, `reviewedAt`, `nextReviewAt` and `changelog` are set by `cf publish`. Do not edit course.json by hand: edit the module, extras or blueprint files and run `cf assemble` again.

### contributions/contributions.json (reader contributions)

Written by `cf contributions`; one entry per suggestion. Change it through the command, so the decision is also logged in `state.json`.

```json
{ "items": [ {
  "id": "C1", "status": "accepted", "type": "correction", "lesson": "M1L1",
  "current": "What the reader says the course states now", "text": "The suggestion", "source": "Where the reader says to check it",
  "name": "Asha Rao", "credit": true,
  "decision": { "on": "2026-12-26", "note": "The person's reason" }, "version": ""
} ] }
```

- `status`: `new` → `accepted`, `declined` (needs a reason) or `later`, then `published` (with `version`) once a release uses it.
- `name` is kept only when the reader ticked "Credit me by name"; links, email addresses, long numbers and markup are refused.
- A contribution is never a source. `cf sources` and `cf validate` (`contribution-as-source`) refuse one.
- `cf publish` refuses a release while an accepted contribution is on no change (`contribution-uncredited`), a plan uses one that is unknown (`contribution-unknown`) or not accepted (`contribution-not-accepted`), a plan types names itself (`contribution-name-typed`), or a credited name is not a plain name (`contribution-name`).

### change-plan.json (Review & update)

```json
{
  "fromVersion": "1.0.0",
  "toVersion": "1.1.0",
  "summary": "Rubric guidance updated; new lesson on judge bias",
  "items": [
    { "action": "update", "target": "M4L2", "why": "Vendor docs changed the recommended rubric format", "sources": ["A4.S1"], "contributions": ["C1"] },
    { "action": "add", "target": "M4", "title": "Checking judge bias", "why": "New research since v1.0", "sources": ["A4.S7"] },
    { "action": "merge", "target": "M2L4", "into": "M2L3", "why": "Overlaps with new notes" },
    { "action": "retire", "target": "M3L5", "why": "Feature removed" },
    { "action": "keep", "target": "M3", "why": "Sources unchanged" }
  ],
  "depthChange": null,
  "approved": false
}
```

- `contributions` (optional): ids of the accepted reader contributions the change uses. `cf publish` copies the change to the changelog and adds `contributors` (`[{ "id": "C1", "name": "Asha Rao" }]`, an empty name for readers who did not ask for credit), which "What's new", the home page and the lesson show.
