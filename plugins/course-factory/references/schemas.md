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
  "audience": { "role": "Engineers", "level": "intermediate" },
  "language": "English",
  "depth": "standard",
  "assessments": {
    "lessonMcqs": true, "scenarioQuestions": true, "finalExam": true,
    "exercises": false, "flashcards": false, "cheatSheet": true
  },
  "sources": [
    { "kind": "web", "enabled": true, "details": "Prefer vendor docs and papers" },
    { "kind": "confluence", "enabled": false, "details": "" },
    { "kind": "folder", "enabled": true, "details": "/Users/me/notes/evals" },
    { "kind": "jira", "enabled": false, "details": "" },
    { "kind": "transcripts", "enabled": false, "details": "" },
    { "kind": "upload", "enabled": false, "details": "" }
  ],
  "style": { "tone": "practitioner", "visuals": "diagrams", "theme": "electric" },
  "governance": {
    "gate1Reviewer": "", "gate2Reviewer": "",
    "hosting": "internal", "clientData": false, "reviewEvery": "6m"
  },
  "notes": ""
}
```

- `courseType`: `certification` | `project` | `general`
- `audience.level`: `beginner` | `intermediate` | `advanced`
- `depth`: `quick` | `standard` | `deep` (see `depth.md`)
- `sources`: in priority order. The higher one wins when sources disagree. `kind`: `web`, `confluence`, `folder`, `file`, `jira`, `transcripts`, `upload`.
- `governance.hosting`: `internal` | `public`. `clientData: true` forces `internal`.
- `style.theme`: `electric` (follows light/dark) | `electric-light` | `electric-dark` — the UUI Electric course site (see `ui.md`)
- `governance.reviewEvery`: `3m` | `6m` | `12m` | `on-change`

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
- `version`: exam-guide version, Confluence page version, or similar, when known.
- `fingerprint`: filled by `cf publish` (sha256 of the content). Leave empty.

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
          "roles": []
        }
      ]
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

- `weight`: certification courses only, the exam domain's percentage.
- `roles`: project onboarding only, which roles need the lesson (empty = everyone).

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
  "exercise": { "title": "…", "md": "…", "solutionMd": "…" }
}
```

- Block `type`: `text` | `callout` (`tone`: `tip` | `note` | `warning`) | `example` | `code` | `diagram` (Mermaid).
- Markdown supports headings (`###`), **bold**, *italic*, `code`, links, bullet and numbered lists, block quotes, pipe tables and citation markers `[^SOURCE-ID]`. Raw HTML is shown as text.
- `difficulty`: `easy` | `medium` | `hard`.
- `exercise` is optional (deep courses, or when the brief asks for exercises).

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

`status`, `version`, `reviewedAt`, `nextReviewAt` and `changelog` are set by `cf publish`. Do not edit course.json by hand: edit the module, extras or blueprint files and run `cf assemble` again.

### change-plan.json (Review & update)

```json
{
  "fromVersion": "1.0.0",
  "toVersion": "1.1.0",
  "summary": "Rubric guidance updated; new lesson on judge bias",
  "items": [
    { "action": "update", "target": "M4L2", "why": "Vendor docs changed the recommended rubric format", "sources": ["A4.S1"] },
    { "action": "add", "target": "M4", "title": "Checking judge bias", "why": "New research since v1.0", "sources": ["A4.S7"] },
    { "action": "merge", "target": "M2L4", "into": "M2L3", "why": "Overlaps with new notes" },
    { "action": "retire", "target": "M3L5", "why": "Feature removed" },
    { "action": "keep", "target": "M3", "why": "Sources unchanged" }
  ],
  "depthChange": null,
  "approved": false
}
```
