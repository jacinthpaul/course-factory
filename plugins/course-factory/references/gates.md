# Human gates

The factory never writes lessons before Gate 1 is approved and never publishes before Gate 2 is approved. Record every decision with `cf log`.

## Gate 1 — blueprint review

Show the person, in this order, in a short message:

1. Course shape: type, depth, audience, module count, lesson count, MCQ count, learner time.
2. Learning objectives (numbered).
3. Module outline: each module with its lessons (title and minutes).
4. Source map: how many sources by trust level, and which modules rest on few or low-trust sources.
5. Open questions and gaps from `blueprint.json`.
6. Path to `blueprint.md` for the full detail.

Then ask with AskUserQuestion:
- One question per open question (up to three; put the rest in plain text).
- "Approve this blueprint?" with options: **Approve and build**, **Change something first**, **Stop here**.

If they change something, edit `blueprint.json`, run `cf blueprint` again and show only what changed. Ask again. Log the final decision:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs" log <courseDir> gate1-approved "<their notes>"
```

## Gate 2 — SME sign-off

Show only what needs a human eye:

1. Quality scorecard from `cf validate` stats and `cf review-status`: validation errors (must be zero), claims checked and supported (from the verifier reports), citations and the share pointing to high-trust sources, blind-test score and guessable questions (from the quiz-auditor reports), how often the correct option is the longest (e.g. 4/17), and any waivers.
2. Verifier and quiz-auditor findings still open, grouped by severity. Errors must be fixed or explicitly waived by the person: `cf waive <courseDir> <target:where> "<their reason>"`. Never waive on your own judgement.
3. Lessons that rest only on medium- or low-trust sources.
4. The draft site path (`site/index.html`) so they can click through it.

Write the same into `verify/gate2.md`. Ask with AskUserQuestion: **Approve and publish**, **Fix the flagged items first**, **Hold**. On approval:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs" log <courseDir> gate2-approved "<their notes>"
```

In Review & update mode, both gates show only the changes: Gate 1 becomes the change-plan review, Gate 2 shows findings on changed lessons only.

## Who approves

If the brief names a Gate 1 or Gate 2 reviewer who is not the person in this session, say so: produce `blueprint.md` or `gate2.md` for them to read and stop until the person tells you the reviewer's decision. Do not mark a gate approved on anyone's behalf.
