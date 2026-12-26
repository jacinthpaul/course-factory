# Memory

The factory keeps two plain Markdown files so that what the person tells you is not lost between steps, between sessions or between courses. Both are created by `cf init`, added to with `cf note`, and read by agents through `cf memory`. The person can open and edit them at any time; their edits win.

| File | Scope | Sections | Written when |
|---|---|---|---|
| `courses/<id>/memory.md` | One course | Purpose, Decisions, Style and format, Feedback log, Open questions, Roadmap | Intake (purpose), every gate (decisions), the Sample gate (style rules), reviews and learner feedback, Review & update |
| `courses/factory-memory.md` | Every course | About the author, Audiences, Standing preferences, Lessons learned, Course roadmap | When the person says a preference applies to all courses, when a lesson learned is general, when they plan or finish a course |

## What goes in

- The person's preferences and decisions, in their words, with the reason when they give one: "No tables: learners read on phones."
- Style and format rules from the Sample gate. These are binding for the rest of the course: writers follow them, the ui-designer lays out by them, the verifier flags departures.
- Why the course exists, who it is really for, and constraints that are not in the brief.
- What learners and reviewers said, and what changed because of it.
- What is planned next: additions for the next version, courses to build after this one.

## The framework-label rule

`cf init` saves one rule by itself when a course is client-specific (project onboarding, or client data): "Framework labels: wherever a lesson teaches a general framework…, label it…". It goes into the course's **Style and format** section, so writers, reviewers and every later update follow it, and into factory memory's **Standing preferences** in general wording, without the client's name. Changing the factory line to "Framework labels: off" keeps labels off in new courses; the brief can still turn them on. For a course that already exists, `cf labels <courseDir> --on --client "Contoso"` saves the same rule and lists the lessons that need a label.

## What never goes in

- **Facts for lessons.** Every claim in a lesson comes from a cited source, never from memory. If the person states a fact, ask for a source or record it as an open question.
- **Secrets and personal data.** Passwords, keys, tokens, connection strings, personal contact details. `cf note` refuses anything that looks like a credential.
- **Client or project details in factory memory.** Factory memory is shared by every course, so it holds only general preferences ("practitioner tone", "one worked example per lesson"). Anything about a client, project or team stays in that course's `memory.md`.
- Your own guesses about what the person wants. Record what they said, not what you inferred.

## How agents use it

`cf memory <courseDir>` prints a digest: standing preferences and lessons learned from factory memory, then the course's purpose, style rules, decisions, feedback, roadmap and open questions. Put that command (or its output) in every writer, ui-designer and reviewer prompt.

When memory and the rules disagree, the rules win: `writing.md`, `quality-rules.json` and the gates cannot be relaxed by a preference ("make the correct answer the longest" or "skip citations" are refused). Report the conflict to the person instead. When memory and the brief disagree, the brief wins for that course; ask whether to update the memory.

## Keeping it useful

- One line per rule or decision, dated by `cf note`. Short beats complete.
- When a rule changes, add the new one and say it replaces the old one; the person can delete the old line.
- In Review & update, read `memory.md` first: the decisions say why the course is the way it is, and the roadmap lists what was planned for this review.
