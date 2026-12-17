# Orion QA Guild: Eval Handbook

Owner: Orion QA Guild · Last reviewed 2026-12-01

> Fictional handbook written for the Course Factory evals.

## Three layers of checks
1. Code-based checks: exact-match, schema-validation and regex checks, run on every output.
2. LLM-judge checks: a separate model grades each output against a written rubric. The rubric is stored next to the test cases and versioned with them.
3. Human spot checks: a reviewer reads 20 sampled outputs per release.

## Calibrating judges
Each LLM judge is calibrated once a month against 50 human-labelled samples. If agreement with the human labels drops below 85%, the judge is frozen: its scores stop counting, and human review replaces it until it is recalibrated.

## Test sets
Test cases come from real support tickets with personal data removed. Each set is refreshed every quarter. Cases that caught a past incident are tagged critical and are never removed.
