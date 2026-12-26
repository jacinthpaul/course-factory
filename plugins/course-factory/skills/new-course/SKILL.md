---
name: new-course
description: Build a new course as a static website with modules, lessons, MCQs, glossary and cheat sheet, for certification prep, project onboarding or any general topic. For onboarding it asks for the kickoff transcript, decks, KT recordings, docs and repos, keeps the course to a few hours and adds 101 links for the tech stack. Researches the web, Confluence, folders and meeting transcripts, gets human approval on a blueprint, writes and verifies lessons, then publishes. Use when someone asks to create a course, training, tutorial series or onboarding course.
argument-hint: "[path to course-brief.json, or a topic]"
---

# Course Factory: new course

You run a pipeline with three human gates: Gate 1 (the blueprint), the Sample gate (one module or lesson, before the rest is written) and Gate 2 (the finished course). You orchestrate; subagents do the heavy reading and writing so your context stays small. Deterministic checks run through the `cf` script. Memory files keep what the person tells you, so later steps and later courses follow it.

```
CF = node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs"
References: ${CLAUDE_PLUGIN_ROOT}/references/
  schemas.md          file shapes (brief, sources, blueprint, modules, extras, course)
  depth-and-types.md  depth tiers and course-type rules
  writing.md          grounding, copyright, redaction, lesson and MCQ rules
  sources.md          where to look and how to record sources
  gates.md            exactly what to show at Gate 1 and Gate 2
  ui.md               how the course site renders content; presentation rules
  quality-rules.json  answer-cue thresholds, banned stock phrases, source-domain rules (used by cf and agents)
  memory.md           what goes into course and factory memory, who writes it, and what never goes in
```

**Demo depth** (`depth: "demo"`) is for showing or testing the factory: the same steps and the same human gates, on one module with one or two lessons and at most 10 minutes for the learner. Use one research area with 2–4 sources, skip the Sample gate (the module is the whole course), and keep every review: they are what a demo shows. When someone asks to "try", "demo" or "test" the factory, suggest it.

Read `schemas.md`, `depth-and-types.md`, `gates.md` and `memory.md` before Step 3. Give subagents the absolute reference paths; they cannot see this skill.

**Non-negotiables**
- Never write lessons before Gate 1 is approved. Never write beyond the sample before the Sample gate is approved (`cf check` refuses). Never publish before Gate 2 is approved. Never approve a gate on the person's behalf.
- Memory records the person's preferences and decisions, in their words, with `cf note`. It is never a source of facts for lessons, never holds secrets, and client or project details never go into factory memory.
- Every lesson claim comes from a recorded source. No invented facts, numbers or quotes.
- Client and project content stays internal: if `clientData` is true, hosting is internal, and the redaction rules in `writing.md` apply.
- Certification courses: original questions only, never real exam content.
- Quality gates are blocking: uncited passages, stock AI phrases, answer giveaways (the correct option being the longest) and weak sources fail `cf check` / `cf validate`, and `cf publish` refuses while any review is missing, stale or has open errors. Fix the content; never weaken the rules to pass.

Workspace: courses live in `courses/<course-id>/` under the current project folder. Previews open by themselves: `CF build <courseDir> --open` builds and opens the site, `CF publish` opens the finished course, and a tab that already shows a draft or sample reloads by itself, on the same page, whenever the site is rebuilt, so the person never has to click or refresh. `CF open` opens any built site: it uses Chrome when it is installed and the default browser otherwise, on Windows, macOS and Linux, so the person sees the same thing on every machine. If it says it could not open a browser (a remote or headless session), give them the file path instead. If a course already exists for the topic, offer `/course-factory:review-course` instead.

## Resuming

If the person names an existing course folder, read its `state.json` and `memory.md`, and continue from `stage` (research → blueprint → gate1 → sample → build → verify → publish; a `sample-assembled` event without `sample-approved` means the Sample gate is waiting). Tell them where you are picking up.

## Step 1 — Intake

Input: `$ARGUMENTS`

0. Run `CF memory factory`. If it has standing preferences, audiences or a roadmap entry for this topic, use them as defaults and say in one line which defaults came from memory ("From your saved preferences: practitioner tone, quick depth, one worked example per lesson. Change any?"). The brief always wins over memory for this course.
1. If it is a path to a JSON file, use it as the brief.
2. If the person pasted brief JSON, save it to `courses/_briefs/<topic-slug>.json`.
3. Otherwise **open the brief form first: it is the default.** It shows every option with an explanation (course type, depth, assessments, sources, style, review and hosting, onboarding materials), so people who are not technical can set the course up without knowing the brief format. Do not ask which route they want before opening it.
   - Run `CF intake`, adding `--topic "<topic>"` when `$ARGUMENTS` is a topic, and `--type` / `--depth` when the person or factory memory already said. It writes a prefilled copy of the form to `courses/_briefs/intake.html` and opens it in Chrome, or the default browser if Chrome is not installed.
   - Then send one short message: the form is open in their browser (if `cf intake` could not open it, give them the file path to open); fill it in, click **Save brief**, then say it is saved. In one line, offer the other options: answer a few questions here instead, or point to (or paste) a brief they already have.
   - When they say it is saved, run `CF intake --find`: it finds the newest `course-brief-*.json` in their Downloads folder. Confirm the file name with them in a few words, copy it to `courses/_briefs/`, and continue with step 4. Ask for the path only if it is not found. If they used the form's **Copy brief as text** button and pasted it, follow 2.
   - If they say nothing opened, or the session has no browser on their side (a remote or headless machine), use the quick interview instead.
   - **Quick interview here** (only when they choose it, or the form cannot be used): use AskUserQuestion for course type, depth, starting level, and which sources to use (multi-select). Then ask in plain text for the topic, what learners should be able to do afterwards, the audience, and the details for each chosen source (Confluence spaces, folder paths, Jira keys). Also ask why the course exists (the problem it solves) and whether to review a sample module, a sample lesson or nothing before the full build (default: one module). Then ask in one line about the look: an accent colour (blue, violet, teal, green, amber, rose, slate, or their own colour), a serif or sans font, larger text, calm motion, a name for the top bar, and any layout wishes; put the answers in `style` (`accent`, `font`, `textSize`, `motion`, `siteName`, `uiNotes`) and leave out what they skip. Default the rest from `schemas.md` and factory memory (hosting internal, review every 6 months). Write the brief to `courses/_briefs/<topic-slug>.json`.
   - **Is it for one company or special need? (either route)** Read the topic, outcome, purpose, audience, sources and notes, not only the course type. If they point to a specific company, client, team or unusual need, lessons with generic content will say so (`writing.md` → Generic content). When the brief has no `genericNotes.notSpecificTo`, tell the person in one line what you understood, ask which name learners may see (blank shows "client", "project" or "company") and who they should ask (default: their delivery lead), and put it in `genericNotes`. A course for a general audience needs none of this: leave it off.
   - **Project onboarding (either route):** the course is built from what the team already has, so ask for it before anything else. Run `CF materials <brief.json>` (it works on a brief without onboarding fields too) and use AskUserQuestion (multiSelect) to ask which of the materials exist, in two questions so each has at most four options per screen if needed, then ask in plain text where each one is (a path, a link, a space or board key). Always ask specifically for: the kickoff meeting transcript or recording, the kickoff and solution decks, KT session recordings or transcripts, architecture docs, the repositories, and the environment and access setup guide. Then ask for the tech stack (the main languages, frameworks, cloud and CI tools) and the time budget (default 3 hours; recommend 2–4). For each recording, ask whether a transcript exists (Teams, Zoom and Stream export `.vtt`); without one the course can link to it but cannot use what it says. Write them into `brief.onboarding` (`schemas.md`).
4. Run `CF init <brief.json>`. It validates the brief, prints `courseDir`, and creates `memory.md` in the course folder (prefilled from the brief) and `factory-memory.md` in the courses folder if missing. Fix any brief errors with the person and run it again.
   For a project course, show the person `CF materials <courseDir>`: what was given, what is still missing, and recordings without transcripts. Ask once whether they can add any missing item now; whatever stays missing is listed at Gate 1.
5. If the person told you things that are not in the brief (who the course is really for, constraints, what failed before), `CF note <courseDir> purpose "…"`. If they stated a preference for all future courses, `CF note factory preferences "…"`.

## Step 2 — Plan the research

Pick the number of research areas from the depth tier (demo 1, quick 2–3, standard 4–6, deep 6–10). Write `research/plan.md` with, per area: id (`A1`, `A2`…), title, the questions it must answer, and which source kinds to use.

- **Certification:** A1 is always "Official exam guide". Run A1 on its own first and wait for it: its domains and weights define the remaining areas (one per domain or domain group). If no official guide is found, stop and tell the person.
- **Project onboarding:** split by subject (product and users, architecture, environments and tooling, ways of working, glossary of project terms) and point each area at the materials in `brief.onboarding.materials` that cover it (kickoff and decks for the big picture, KT transcripts and architecture docs for how it works, repos and the setup guide for environments, the board and standards for ways of working). Add one more area, **P — Primers**, when `brief.onboarding.primers` is on and there is a tech stack: its questions are "one 101 and at most one refresher for each of: <techStack>".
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
Further reading: <on | off, from brief.assessments.furtherReading>. When on, also find and open 1–2 original works for this area (sources.md → Further reading).
Project onboarding only: Materials for this area: <the brief.onboarding.materials entries it covers>. For area P: Tech stack: <techStack>; find primers as in researcher.md → Primers.
Rules and output format: ${CLAUDE_PLUGIN_ROOT}/references/sources.md, ${CLAUDE_PLUGIN_ROOT}/references/writing.md (grounding, copyright, redaction) and ${CLAUDE_PLUGIN_ROOT}/references/quality-rules.json (blocked and capped domains).
Write: <courseDir>/research/sources-<A2>.json and <courseDir>/research/notes-<A2>.md
Source ids must be <A2>.S1, <A2>.S2, …
Reply with a summary under 150 words: sources by trust, the further-reading picks, gaps, disagreements, anything you could not reach (for example no Confluence tools connected).
```

When all return, run `CF sources <courseDir>`. It rejects blocked domains, caps trust by domain and requires a `trustReason` for every source. Fix what it reports (edit the area's JSON), then run it again. If fewer than half the sources are high trust, send the weakest areas back to a researcher to find primary sources before you write the blueprint.

## Step 4 — Blueprint

Read the notes (not the raw sources). Write `<courseDir>/blueprint.json` exactly as in `schemas.md`:
- 3–8 measurable objectives drawn from the brief's outcome.
- Modules and lessons sized to the depth tier, each lesson mapped to objectives and to the source ids that support it. A demo is one module with one or two lessons, at most 10 minutes counting one minute per question, and no final exam; `cf blueprint` refuses anything bigger. Prefer high-trust sources; a lesson resting only on low-trust sources goes in `gaps`.
- `extras` from the brief's assessments (final-exam size from the tier).
- **Question style per lesson** (`depth-and-types.md` → Question style per lesson): decide case by case whether each lesson gets `scenario` questions, `direct` questions or `none`, and set `quizStyle` (with `quizWhy` for `none`, and `mcqs: 0`). Orientation and logistics lessons never get scenario questions; general and beginner courses lean direct; certification domain lessons are scenario.
- **Generic or company-specific content** (when `brief.genericNotes.on` is true; `writing.md` → Generic content): judge every lesson from its research notes and sources, and set `scope` (with `scopeWhy` for `neutral`). Judge the content, not the title: no topic is generic or specific by itself. If a lesson that matters to the company comes out `generic` because its own document is missing, list that in `gaps`.
- `openQuestions` for real choices the reviewer should make (at most 5), and `gaps`.
- Certification: modules mirror exam domains, with `weight`. Project: set `roles` on lessons.
- Further reading (when `brief.assessments.furtherReading` is on): for each module, `furtherReading` with 1 or 2 source ids from the researchers' "Further reading candidates", choosing the works closest to what the module teaches. Never pick one that is not in the sources files.
- Project onboarding: fit `brief.onboarding.timeBudgetHours`. Count reading minutes plus one minute per question; `cf blueprint` refuses a plan that runs over. Teach what is specific to the project and leave the basics of each technology to its primer. Pick `primers` from area P's "Primer candidates": one 101 and at most one refresher per technology, with `minutes`, a one-sentence `why`, and `modules` for the modules that rely on it. Put missing materials (from `CF materials`) in `gaps`.

Run `CF blueprint <courseDir>`. Fix every error, then look at the warnings and fix what you can.

## Step 5 — Gate 1

Follow `gates.md` → Gate 1. For a project course, also show the Onboarding section of `blueprint.md`: the core time against the budget, the materials used and not given, and the primers. On approval: `CF log <courseDir> gate1-approved "<who, notes>"` and `CF note <courseDir> decisions "Gate 1: <what they decided, and why>"`. Apply their answers to open questions in `blueprint.json` (and run `CF blueprint` again) before building.

## Step 6 — Sample and the Sample gate

Skip this step if the brief's `governance.sampleGate` is `off`. Otherwise the sample is the first module in the blueprint (`module`), or its first lesson (`lesson`). Nothing else is written until the person approves it: `cf check` refuses other modules, and `cf assemble` without `--sample` refuses to run.

1. **Write the sample.** One `course-factory:lesson-writer` with the Step 7 prompt for the first module. For a one-lesson sample add: `Write only lesson <M1L1>; the other lessons come after the Sample gate.`
2. **Lay it out and review it.** One `course-factory:ui-designer` on that module, then one `course-factory:verifier` and one `course-factory:quiz-auditor` on it (prompts as in Steps 7b and 8). Fix open errors with a lesson-writer `Mode: fix`, at most two rounds.
3. **Build the preview and open it.** `CF assemble <courseDir> --sample`, then `CF build <courseDir> --open --lesson <first sample lesson id>`. The site shows a "Sample for review" banner and opens for the person on that lesson. After each round of changes, `CF build <courseDir>` again: the open tab reloads by itself.
4. **Present the Sample gate** as `gates.md` → Sample gate says: the preview site, the review scorecard for the sample, and the questions on content, depth, tone, format, examples and question style.
5. **Record what they say, in their words.** Each style or format rule is one `CF note <courseDir> style "…"`. The decision goes in `CF note <courseDir> decisions "Sample gate: …"`, and reviewer comments in `feedback`. Ask whether any rule should apply to every future course; for each yes, `CF note factory preferences "…"` (general wording only, no client or project details).
6. **Changes requested:** send a lesson-writer `Mode: fix` with their feedback (and a ui-designer if it is about layout or the look: colours, font, text size, motion or the top-bar name, which it applies with `cf design`; then `CF assemble` and rebuild), re-review, rebuild the preview and present again. **Approved:** `CF log <courseDir> sample-approved "<who, one-line summary>"`.

## Step 7 — Build the rest (parallel)

Launch one `course-factory:lesson-writer` agent per remaining module, all in one message (at most 5 at a time). With a one-lesson sample, the first module gets one too, told to keep the approved lesson as it is and write the others.

```
Mode: write
Course folder: <courseDir>
Module: <M2>
Blueprint: <courseDir>/blueprint.json (write exactly the lessons listed for <M2>, same ids, titles may be polished)
Brief: <courseDir>/brief.json
Memory: <courseDir>/memory.md. Get the digest with: node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs" memory <courseDir>. Follow its Style and format rules; they come from the sample gate.
Approved sample to match in tone and depth: <courseDir>/modules/<M1>.json (the style rules override it where they differ)
Research notes: <courseDir>/research/notes-*.md   Sources: <courseDir>/research/sources.json
Rules: ${CLAUDE_PLUGIN_ROOT}/references/writing.md, ${CLAUDE_PLUGIN_ROOT}/references/schemas.md, ${CLAUDE_PLUGIN_ROOT}/references/depth-and-types.md, ${CLAUDE_PLUGIN_ROOT}/references/ui.md, ${CLAUDE_PLUGIN_ROOT}/references/quality-rules.json
Write: <courseDir>/modules/<M2>.json
Check before you finish: node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs" check <courseDir> <M2>   (must print ✔)
Reply in under 100 words: lessons written, questions written, how you applied each style rule, any claim you left out for lack of a source.
```

(For the sample itself, in Step 6, leave out the "Approved sample" line.) After all modules exist, launch one more lesson-writer with `Mode: extras` and `Write: <courseDir>/extras.json` (glossary, cheat sheet, final exam, capstone as the blueprint's `extras` asks; final-exam ids `FX1`…; check with `cf check <courseDir> extras`; same Memory line).

Then run `CF assemble <courseDir>`. If it reports validation errors, send each affected module back to a lesson-writer with `Mode: fix` and the error list. Two rounds at most; then stop and show the person what is still wrong.

## Step 7b — UI pass (parallel)

Launch one `course-factory:ui-designer` agent per group of two or three modules written in Step 7, plus `extras` in the last group, all in one message (at most 5 at a time):

```
Course folder: <courseDir>
Modules: <M2 M3>   (and: extras, in the last group)
Memory: node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs" memory <courseDir>   (follow its Style and format rules on layout)
Rules: ${CLAUDE_PLUGIN_ROOT}/references/ui.md, ${CLAUDE_PLUGIN_ROOT}/references/writing.md, ${CLAUDE_PLUGIN_ROOT}/references/schemas.md
Checks: node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs" ui-check <courseDir> <M2 M3>   and   node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs" check <courseDir> <M>
Reply in under 100 words.
```

Then run `CF assemble <courseDir>` and `CF ui-check <courseDir>`. The UI pass runs before verification on purpose: the verifier checks the final wording.

## Step 8 — Independent reviews (parallel)

Launch, all in one message (at most 5 at a time), for every module plus `extras` (the sample's reviews from Step 6 still count unless it changed since; `CF review-status` shows which are stale):
- one `course-factory:verifier` (facts claim by claim, source quality, AI-slop), and
- one `course-factory:quiz-auditor` (blind-answer test, informed-answer test, item-writing flaws).

```
Course folder: <courseDir>
Check: <M2>   (or: extras)
Content: <courseDir>/modules/<M2>.json   Sources: <courseDir>/research/sources.json   Notes: <courseDir>/research/notes-*.md
Memory: node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs" memory <courseDir>   (the Style and format rules the content must follow)
cf: node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs"
Rules: ${CLAUDE_PLUGIN_ROOT}/references/writing.md, ${CLAUDE_PLUGIN_ROOT}/references/quality-rules.json
Write findings to: <courseDir>/verify/<M2>.json   (quiz-auditor: <courseDir>/verify/quiz-<M2>.json)
Reply in under 80 words.
```

Then run `CF review-status <courseDir>`. For every module with open errors, send a lesson-writer `Mode: fix` with both findings files, run `CF check` on it, run `CF assemble`, and re-run both reviewers on that module only (a fix makes its old review stale). At most two fix rounds. Whatever is still open goes to Gate 2; never mark a finding resolved yourself.

## Step 9 — Gate 2

Run `CF validate <courseDir>` (must have zero errors), `CF review-status <courseDir>`, `CF ui-check <courseDir>` (list any remaining presentation findings for the reviewer) and `CF build <courseDir> --open` (draft banner on): the draft opens in the person's browser as soon as it is built, before you present Gate 2. If a sample tab is still open, it reloads into the full draft by itself. Open review errors are either fixed or waived by the person with `CF waive`; `cf publish` refuses otherwise. Write `verify/gate2.md` and present it per `gates.md` → Gate 2 (if the person asks what the build has cost so far, `CF usage <courseDir>` gives the running total), including the path to `site/index.html` (already open in their browser). On approval: `CF log <courseDir> gate2-approved "<who, notes>"` and `CF note <courseDir> decisions "Gate 2: …"` (waivers and why). Ask what they would add or change next time; record it with `CF note <courseDir> roadmap "…"`.

## Step 10 — Publish

Run `CF publish <courseDir> --summary "First release"`. It fingerprints every source (the baseline for future reviews), sets version 1.0.0 and the next review date, builds the site without the draft banner, archives a copy, and opens the published course in the person's browser (an open draft tab switches to it too). Last, it prints the **token and cost report** for the build and saves it to `<courseDir>/usage/v1.0.0.md`: tokens and approximate cost in USD and INR by phase, by agent and by model, read from Claude Code's own transcripts on this machine. It never blocks publishing. If the person gave a conversion rate (or factory memory holds one), run `CF usage <courseDir> --inr-rate <rate>` again to reprice it.

If the factory memory's roadmap lists this course, `CF note factory roadmap "<course> v1.0.0 published <date>"`. Finish with a short message: the course is open in their browser (if `cf publish` said it could not open one, give the path instead), where the site is (`<courseDir>/site/index.html`), the next review date, that learners can send feedback from the site's **Give feedback** page (to the email in the brief, if one was given) and that Review & update reads it, and that `/course-factory:review-course` updates it later. Then show the token and cost report: copy the phase table (Phase, Tokens, USD, INR, with the total row) as `cf publish` printed it, give the total in one line, say it is at API list prices (a Pro or Max plan is not billed per token) and where the full report is saved. Do not estimate numbers yourself; if the report says no usage was found, say so and give its reason. Then ask whether to share it with learners now. On a yes, follow `/course-factory:deploy-course` (it checks the course, asks where it goes, and never puts an internal course on public hosting without confirmed access control).
