# How to Write Effective Evals

_A quick primer on testing LLM features before you ship them_

| Type | Depth | Audience | Modules | Lessons | Lesson MCQs | Final exam | Learner time |
|---|---|---|---|---|---|---|---|
| general | Quick primer | Engineers (intermediate) | 2 | 4 | 11 | 6 | 26 min |

## Learning objectives

- **O1** Explain what a task-specific eval is and which cases a test set should include
- **O2** Choose a grading method (code, LLM or human) that fits the output you are testing
- **O3** Recognise common LLM-judge biases and apply basic mitigations
- **O4** Use eval results as a release gate for prompt and model changes

## Outline

### M1 · What to test, and how to grade it

Build a test set that looks like real traffic, then grade it automatically wherever you can.

| Lesson | Min | Objectives | Sources | MCQs |
|---|---|---|---|---|
| M1L1 What an eval is, and what goes in the test set | 6 | O1 | 1 high · 0 med · 0 low | 3 |
| M1L2 Choosing a grading method | 7 | O2 | 1 high · 0 med · 0 low | 3 |

### M2 · Making evals trustworthy

Use LLM judges with their biases in mind, and turn results into a clear ship-or-fix decision.

| Lesson | Min | Objectives | Sources | MCQs |
|---|---|---|---|---|
| M2L1 Using an LLM as a judge, carefully | 7 | O3 | 2 high · 0 med · 0 low | 3 |
| M2L2 Evals as a release gate | 6 | O4 | 1 high · 1 med · 0 low | 2 |

## Extras

- Glossary: yes
- Cheat sheet: yes
- Flashcards: yes
- Final exam: 6 questions, pass mark 70%

## Sources

3 sources: 2 high · 1 med · 0 low. Full list: research/sources.json

## Gaps

- Release-gate practice rests on one medium-trust internal source

## Questions for the reviewer

- **Q1** Stay tool-agnostic, or teach one eval framework? (Tool-agnostic / Pick one) — Sources do not favour a single framework

Reviewer named in the brief: not set
