---
name: course-library
description: List Course Factory courses with their version, last review and next review date, flag the ones that are due, and open or rebuild a course site. Use when someone asks which courses exist, which need review, or wants to open or rebuild a course.
argument-hint: "[courses folder]"
---

# Course Factory: library

```
CF = node "${CLAUDE_PLUGIN_ROOT}/scripts/cf.mjs"
```

1. Run `CF status $ARGUMENTS` (default folder `courses/`). Show the table to the person, overdue courses first, then those due within 30 days.
2. Run `CF memory factory --root <courses folder>`. If the Course roadmap lists planned courses, show them under the table (title and target or priority), and mark the ones that now exist.
3. For courses that are overdue or due soon, offer to run a quick health check (`CF health <courseDir>`) and summarise the result in one line each: how many sources changed or broke, and how many lessons they feed.
4. Offer the next step that fits:
   - Review & update a course → `/course-factory:review-course <courseDir>`
   - Start a new one → `/course-factory:new-course`
   - Open a site → `CF open <courseDir>` (Chrome if installed, else the default browser).
   - Share a course with learners, or update a live copy marked "update it" in the `live` column → `/course-factory:deploy-course <courseDir>`.
   - Rebuild a site after a template change → `CF build <courseDir>`.
   - Fill a brief in the form → `CF intake` (opens the brief form, prefilled with `--topic` if given).
   - Plan a course for later → `CF note factory roadmap "<title>: <why, target date>" --root <courses folder>`.
   - Save a preference for every future course → `CF note factory preferences "…" --root <courses folder>`.

Keep the reply short: the table, the roadmap, and one line per course that needs attention.
