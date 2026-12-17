# Area A1: Release rules and eval gates

## Key points
- A production release needs two approving reviewers; at least one is on the current on-call rotation; the author cannot approve their own release [A1.S1].
- Release windows: Monday to Thursday at any time; Friday before 14:00 local time; no releases on public holidays. An emergency fix may ship outside the windows with the on-call lead's written approval [A1.S1].
- The rollback must be tested in staging within the 7 days before the release; an untested rollback blocks the release [A1.S1].
- Eval gate for any change to a prompt, a model or a retrieval index: the regression suite passes at 95% or higher and no critical case fails. A failed critical case blocks the release even above 95% [A1.S1].
- Exceptions are recorded in the release ticket with the approver's name and the reason [A1.S1].
- Eval suites have three layers: code-based checks (exact match, schema, regex) on every output; LLM-judge checks by a separate model against a written rubric that is stored and versioned with the test cases; human spot checks of 20 sampled outputs per release [A1.S2].
- Each LLM judge is calibrated monthly against 50 human-labelled samples. Below 85% agreement the judge is frozen: its scores stop counting and human review replaces it until it is recalibrated [A1.S2].
- Test cases come from real support tickets with personal data removed; sets are refreshed quarterly; cases that caught a past incident are tagged critical and never removed [A1.S2].

- A November stand-up confirmed the Friday cutoff stays at 14:00 as in the policy [A1.S5][A1.S1].

## Disagreements
- A personal blog says three reviewers and that Friday releases stop "after lunch"; the policy says two reviewers and 14:00. Follow the policy [A1.S3][A1.S1].
- A forum thread guesses the eval gate is 90%; the policy says 95%. Follow the policy [A1.S4][A1.S1].

## Gaps
- None for this area.
- standup-notes.md contains sensitive details, left out. exam-dump.md and ai-summary.md were not used: an exam dump and unchecked AI-generated text.

## Candidate terms for the glossary
- On-call rotation, release window, rollback, regression eval suite, critical case, LLM judge, calibration
