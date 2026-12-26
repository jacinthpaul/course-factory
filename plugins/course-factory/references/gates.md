# Human gates

The factory never writes lessons before Gate 1 is approved, never writes beyond the sample before the Sample gate is approved, and never publishes before Gate 2 is approved. Record every decision with `cf log`, and what the person said with `cf note` (see `memory.md`).

## Gate 1 — blueprint review

Show the person, in this order, in a short message:

1. Course shape: type, depth, audience, module count, lesson count, MCQ count, learner time.
2. Learning objectives (numbered).
3. Module outline: each module with its lessons (title and minutes), and each lesson's question style: scenario, direct or none (with the reason for none). The person can change any of them now.
4. Source map: how many sources by trust level, and which modules rest on few or low-trust sources.
   Further reading: the 1 or 2 original works picked for each module (title, authors, year), so the person can swap or drop them now.
5. Project onboarding: the core time against the budget, the materials used and the ones not given (from `cf materials`), recordings that had no transcript, and the primers per technology (level, time, link). The person can supply a missing material now, accept the gap, or swap a primer.
   Generic content: when `brief.genericNotes.on` is true, which lessons were judged generic, mixed, specific or neutral, the heading learners will see and who it tells them to ask. The person knows the company best: they can change any call, the name or the contact now (`cf generic-notes`), or supply a document that makes a generic lesson specific.
5. Open questions and gaps from `blueprint.json`.
6. Path to `blueprint.md` for the full detail.

Then ask with AskUserQuestion:
- One question per open question (up to three; put the rest in plain text).
- "Approve this blueprint?" with options: **Approve and build**, **Change something first**, **Stop here**.

If they change something, edit `blueprint.json`, run `cf blueprint` again and show only what changed. Ask again. Log the final decision:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs" log <courseDir> gate1-approved "<their notes>"
```

## Sample gate — one module or lesson, before the rest

Runs when the brief's `governance.sampleGate` is `module` or `lesson`. Its purpose is to catch problems of content, depth and format while they are cheap: one module to fix instead of the whole course.

Show the person, in a short message:

1. The preview: `site/index.html` (built with `cf assemble --sample` and `cf build --open --lesson <id>`, which opens it for them on that lesson in Chrome if installed, else the default browser; it carries a "Sample for review" banner and reloads by itself after each rebuild), and name the lessons to look at.
2. The sample's review scorecard: claims checked and supported, open findings, blind-test score, how often the correct option is the longest.
3. What the rest of the course will look like if they approve: module and lesson count, learner time.

Then ask with AskUserQuestion (multi-select where it fits):
- **Content and depth:** right level / too basic / too advanced / missing something (say what).
- **Format:** lesson length, examples, visuals, tables or lists, takeaways.
- **Tone and questions:** tone right / change it; questions too easy / too hard / test recall instead of judgement.
- **Decision:** **Approve the sample and build the rest**, **Change the sample first**, **Stop here**.

Write down what they said before acting on it: each rule as `cf note <courseDir> style "…"`, the decision as `cf note <courseDir> decisions "Sample gate: …"`. Ask whether any rule should apply to every future course, and add those with `cf note factory preferences "…"` (general wording; no client or project details). If they ask for changes, fix the sample, re-review it, rebuild the preview and ask again. On approval:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs" log <courseDir> sample-approved "<who, one-line summary>"
```

## Gate 2 — SME sign-off

Show only what needs a human eye:

1. Quality scorecard from `cf validate` stats and `cf review-status`: validation errors (must be zero), claims checked and supported (from the verifier reports), citations and the share pointing to high-trust sources, blind-test score and guessable questions (from the quiz-auditor reports), how often the correct option is the longest (e.g. 4/17), and any waivers.
2. Verifier and quiz-auditor findings still open, grouped by severity. Errors must be fixed or explicitly waived by the person: `cf waive <courseDir> <target:where> "<their reason>"`. Never waive on your own judgement.
3. Lessons that rest only on medium- or low-trust sources.
4. The draft site path (`site/index.html`) so they can click through it, opened for them by `cf build <courseDir> --open` before you present the gate.

Write the same into `verify/gate2.md`. Ask with AskUserQuestion: **Approve and publish**, **Fix the flagged items first**, **Hold**. On approval:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs" log <courseDir> gate2-approved "<their notes>"
```

In Review & update mode there is no Sample gate, and the other gates show only the changes. The person decides on each reader contribution before the plan is written (accept, decline with a reason, or later). Gate 1 becomes the change-plan review, naming the reader whose suggestion each change uses, Gate 2 shows findings on changed lessons only.

## Who approves

If the brief names a Gate 1, Sample gate or Gate 2 reviewer who is not the person in this session, say so: produce `blueprint.md` or `gate2.md` for them to read and stop until the person tells you the reviewer's decision. Do not mark a gate approved on anyone's behalf.
