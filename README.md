# Course Factory

A Claude Code plugin that turns a topic into a verified, static course website: modules, lessons with cited sources, MCQs with explanations, glossary, flashcards, cheat sheet and final exam. It works for certification prep, project onboarding and general topics, and it can revisit a course months later and update only what changed.

You give it a topic and your preferences. It researches the web, Confluence, Jira, local folders and meeting transcripts, stops for your approval on a blueprint, writes and lays out the lessons, has every module checked independently, and publishes only after you approve the result.

![Course Factory architecture: inputs, skills, agents, code checks and human gates](docs/architecture.png)

## Install

You need [Claude Code](https://docs.claude.com/en/docs/claude-code/overview) and Node 18 or later (`node --version`).

```text
/plugin marketplace add jacinthpaul/course-factory
/plugin install course-factory@course-factory-marketplace
```

To update later: `/plugin marketplace update course-factory-marketplace`, then restart Claude Code.

For Confluence or Jira sources, connect an Atlassian MCP server in Claude Code first. Without one, the factory carries on with your other sources and tells you what it couldn't read.

## Use

Run these from the folder where your courses should live. Each course gets its own folder, `courses/<course-id>/`.

| Command | What it does |
|---|---|
| `/course-factory:new-course` | Opens the intake form or runs a short interview, then runs the full pipeline |
| `/course-factory:new-course path/to/brief.json` | Starts from a brief saved with the form |
| `/course-factory:review-course courses/<id>` | Review & update: checks every source, plans the smallest change, rebuilds and republishes |
| `/course-factory:course-library` | Lists your courses, versions and review due dates |
| `/course-factory:run-evals` | Checks the factory itself: gates, agents, end to end, or a process audit of a real course |

## How it keeps quality up

- **Two human gates.** Nothing is written before you approve the blueprint, and nothing is published before you approve the course.
- **Every claim is cited.** Lessons carry citation markers that link to the sources tab; uncited passages fail the checks. Sources are rated for trust, exam-dump sites are rejected, and most citations must point to primary sources.
- **No giveaway answers, no AI slop.** The checks fail a course where the correct option is usually the longest (or the shortest), and they flag stock phrases, vague attributions and emoji.
- **Independent reviews.** A verifier checks each claim against its source; a quiz-auditor answers every question without the lesson to catch guessable ones, then checks the key. Publishing is refused while any review is missing, out of date or has open errors.
- **Evals for the factory.** 33 deterministic gate cases, 7 agent cases on a fictional fixture with known answers, an end-to-end run on a folder of traps, and a trail audit for real courses. See [plugins/course-factory/evals/README.md](plugins/course-factory/evals/README.md).

## What's in this repository

```
.claude-plugin/marketplace.json      the marketplace (one plugin)
plugins/course-factory/              the plugin: skills, agents, references, scripts/cf.mjs, site template, evals
examples/how-to-write-effective-evals/   a sample course built with the factory; open site/index.html
docs/architecture.png                the picture above
docs/TUTORIAL.md                     guided tour: every file explained, plus hands-on exercises
```

New here? Start with the [tutorial](docs/TUTORIAL.md): what every file does, how a course moves through the factory, and eight short exercises. Full plugin documentation: [plugins/course-factory/README.md](plugins/course-factory/README.md).

The course site uses the EPAM UUI Electric theme tokens (MIT, copyright EPAM Systems; see `plugins/course-factory/site-template/vendor/UUI-LICENSE.txt`).
