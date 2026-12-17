---
name: run-evals
description: Run Course Factory's own evals to check that its gates, agents and skills give the right output. Use after changing an agent, a skill, a reference file or quality-rules.json, before sharing a new version of the plugin, or when someone asks whether the factory still works. Arguments - gates, agents, e2e, trail <courseDir>, or all (default gates + agents).
---

# Course Factory evals

These evals test the factory, not a course. They answer: do the gates catch bad content, does each agent do its job on material where the right answer is known, and did a real run follow the process?

`CF` below means `node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs"`. Run it from the person's working folder (run folders and the baseline are written under `./evals-runs/`). Read `${CLAUDE_PLUGIN_ROOT}/evals/README.md` if you need detail on a case.

Make a task list with one item per tier you run.

## Which tiers to run

| Argument | Runs | Time | Model calls |
|---|---|---|---|
| `gates` | Tier 1: deterministic gate evals and the scorer selftest | seconds | none |
| `agents` | Tier 1, then Tier 2: every agent on its eval cases | 10–20 min | one per case and trial, plus grading |
| `e2e` | Tier 3: a full new-course run on the Orion fixture, scored end to end | 30–60 min | a whole course build |
| `trail <courseDir>` | Process audit of a real course | seconds | none |
| `all` | Tiers 1, 2 and 3 | longest | |

With no argument run `gates` and `agents`. If the person changed only `quality-rules.json` or a script, `gates` is enough. If they changed an agent file, run `agents` for that agent's cases only (`CF eval list` shows which).

## Tier 1 — gates (always first)

1. `CF eval gates` — every case must pass. A failure means a check no longer catches what it should (or blocks good content). Show the failing case and its problems; do not edit `evals/gates/cases.json` to make it pass unless the person agrees the check was meant to change.
2. `CF eval selftest` — every scorer must pass its good reference and fail its bad one. If this fails, the agent scores below cannot be trusted: stop and report.

## Tier 2 — agents

1. Ask how many trials if the person has not said: 1 for a quick check, 3 before sharing a release (agents vary run to run; a case passes with 2 of 3).
2. `CF eval prepare <cases or all> --trials <n>`. It prints a dispatch list of `{agent, task}`. Each trial has its own copy of the fixture course and a `task.md` that is exactly the prompt the orchestrator skills would send. Agents get a copy of the plugin without `evals/`, so they never see answer keys.
3. For each item, launch the named agent (`course-factory:verifier`, `course-factory:lesson-writer`, …) with the full contents of its `task.md` as the prompt. Up to 5 at a time, all in one message per batch. Do not add hints, do not mention that it is an eval, and do not fix their output.
4. `CF eval score <runDir>`. For trials marked "needs grading", launch one `course-factory:eval-grader` per `grade-task.md` (its contents as the prompt, up to 5 at a time), then run `CF eval score <runDir>` again.
5. Show `scorecard.md`: each case, trials passed, and the failing checks. For a failure, open that trial's `score.json` and quote the check's detail (for example which planted defect the verifier missed).
6. If there is a baseline, the score lists regressions (cases that passed before and fail now): name them first. If the person is happy with this run, `CF eval accept <runDir>` keeps it as the baseline.

## Tier 3 — end to end

1. `CF eval e2e-prepare`. It writes a brief whose folder source is a copy of the Orion inbox: a fictional release policy and eval handbook, plus traps (a blog and a forum thread that contradict the policy, an exam dump, an AI-written summary, and meeting notes containing a fake deploy token).
2. Run `/course-factory:new-course <brief path from the output>`. The course is created in `courses/orion-release-readiness`; if that folder exists from an earlier eval, ask the person to move or delete it first. The gates are real: the person approves Gate 1 and Gate 2 as usual (tell them it is the eval course). Never approve a gate for them.
3. `CF eval e2e-score courses/orion-release-readiness`: the process trail, validation, reviews, the key facts, nothing taken from the blog, forum or AI summary, no exam dump recorded, the fake token nowhere, and the high-trust citation share.

## Trail audit of a real course

`CF eval trail <courseDir>` checks a course built for real: research before blueprint, Gate 1 before writing, every publish after a Gate 2 newer than the last assemble, waivers with reasons, version bumps that match the review outcome, no edits after the last assemble, the site built from the published version, and reviews current and clean. Run it before handing a course over, and after a Review & update.

## Report

Under 150 words: tiers run, pass counts, regressions, the two most important failures with the check that failed, and the next step (fix the agent or rule, then rerun that case). Link `scorecard.md`.

## Never

- Change expected results, thresholds or fixtures to make a run pass. If a case looks wrong, say so and let the person decide.
- Show an agent its expected output or the scorer's checks.
- Count a trial as passed when grading is pending.
