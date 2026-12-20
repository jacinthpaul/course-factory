# Course Factory

**Website: [jacinthpaul.github.io/course-factory](https://jacinthpaul.github.io/course-factory/)**, with live courses, install steps and an FAQ.

A free, open-source Claude Code plugin that turns a topic into a verified, static course website: modules, lessons with cited sources, MCQs with explanations, glossary, flashcards, cheat sheet and final exam. It works for certification prep, project onboarding and general topics, and it can revisit a course months later and update only what changed.

You give it a topic and your preferences. It researches the web, Confluence, Jira, local folders and meeting transcripts, stops for your approval on a blueprint, shows you one sample module before writing the rest, has every module checked independently, and publishes only after you approve the result. Each module ends with the original papers or standards its ideas come from, and when the course is ready it helps you share it: on GitHub Pages, Vercel, Netlify, an intranet, or as a single HTML file. It remembers your preferences and decisions, so the rest of the course, and the next course, follow them.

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
| `/course-factory:new-course` | Opens the brief form in your browser (or, if you prefer, runs a short interview), then runs the full pipeline |
| `/course-factory:new-course path/to/brief.json` | Starts from a brief saved with the form |
| `/course-factory:review-course courses/<id>` | Review & update: checks every source, plans the smallest change, rebuilds and republishes |
| `/course-factory:deploy-course courses/<id>` | Shares a published course: GitHub Pages, Vercel, Netlify, Cloudflare Pages, GitLab Pages, an intranet or LMS, or one HTML file |
| `/course-factory:course-library` | Lists your courses, versions, review due dates and where each is live |
| `/course-factory:run-evals` | Checks the factory itself: gates, agents, end to end, or a process audit of a real course |

**Showing it to someone?** Choose the **Demo** depth (5–10 minutes, one module with one or two lessons). The whole pipeline runs, including both human gates and the independent reviews, and the result is a real course site, small enough to build and review live.

## How it keeps quality up

- **Three human gates.** Nothing is written before you approve the blueprint. Only one sample module (or lesson) is written before you approve its content and format. Nothing is published before you approve the course.
- **Memory you can read.** `courses/<id>/memory.md` keeps each course's purpose, decisions and the style rules you set at the sample gate; `courses/factory-memory.md` keeps your standing preferences and course roadmap. Every writer and reviewer follows them. Memory never holds facts or secrets.
- **Every claim is cited.** Lessons carry citation markers that link to the sources tab; uncited passages fail the checks. Sources are rated for trust, exam-dump sites are rejected, and most citations must point to primary sources.
- **Onboarding from what the team already has.** For a project, the factory asks for the kickoff transcript, decks, KT recordings, docs and repos, keeps the course to a few hours (3 by default, enforced in code), and adds short 101 and refresher links for each technology in the stack on a "Before you start" page.
- **Further reading from the source.** Each module ends with one or two original works (the paper, standard or white paper the idea comes from), opened by the researcher, re-opened by the verifier, and checked for authors, year, link and a reason to read it.
- **Safe to share.** Publishing builds a static site; `deploy-course` checks it before it goes anywhere and keeps internal courses off public hosting unless you confirm access control. When there is no host, the whole course becomes one HTML file.
- **No giveaway answers, no AI slop.** The checks fail a course where the correct option is usually the longest (or the shortest), where it is the only hedged option ("usually", "may"), where a trailing "a" or "an" in the question fits only the answer, or where a question repeats another one, and they flag stock phrases, vague attributions and emoji.
- **Independent reviews.** A verifier checks each claim against its source; a quiz-auditor answers every question without the lesson to catch guessable ones, then checks the key. Publishing is refused while any review is missing, out of date or has open errors.
- **Evals for the factory.** 95 deterministic gate cases, 9 agent cases on a fictional fixture with known answers, an end-to-end run on a folder of traps, and a trail audit for real courses. See [plugins/course-factory/evals/README.md](plugins/course-factory/evals/README.md).

## What's in this repository

```
.claude-plugin/marketplace.json      the marketplace (one plugin)
plugins/course-factory/              the plugin: skills, agents, references, scripts/cf.mjs, site template, evals
examples/how-to-write-effective-evals/   a sample course built with the factory; open site/index.html
docs/architecture.png                the picture above
docs/TUTORIAL.md                     guided tour: every file explained, plus hands-on exercises
LICENSE                              Apache License 2.0
landing/                             the project website's home page
courses/                             published courses, served beside the home page
.github/workflows/pages.yml          publishes the website to GitHub Pages
```

New here? Start with the [tutorial](docs/TUTORIAL.md): what every file does, how a course moves through the factory, and eleven short exercises. Full plugin documentation: [plugins/course-factory/README.md](plugins/course-factory/README.md).

The course site is a clean, reading-first design in light and dark, in the accent colour, font and text size you choose in the brief, with an "In this lesson" sidebar that ticks off sections as the learner reads, a celebration when the last lesson is done, and, for Deep dive (8+ hour) courses, a certificate of completion with the learner's name.

## Licence

Course Factory is free and open source under the [Apache License 2.0](LICENSE). The vendored UUI theme files in the sample course's archived releases keep their own MIT licence notices.
