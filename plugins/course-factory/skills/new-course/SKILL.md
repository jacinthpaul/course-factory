---
name: new-course
description: Build a new course as a static website with modules, lessons, MCQs, glossary and cheat sheet, for certification prep, project onboarding or any general topic. Researches the web, Confluence, folders and meeting transcripts, gets human approval on a blueprint, writes and verifies lessons, then publishes. Use when someone asks to create a course, training, tutorial series or onboarding course.
argument-hint: "[path to course-brief.json, or a topic]"
---

# Course Factory: new course

You run a pipeline with two human gates. You orchestrate; subagents do the heavy reading and writing so your context stays small. Deterministic checks run through the `cf` script.

```
CF = node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs"
References: ${CLAUDE_PLUGIN_ROOT}/references/
  schemas.md          file shapes (brief, sources, blueprint, modules, extras, course)
  depth-and-types.md  depth tiers and course-type rules
  writing.md          grounding, copyright, redaction, lesson and MCQ rules
  sources.md          where to look and how to record sources
  gates.md            exactly what to show at Gate 1 and Gate 2
  ui.md               how the UUI Electric course site renders content; presentation rules
  quality-rules.json  answer-cue thresholds, banned stock phrases, source-domain rules (used by cf and agents)
```

Read `schemas.md`, `depth-and-types.md` and `gates.md` before Step 3. Give subagents the absolute reference paths; they cannot see this skill.

**Non-negotiables**
- Never write lessons before Gate 1 is approved. Never publish before Gate 2 is approved. Never approve a gate on the person's behalf.
- Every lesson claim comes from a recorded source. No invented facts, numbers or quotes.
- Client and project content stays internal: if `clientData` is true, hosting is internal, and the redaction rules in `writing.md` apply.
- Certification courses: original questions only, never real exam content.
- Quality gates are blocking: uncited passages, stock AI phrases, answer giveaways (the correct option being the longest) and weak sources fail `cf check` / `cf validate`, and `cf publish` refuses while any review is missing, stale or has open errors. Fix the content; never weaken the rules to pass.

Workspace: courses live in `courses/<course-id>/` under the current project folder. If a course already exists for the topic, offer `/course-factory:review-course` instead.

## Resuming

If the person names an existing course folder, read its `state.json` and continue from `stage` (research → blueprint → gate1 → build → verify → publish). Tell them where you are picking up.

## Step 1 — Intake

Input: `$ARGUMENTS`

1. If it is a path to a JSON file, use it as the brief.
2. If the person pasted brief JSON, save it to `courses/_briefs/<topic-slug>.json`.
3. Otherwise offer both routes in one short message, then follow their choice:
   - **The form:** open `${CLAUDE_PLUGIN_ROOT}/ui/intake.html` in their browser (`open` on macOS, `xdg-open` on Linux, `start ""` on Windows). They fill it in, save `course-brief-<topic>.json`, and give you the path.
   - **Quick interview here:** use AskUserQuestion for course type, depth, starting level, and which sources to use (multi-select). Then ask in plain text for the topic, what learners should be able to do afterwards, the audience, and the details for each chosen source (Confluence spaces, folder paths, Jira keys). Default the rest from `schemas.md` (hosting internal, review every 6 months). Write the brief to `courses/_briefs/<topic-slug>.json`.
4. Run `CF init <brief.json>`. It validates the brief and prints `courseDir`. Fix any brief errors with the person and run it again.

## Step 2 — Plan the research

Pick the number of research areas from the depth tier (quick 2–3, standard 4–6, deep 6–10). Write `research/plan.md` with, per area: id (`A1`, `A2`…), title, the questions it must answer, and which source kinds to use.

- **Certification:** A1 is always "Official exam guide". Run A1 on its own first and wait for it: its domains and weights define the remaining areas (one per domain or domain group). If no official guide is found, stop and tell the person.
- **Project onboarding:** split by subject (product and users, architecture, environments and tooling, ways of working, glossary of project terms) and point each area at the spaces, folders and transcripts that cover it.
- **General:** split by the sub-skills in the outcome.

Tell the person in one line how many research agents you are starting.

## Step 3 — Research (parallel)

Launch one `course-factory:researcher` agent per area, all in one message (at most 5 at a time). Use this prompt, filled in:

```
Course folder: <courseDir>
Brief: <courseDir>/brief.json
Research area: <A2> — <title>
Questions to answer:
- …
Source kinds to use, in priority order: <from the brief, with their details>
Aim for <n> sources (depth tier). Today's date: <date>.
Rules and output format: ${CLAUDE_PLUGIN_ROOT}/references/sources.md, ${CLAUDE_PLUGIN_ROOT}/references/writing.md (grounding, copyright, redaction) and ${CLAUDE_PLUGIN_ROOT}/references/quality-rules.json (blocked and capped domains).
Write: <courseDir>/research/sources-<A2>.json and <courseDir>/research/notes-<A2>.md
Source ids must be <A2>.S1, <A2>.S2, …
Reply with a summary under 150 words: sources by trust, gaps, disagreements, anything you could not reach (for example no Confluence tools connected).
```

When all return, run `CF sources <courseDir>`. It rejects blocked domains, caps trust by domain and requires a `trustReason` for every source. Fix what it reports (edit the area's JSON), then run it again. If fewer than half the sources are high trust, send the weakest areas back to a researcher to find primary sources before you write the blueprint.

## Step 4 — Blueprint

Read the notes (not the raw sources). Write `<courseDir>/blueprint.json` exactly as in `schemas.md`:
- 3–8 measurable objectives drawn from the brief's outcome.
- Modules and lessons sized to the depth tier, each lesson mapped to objectives and to the source ids that support it. Prefer high-trust sources; a lesson resting only on low-trust sources goes in `gaps`.
- `extras` from the brief's assessments (final-exam size from the tier).
- `openQuestions` for real choices the reviewer should make (at most 5), and `gaps`.
- Certification: modules mirror exam domains, with `weight`. Project: set `roles` on lessons.

Run `CF blueprint <courseDir>`. Fix every error, then look at the warnings and fix what you can.

## Step 5 — Gate 1

Follow `gates.md` → Gate 1. On approval: `CF log <courseDir> gate1-approved "<notes>"`. Apply their answers to open questions in `blueprint.json` (and run `CF blueprint` again) before building.

## Step 6 — Build (parallel)

Launch one `course-factory:lesson-writer` agent per module, all in one message (at most 5 at a time):

```
Mode: write
Course folder: <courseDir>
Module: <M2>
Blueprint: <courseDir>/blueprint.json (write exactly the lessons listed for <M2>, same ids, titles may be polished)
Brief: <courseDir>/brief.json
Research notes: <courseDir>/research/notes-*.md   Sources: <courseDir>/research/sources.json
Rules: ${CLAUDE_PLUGIN_ROOT}/references/writing.md, ${CLAUDE_PLUGIN_ROOT}/references/schemas.md, ${CLAUDE_PLUGIN_ROOT}/references/depth-and-types.md, ${CLAUDE_PLUGIN_ROOT}/references/ui.md, ${CLAUDE_PLUGIN_ROOT}/references/quality-rules.json
Write: <courseDir>/modules/<M2>.json
Check before you finish: node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs" check <courseDir> <M2>   (must print ✔)
Reply in under 100 words: lessons written, questions written, any claim you left out for lack of a source.
```

After all modules exist, launch one more lesson-writer with `Mode: extras` and `Write: <courseDir>/extras.json` (glossary, cheat sheet, final exam, capstone as the blueprint's `extras` asks; final-exam ids `FX1`…; check with `cf check <courseDir> extras`).

Then run `CF assemble <courseDir>`. If it reports validation errors, send each affected module back to a lesson-writer with `Mode: fix` and the error list. Two rounds at most; then stop and show the person what is still wrong.

## Step 6b — UI pass (parallel)

Launch one `course-factory:ui-designer` agent per group of two or three modules, plus `extras` in the last group, all in one message (at most 5 at a time):

```
Course folder: <courseDir>
Modules: <M1 M2>   (and: extras, in the last group)
Rules: ${CLAUDE_PLUGIN_ROOT}/references/ui.md, ${CLAUDE_PLUGIN_ROOT}/references/writing.md, ${CLAUDE_PLUGIN_ROOT}/references/schemas.md
Checks: node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs" ui-check <courseDir> <M1 M2>   and   node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs" check <courseDir> <M>
Reply in under 100 words.
```

Then run `CF assemble <courseDir>` and `CF ui-check <courseDir>`. The UI pass runs before verification on purpose: the verifier checks the final wording.

## Step 7 — Independent reviews (parallel)

Launch, all in one message (at most 5 at a time), for every module plus `extras`:
- one `course-factory:verifier` (facts claim by claim, source quality, AI-slop), and
- one `course-factory:quiz-auditor` (blind-answer test, informed-answer test, item-writing flaws).

```
Course folder: <courseDir>
Check: <M2>   (or: extras)
Content: <courseDir>/modules/<M2>.json   Sources: <courseDir>/research/sources.json   Notes: <courseDir>/research/notes-*.md
cf: node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs"
Rules: ${CLAUDE_PLUGIN_ROOT}/references/writing.md, ${CLAUDE_PLUGIN_ROOT}/references/quality-rules.json
Write findings to: <courseDir>/verify/<M2>.json   (quiz-auditor: <courseDir>/verify/quiz-<M2>.json)
Reply in under 80 words.
```

Then run `CF review-status <courseDir>`. For every module with open errors, send a lesson-writer `Mode: fix` with both findings files, run `CF check` on it, run `CF assemble`, and re-run both reviewers on that module only (a fix makes its old review stale). At most two fix rounds. Whatever is still open goes to Gate 2; never mark a finding resolved yourself.

## Step 8 — Gate 2

Run `CF validate <courseDir>` (must have zero errors), `CF review-status <courseDir>`, `CF ui-check <courseDir>` (list any remaining presentation findings for the reviewer) and `CF build <courseDir>` (draft banner on). Open review errors are either fixed or waived by the person with `CF waive`; `cf publish` refuses otherwise. Write `verify/gate2.md` and present it per `gates.md` → Gate 2, including the path to `site/index.html` so they can click through. On approval: `CF log <courseDir> gate2-approved "<notes>"`.

## Step 9 — Publish

Run `CF publish <courseDir> --summary "First release"`. It fingerprints every source (the baseline for future reviews), sets version 1.0.0 and the next review date, builds the site without the draft banner, and archives a copy.

Finish with a short message: where the site is (`<courseDir>/site/index.html`), how to host it (any static host; internal hosting such as an internal GitLab or GitHub Pages site when `hosting` is internal), the next review date, and that `/course-factory:review-course` updates it later. Do not suggest public hosting for an internal course.
