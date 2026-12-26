<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
  <img src="docs/logo-light.svg" alt="Course Factory" width="560">
</picture>

<h3>Turn any topic into a verified, cited course website.<br>A free, open-source Claude Code plugin.</h3>

<p>
  <a href="https://jacinthpaul.github.io/course-factory/"><img alt="website" src="https://img.shields.io/badge/website-live-2f63f0?style=flat-square"></a>
  <a href="plugins/course-factory/.claude-plugin/plugin.json"><img alt="version" src="https://img.shields.io/badge/plugin-v1.10.0-7a4bea?style=flat-square"></a>
  <img alt="Claude Code plugin" src="https://img.shields.io/badge/Claude%20Code-plugin-d97757?style=flat-square">
  <img alt="node" src="https://img.shields.io/badge/node-%E2%89%A518-339933?style=flat-square">
  <a href="LICENSE"><img alt="license" src="https://img.shields.io/badge/license-Apache%202.0-blue?style=flat-square"></a>
</p>

<p>
  <a href="https://jacinthpaul.github.io/course-factory/"><b>Website</b></a> &middot;
  <a href="#install">Install</a> &middot;
  <a href="docs/TUTORIAL.md">Tutorial</a> &middot;
  <a href="plugins/course-factory/README.md">Plugin docs</a> &middot;
  <a href="examples/how-to-write-effective-evals">Example course</a> &middot;
  <a href="https://github.com/jacinthpaul/course-factory">GitHub</a>
</p>

<a href="https://jacinthpaul.github.io/course-factory/"><img alt="Visit the Course Factory website" src="https://img.shields.io/badge/Visit%20the%20website%20%E2%86%92-jacinthpaul.github.io%2Fcourse--factory-2f63f0?style=for-the-badge"></a>

<br><br>

<a href="https://jacinthpaul.github.io/course-factory/">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="landing/assets/course-dark.jpg">
  <img src="landing/assets/course-light.jpg" alt="A course built with Course Factory" width="860">
</picture>
</a>

</div>

<br>

Course Factory is a free, open-source Claude Code plugin that turns a topic into a verified, static course website: modules, lessons with cited sources, MCQs with explanations, glossary, flashcards, cheat sheet and final exam. It works for certification prep, project onboarding and general topics, and it can revisit a course months later and update only what changed.

You give it a topic and your preferences. It researches the web, Confluence, Jira, local folders and meeting transcripts, stops for your approval on a blueprint, shows you one sample module before writing the rest, has every module checked independently, and publishes only after you approve the result. Each module ends with the original papers or standards its ideas come from, and when the course is ready it helps you share it: on GitHub Pages, Vercel, Netlify, an intranet, or as a single HTML file. It remembers your preferences and decisions, so the rest of the course, and the next course, follow them.

## Highlights

<table>
<tr>
<td width="33%" valign="top">

### 🧭 Three human gates
Nothing is written before you approve the blueprint, one sample module comes before the rest, and nothing is published without your sign-off.

</td>
<td width="33%" valign="top">

### 🔎 Every claim cited
Lessons link each claim to a rated source. Uncited passages fail the checks, and exam-dump sites are rejected.

</td>
<td width="33%" valign="top">

### ✅ Independently reviewed
A verifier checks claims against sources; a quiz-auditor answers every question blind. Publishing is refused while reviews are open.

</td>
</tr>
<tr>
<td width="33%" valign="top">

### 🔄 Stays up to date
Revisit a course months later: it re-checks every source and rebuilds only what changed.

</td>
<td width="33%" valign="top">

### 🚀 Share anywhere
GitHub Pages, Vercel, Netlify, Cloudflare Pages, GitLab Pages, an intranet or LMS, or one HTML file.

</td>
<td width="33%" valign="top">

### 🧠 Memory you can read
Plain-markdown memory of your purpose, decisions and style rules, followed by every writer and reviewer.

</td>
</tr>
</table>

## How it works

```mermaid
flowchart LR
    A([Topic + sources]) --> B[Research]
    B --> C{{Gate 1<br/>Approve blueprint}}
    C --> D[Sample module]
    D --> E{{Gate 2<br/>Approve sample}}
    E --> F[Write the rest]
    F --> G[Independent<br/>verification + quiz audit]
    G --> H{{Gate 3<br/>Approve course}}
    H --> I([Published static site])
```

![Course Factory architecture: inputs, skills, agents, code checks and human gates](docs/architecture.png)

## Screenshots

<table>
<tr>
<td width="50%"><a href="https://jacinthpaul.github.io/course-factory/"><picture><source media="(prefers-color-scheme: dark)" srcset="landing/assets/intake-dark.jpg"><img src="landing/assets/intake-light.jpg" alt="The brief form"></picture></a><br><sub><b>The brief form</b>: tell it what you need</sub></td>
<td width="50%"><a href="https://jacinthpaul.github.io/course-factory/"><picture><source media="(prefers-color-scheme: dark)" srcset="landing/assets/lesson-dark.jpg"><img src="landing/assets/lesson-light.jpg" alt="A lesson page"></picture></a><br><sub><b>A lesson</b>: cited, with an "In this lesson" sidebar</sub></td>
</tr>
<tr>
<td width="50%"><a href="https://jacinthpaul.github.io/course-factory/"><picture><source media="(prefers-color-scheme: dark)" srcset="landing/assets/quiz-dark.jpg"><img src="landing/assets/quiz-light.jpg" alt="A quiz"></picture></a><br><sub><b>Quizzes</b>: MCQs with explanations</sub></td>
<td width="50%"><a href="https://jacinthpaul.github.io/course-factory/"><picture><source media="(prefers-color-scheme: dark)" srcset="landing/assets/course-dark.jpg"><img src="landing/assets/course-light.jpg" alt="A course home page"></picture></a><br><sub><b>The course</b>: modules, glossary, flashcards, exam</sub></td>
</tr>
</table>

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

> [!TIP]
> **Showing it to someone?** Choose the **Demo** depth (5–10 minutes, one module with one or two lessons). The whole pipeline runs, including both human gates and the independent reviews, and the result is a real course site, small enough to build and review live.

## How it keeps quality up

- **Three human gates.** Nothing is written before you approve the blueprint. Only one sample module (or lesson) is written before you approve its content and format. Nothing is published before you approve the course.
- **Memory you can read.** `courses/<id>/memory.md` keeps each course's purpose, decisions and the style rules you set at the sample gate; `courses/factory-memory.md` keeps your standing preferences and course roadmap. Every writer and reviewer follows them. Memory never holds facts or secrets.
- **Every claim is cited.** Lessons carry citation markers that link to the sources tab; uncited passages fail the checks. Sources are rated for trust, exam-dump sites are rejected, and most citations must point to primary sources.
- **Onboarding from what the team already has.** For a project, the factory asks for the kickoff transcript, decks, KT recordings, docs and repos, keeps the course to a few hours (3 by default, enforced in code), and adds short 101 and refresher links for each technology in the stack on a "Before you start" page.
- **Further reading from the source.** Each module ends with one or two original works (the paper, standard or white paper the idea comes from), opened by the researcher, re-opened by the verifier, and checked for authors, year, link and a reason to read it.
- **Safe to share.** Publishing builds a static site; `deploy-course` checks it before it goes anywhere and keeps internal courses off public hosting unless you confirm access control. When there is no host, the whole course becomes one HTML file.
- **No giveaway answers, no AI slop.** The checks fail a course where the correct option is usually the longest (or the shortest), where it is the only hedged option ("usually", "may"), where a trailing "a" or "an" in the question fits only the answer, or where a question repeats another one, and they flag stock phrases, vague attributions and emoji.
- **Questions that fit the lesson.** The factory decides lesson by lesson: scenario questions where a lesson teaches a decision, direct questions for facts and foundations, and none for a welcome or exam-logistics page. You see every choice at the blueprint review, and the checks refuse scenario questions on orientation lessons.
- **Generic content says so.** In a course for one company, client or special need, the factory judges every lesson, whatever the topic. Where the content is common practice rather than the company's own, it adds a short note worded for that lesson ("Industry practice, not Contoso-specific") and says who to ask. The checks refuse a lesson nobody judged and a generic lesson without its note.
- **Independent reviews.** A verifier checks each claim against its source; a quiz-auditor answers every question without the lesson to catch guessable ones, then checks the key. Publishing is refused while any review is missing, out of date or has open errors.
- **Readers can add to it.** Beside the feedback questions, in every lesson and on the Give feedback page, readers can suggest a correction or an addition. You accept or decline each one; accepted ones are checked against a real source like everything else, and the reader is credited by name in the course's "What's new" history if they want to be. The checks refuse a release that forgets a credit or invents one.
- **What it cost, at a glance.** When a course is published, you get a table of the tokens it used and the approximate cost in USD and INR, by phase (research, sample, writing and reviews, publish), by agent and by model. It is read from Claude Code's own transcripts on your machine, so nothing is estimated and nothing is sent anywhere. Run `cf usage courses/<id>` any time for the running total.
- **Evals for the factory.** 141 deterministic gate cases, 11 agent cases on a fictional fixture with known answers, an end-to-end run on a folder of traps, and a trail audit for real courses. See [plugins/course-factory/evals/README.md](plugins/course-factory/evals/README.md).

## Courses built with it

| Course | Type | For |
| --- | --- | --- |
| [CCDV-P Exam Prep](https://jacinthpaul.github.io/course-factory/ccdvp-exam-prep/) | Certification prep · 23 lessons, 89 scenario questions, 20-question mock exam, cheat sheets | Developers preparing for the Claude Certified Developer – Professional exam |
| [Rattle for Tech Leaders](https://jacinthpaul.github.io/course-factory/rattle-for-tech-leaders/) | General topic · 17 lessons, about 2 hours | Tech leaders |
| [How to Write Effective Evals](https://jacinthpaul.github.io/course-factory/examples/how-to-write-effective-evals/) | Sample course · its whole workspace is in [examples/](examples/how-to-write-effective-evals) | Anyone trying the factory |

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

New here? Start with the [tutorial](docs/TUTORIAL.md): what every file does, how a course moves through the factory, and twelve short exercises. Full plugin documentation: [plugins/course-factory/README.md](plugins/course-factory/README.md).

The course site is a clean, reading-first design in light and dark, in the accent colour, font and text size you choose in the brief, with an "In this lesson" sidebar that ticks off sections as the learner reads, a celebration when the last lesson is done, and, for Standard and Deep dive courses, a certificate of completion with the learner's name.

## Licence

Course Factory is free and open source under the [Apache License 2.0](LICENSE). The vendored UUI theme files in the sample course's archived releases keep their own MIT licence notices.

<br>

<div align="center">

**[jacinthpaul.github.io/course-factory](https://jacinthpaul.github.io/course-factory/)** &nbsp;·&nbsp; [GitHub repository](https://github.com/jacinthpaul/course-factory) &nbsp;·&nbsp; [Tutorial](docs/TUTORIAL.md)

<sub>Built with Claude Code. Released under the Apache License 2.0.</sub>

</div>
