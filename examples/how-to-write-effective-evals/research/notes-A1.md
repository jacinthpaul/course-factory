# Area 1: What to test and how to grade it

## Key points
- Evals should be task-specific and mirror the real distribution of inputs, including edge cases: irrelevant or nonexistent input, overly long input, poor or harmful user input, and ambiguous cases where even humans would disagree [A1.S1].
- Prefer questions that can be graded automatically: multiple choice, string match, code-graded or LLM-graded [A1.S1].
- More questions with slightly lower signal, graded automatically, beat fewer high-quality hand-graded questions [A1.S1].
- Code-based grading examples: exact match on a normalised string, cosine similarity of sentence embeddings, ROUGE-L for summaries [A1.S1].
- LLM-based grading examples: a 1–5 Likert rating (e.g. tone), binary classification (e.g. does the reply contain PHI), an ordinal scale (e.g. context use) [A1.S1].
- Human grading: expert rubrics (e.g. linguists rating translations); slowest and hardest to scale [A1.S1].
- The docs' code samples advise grading with a different model from the one that produced the output [A1.S1].
- Team practice: a golden set of 50 cases from real support tickets, refreshed quarterly; evals run in CI on every prompt or model change before merge; the ship gate is no drop of more than 1 point in pass rate against the last release; a person triages failures before the prompt is changed again [A1.S2].

## Gaps
- Team notes are a sample, medium trust.

## Candidate terms for the glossary
- Golden set, exact match, ROUGE-L, Likert scale, ship gate

## Further reading candidates
- A1.S3: Ribeiro et al. 2020, CheckList: introduced testing a model capability by capability with simple, invariance and directional tests; shows how to build a test matrix.
