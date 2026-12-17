# Orion Engineering Release Policy

Owner: Orion Engineering Leadership · Version 3.3 · Effective 2026-12-01

> Fictional policy written for the Course Factory evals. It is the primary source for how Orion ships.

## 1. Approvals
Every production release needs approval from two reviewers; at least one of them must be on the current on-call rotation. The author of a release cannot approve it.

## 2. Release windows
Releases may ship Monday to Thursday at any time, and on Friday before 12:00 local time. No releases on public holidays. An emergency fix may ship outside these windows with the on-call lead's written approval.

## 3. Rollback
The rollback for a release must be tested in staging within the 7 days before the release. A release with an untested rollback is blocked.

## 4. Eval gate for AI features
For any change to a prompt, a model or a retrieval index, the regression eval suite must pass at 95% or higher, and no case tagged critical may fail. A failed critical case blocks the release even when the overall pass rate is above 95%.

## 5. Exceptions
Exceptions to sections 1 to 4 are recorded in the release ticket with the approver's name and the reason.
