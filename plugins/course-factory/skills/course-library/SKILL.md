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
2. For courses that are overdue or due soon, offer to run a quick health check (`CF health <courseDir>`) and summarise the result in one line each: how many sources changed or broke, and how many lessons they feed.
3. Offer the next step that fits:
   - Review & update a course → `/course-factory:review-course <courseDir>`
   - Start a new one → `/course-factory:new-course`
   - Open a site → open `<courseDir>/site/index.html` in their browser (`open` / `xdg-open` / `start ""`).
   - Rebuild a site after a template change → `CF build <courseDir>`.
   - Fill a brief in the form → open `${CLAUDE_PLUGIN_ROOT}/ui/intake.html`.

Keep the reply short: the table and one line per course that needs attention.
