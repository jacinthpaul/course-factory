# Team eval practice (sample notes)

- Golden set: 50 cases taken from real support tickets, refreshed each quarter.
- Every prompt or model change runs the eval suite in CI before merge.
- Ship gate: no drop of more than 1 point in pass rate against the last release.
- Failures are triaged by a person before anyone tweaks the prompt again.
