# Course Factory (v1.10)

A Claude Code plugin that turns a topic into a static course website: modules, lessons, MCQs with explanations, glossary, flashcards, cheat sheet and final exam. It researches the web, Confluence, Jira, local folders and meeting transcripts, stops for your approval on the plan, on a sample module, and before publishing, and remembers what you told it. Months later, **Review & update** checks every source for changes and rebuilds only the lessons affected.

**New in v1.10: readers can add to the course, and are credited for it**
- **Suggest content, right beside feedback.** Under "Was this lesson helpful?" and on the Give feedback page, readers correct something or add what they know, for one lesson or the whole course, and say where it can be checked. Like feedback, it stays in their browser until they download (or copy) the file and send it to the course owner, so it needs no server. They choose whether to be credited by name.
- **You decide, the factory checks.** `cf contributions <courseDir> <files or folder>` collects the files into `contributions/inbox.md`. Review & update shows you each suggestion; you accept it, decline it with a reason or keep it for later. An accepted one goes through the usual pipeline: checked against a real source, written in the course's voice, reviewed and approved at Gate 2.
- **Names in the course history.** "What's new" lists the contributors and marks each change "Contributed by …"; the home page and the lesson credit them too. `cf contributions <courseDir> uncredit C1` takes a name off later.
- **Blocked in code.** `cf publish` refuses while an accepted suggestion is not used and credited, when a plan credits one you did not accept or types a name itself, and when a name is really a link or an email address. A reader's suggestion can never be cited as a source. Suggestions that contain a credential are not imported. The trail audit catches a contributor added to the history by hand.
- **Evals:** 12 new gate cases (141 in all) and 1 new agent case: the change-analyst uses the suggestion the policy supports, leaves out the one it contradicts, and ignores instructions hidden in a third.

**New in v1.9: generic content says that it is generic**
- **The factory judges every lesson.** In a course for one company, client or special need, it decides lesson by lesson whether the content is the company's own or common practice, whatever the topic. There is no fixed list of subjects. You see every call at Gate 1 and can change it.
- **A note worded for that content.** A generic lesson carries a short strip such as "Industry practice, not Contoso-specific", with what may differ and who to ask. In a support course that might be "Ask your delivery lead for the client's actual severity definitions and SLAs"; in a hiring course it would be about interview scorecards.
- **When it applies.** Name the company, client or need in the brief form and it is on. It is also on for project onboarding and client data, and the new-course skill reads the topic and notes for a company it should ask you about. Courses for a general audience are unchanged.
- **Blocked in code.** `cf blueprint`, `cf check` and `cf validate` refuse a lesson with no judgement, a "specific" call that cites none of the company's own material, a generic lesson with no note, a note that does not say who to ask and for what, and the same note pasted on two lessons. The verifier judges each lesson independently and compares.
- **Remembered.** The rule is saved as a style rule in the course's memory and as a standing preference for every company-specific course. Change the factory line to "Generic content notes: off" to stop. `cf generic-notes <courseDir> --on --company "Contoso"` turns it on for a course you already have.
- **Evals:** 18 new gate cases (129 in all) and 1 new agent case.

**New in v1.8: questions that fit each lesson, and certificates for Standard courses**
- **Scenario, direct or no questions, lesson by lesson.** The factory no longer gives every lesson scenario questions. In the blueprint it sets each lesson's `quizStyle`: `scenario` where the lesson teaches a decision, `direct` where it teaches facts, terms or steps (foundations, beginner and most general courses), and `none` for lessons with nothing to check, such as a welcome page or how an exam is booked, with a one-line reason. Gate 1 shows the choice for every lesson, so you can change it before anything is written. On the site, a lesson with no questions shows **Mark lesson complete**.
- **Blocked in code.** `cf blueprint` and `cf validate` refuse scenario questions on an orientation lesson (how the course or the exam works, study plans), questions on a `none` lesson, a `direct` or `scenario` lesson without questions, a `none` lesson without a reason, more than a quarter of the lessons with no questions, and scenario lessons when the brief turns scenario questions off. The quiz-auditor also flags questions that do not fit their lesson's style, such as a made-up story wrapped around a definition.
- **Certificate of completion for Standard (2–4 hour) courses**, as well as Deep dive. It is on by default for both and the brief can turn it off; Quick primers and demos still have none.
- **Evals:** 12 new gate cases (111 in all).

**New in v1.7: what each course cost to build**
- **Token and cost report.** When `cf publish` finishes, it prints how many tokens the build used and the approximate cost in USD and INR, as tables by phase (research and blueprint, sample module, writing with the UI pass and reviews, Gate 2 and publish), by agent (the main conversation, researcher, lesson-writer, verifier and the rest) and by model, and saves it to `courses/<id>/usage/v<version>.md` and `.json`. The new-course and review-course skills show the phase table in their final message. It is for the course creator's reference and never blocks publishing.
- **Counted, not guessed.** The numbers come from the transcripts Claude Code already keeps on your machine (`~/.claude/projects`; on Windows `%USERPROFILE%\.claude\projects`; or `CLAUDE_CONFIG_DIR`): every message of the main conversation and of every subagent, in sessions that ran in the course's folder, from `cf init` (or `review-start` for a Review & update run) to now. A response written on several lines is counted once. Nothing is sent anywhere.
- **Priced from a file you can update.** `references/pricing.json` holds Anthropic's API list prices per model (input, 5-minute and 1-hour cache writes, cache reads, output, fast mode, the Haiku 5.5 long-prompt rate) with the date and source. The rupee rate defaults to ₹92 per dollar (December 2026); set your own with `--inr-rate` or the `COURSE_FACTORY_INR_RATE` environment variable (PowerShell: `$env:COURSE_FACTORY_INR_RATE = "92"`; macOS and Linux: `export COURSE_FACTORY_INR_RATE=92`). On a Claude Pro or Max plan you are not billed per token, so read it as what the same work would cost through the API.
- **`cf usage <courseDir>`** prints the running total at any point, for example at Gate 2. `--since`, `--until`, `--claude-dir` and `--json` adjust it.
- **Evals:** 4 new gate cases (99 in all), on fixture transcripts with known totals: the right tokens and cost by phase, agent and model, other folders, older messages and repeated lines left out, an unpriced model flagged; the report after publish; publishing with no transcripts; a bad rupee rate refused.

**New in v1.6: choose the look of your course, and three more answer giveaways blocked in code**
- **Look and feel in the brief form.** A new step (06b) asks for an accent colour (blue, violet, teal, green, amber, rose, slate, or your own), a reading font (clean sans, book-like serif, or the device's own), text size, calm motion, a name for the top bar and any layout wishes, with a live preview. The site applies them in light and dark. Your own colour must be readable: the form and `cf validate` refuse one under 4.5:1 contrast and suggest a darker shade.
- **Layout wishes reach the agents.** Notes such as "more diagrams, fewer tables" go into the course memory's Style and format rules, so the ui-designer and every writer follow them.
- **`cf design <courseDir>`** shows or changes the look after the brief, with the same checks. The ui-designer uses it when you ask for a visual change at the Sample gate or Gate 2.
- **The only hedged option.** `cf check` blocks a question whose correct option is the only one with a qualifier such as "usually", "often", "may" or "in most cases". Test-wise learners pick the qualified option, because careful writers hedge the true statement. A hedge shared with a distractor is fine. The words live in `references/quality-rules.json` (`answerCues.hedgeWords`).
- **"a" or "an" at the end of the stem.** A stem like "The policy calls for an" that fits the correct option and not every distractor is blocked; put the article inside each option instead.
- **Repeated questions.** `cf validate` blocks a question whose stem shares 80% or more of its words with another question in the course, such as a final-exam question copied from a lesson quiz. A learner who remembers the earlier question can answer it without understanding the idea.
- **Removed:** the company-specific hosting target and its 2 gate cases, so the public repository carries no company or client material.
- **Evals:** 9 new gate cases and 2 removed (95 in all): 5 for the look and feel (brief to site, an unreadable colour refused, a readable one applied, unknown options refused, layout wishes reaching memory) and 4 for answer cues, including one that confirms a hedge shared with a distractor still passes.

**New in v1.5: learner feedback, and a process audit before every publish**
- **Give feedback page on every course site.** Learners rate the course (1 to 5), say what worked and what should change, and answer "Was this lesson helpful?" at the end of each lesson. The site also keeps each learner's first answer to every quiz question. It all stays in the learner's browser until they click **Download feedback file** (or **Copy it instead**) and send it to the course owner, at the email in the brief (`feedback.email`, a new optional field in the brief form) if there is one. No name is included, and the site needs no server, so it works on any host.
- **`cf feedback <courseDir> <files or folder>`** collects those files (other courses' files are skipped, a learner's newer file replaces their older one) and writes `feedback/summary.md`: the average rating, learners' comments, and a **Needs attention** list of lessons most learners did not find helpful and questions most got wrong first time. **Review & update** asks for feedback files and passes the summary to the change-analyst.
- **`cf publish` runs the process trail audit first** (the checks of `cf eval trail`: research before the blueprint, Gate 1 before writing, nothing beyond the sample before the Sample gate, clean reviews, no edits after the last assemble) and refuses while it finds an error.
- **Evals:** 2 new gate cases (88 in all).

**New in v1.4: the course opens by itself, and drafts refresh themselves**
- **At the end of a build, the course opens in your browser.** `cf build <courseDir> --open` builds the site and opens it, and the Sample gate, Gate 2 and Review & update use it, so the draft is on screen before Claude asks for your review. `cf publish` opens the published course when it finishes (`--no-open` skips it).
- **No more refreshing.** A tab showing a draft or sample reloads by itself, on the same lesson and scroll position, within a couple of seconds of every rebuild, and switches to the published course once it is published. Published sites never do this.
- Tests and scheduled checks never launch a browser (`CF_NO_OPEN=1`).
- **Evals:** 1 new gate case (86 in all).

**New in v1.3: previews open in Chrome, or any browser**
- **`cf open <courseDir>`** opens a course site for review: in **Chrome when it is installed**, otherwise in the **default browser**, the same way on Windows, macOS and Linux. `--lesson <id>` opens straight on a lesson (in Chrome; other browsers start on the home page). The Sample gate, Gate 2, Review & update and the course library all use it, so the preview opens by itself when it is time to review. The brief form opens the same way.
- Prefer your own default browser? `--browser default`, or set `COURSE_FACTORY_BROWSER=default`.
- **Evals:** 2 new gate cases (85 in all).

**New in v1.2: the brief form opens by default**
- `/course-factory:new-course` without a brief now **opens the brief form in your browser straight away**, instead of asking which route you want: it shows every option with an explanation, which suits people who are not technical. It is prefilled with the topic (and the course type and depth when already known). Save it, tell Claude it is saved, and the factory picks the file up from your Downloads folder. A short interview in the chat, or an existing brief, are still offered in one line.
- **`cf intake`** writes the prefilled form to `courses/_briefs/intake.html` and opens it with the default browser (Windows, macOS, Linux); **`cf intake --find`** finds the newest saved `course-brief-*.json`.
- **Evals:** 2 new gate cases (83 in all) for the prefilled form and finding the saved brief.

**New in v1.1: readable diagrams**
- **Wide diagrams stay readable:** they keep at least 80% of their natural size and scroll sideways in their card instead of shrinking to fit. Diagram labels are drawn as SVG text, so a host page's own styles cannot clip them, and diagrams wait for the web fonts before measuring.
- The site's small uppercase labels use the class `eyebrow`, so they no longer collide with Mermaid's own `label` class inside diagrams.

**v1.0, the baseline release: a new course site design, a celebration and a certificate**

v1.0 is the first stable baseline: everything below (v0.1 to v0.7) plus the changes in this section. Later versions are measured against it.
- **A clean, reading-first look.** A light (or dark) page with **Course Factory** at the top left, a translucent top bar with a Course pill, a Menu and a light/dark button, and a thin progress line that fills as the learner scrolls. Large titles, small uppercase labels, a "By the end" box with the lesson's goals, tinted boxes for tips, notes, warnings and examples, diagrams on a dotted-grid card, and glossary terms highlighted with their definition on hover.
- **Lessons are one scroll.** The quiz and sources sit at the end of the lesson instead of in tabs. An "In this lesson" sidebar lists the lesson's sections and ticks each one off as the learner scrolls past it. Every page works on a phone, in light and dark.
- **A celebration when the last lesson is done:** confetti and a "Course complete" ribbon, once (no motion if the device asks for reduced motion).
- **Certificate of completion, for Deep dive (8+ hour) courses only.** A Certificate page unlocks when every lesson is done; the learner adds their name (and can edit it later) and sees a certificate with the course title, lessons, time, version, exam score and completion date. No download for now. Shorter courses never show it; `assessments.certificate: false` turns it off for a Deep dive.
- **Evals:** 3 new gate cases (79 in all): a Deep dive course gets the certificate, a Deep dive brief can turn it off, and a shorter course never gets one.
- **The intake form has the same look:** Course Factory at the top left, numbered steps as cards, a course-shape summary beside them, and a light/dark toggle. Its fields and the brief it saves are unchanged.
- The site template is now the factory's own code (no outside theme files). Briefs that say `"theme": "electric"` still work; new briefs use `auto`, `light` or `dark`.

**From v0.7: a Demo depth for showing the factory**
- Pick **Demo** in the intake form (or say "demo" in the interview): one module with one or two lessons, 5–10 minutes for the learner. The whole pipeline still runs: research, Gate 1, writing, independent reviews, Gate 2, publish and the site, so you can show the factory end to end in one sitting.
- Its limits are hard, not advice: `cf blueprint` and `cf validate` refuse a second module, a third lesson, more than 10 minutes (reading plus one minute per question) or a final exam. `cf init` turns off the final exam, exercises and the module Sample gate, since the module is the whole course.
- **Evals:** 5 new gate cases (76 in all), including a one-lesson demo taken all the way to publish with a clean trail.

**From v0.6: onboarding courses built from what the team already has**
- **It asks for the material first.** For a project onboarding course, the intake (form or interview) walks through a checklist: kickoff transcript or recording, decks, KT session recordings or transcripts, architecture docs, repos, the setup guide, wiki, board, roles, glossary, runbooks and standards. `cf materials` shows what was given, what to ask for, and which recordings still need a transcript (the factory cannot watch video, so it links recordings and reads their `.vtt`). Gate 1 lists whatever is missing.
- **A few hours, not a curriculum.** The brief carries a time budget (default 3 hours). `cf blueprint` and `cf validate` refuse a plan or course whose lessons plus questions run over it. Lessons teach what is specific to the project and link to the KT recordings, wiki and runbooks instead of retelling them.
- **101 and refresher links for the tech stack.** For each technology the team names (React, GitHub Actions, AWS…), the researcher finds one 101 and at most one refresher: official getting-started pages and the vendor's own courses first, opened and confirmed, each with its time and one sentence on why it matters here. They sit on a new "Before you start" page and on the modules that rely on them, and do not count against the budget.
- **Evals:** 13 new gate cases (71 in all): the checklist, brief rules, the 3-hour default, over-budget plans and courses, primer level, trust, link, count, time and reason, a missing primer for the stack, and project links that never carry a local path.

**From v0.5: further reading and sharing with learners**
- **Further reading.** Each module ends with 1 or 2 original works: the paper, standard, specification or white paper its main idea comes from, with authors, year, publisher, a link and one sentence on why to read it. They appear at the end of the module page, in each lesson's Sources tab and in their own section on the Sources page.
  - Researchers must open each work to confirm it exists; never from memory. The verifier opens it again and treats anything it cannot match as an error.
  - `cf check` blocks a module whose further reading is missing, more than two items, below high trust, unlinked, missing its authors or year, or missing its reason. On by default for new courses; switch it off in the intake form.
- **`/course-factory:deploy-course`** shares a published course:
  - `cf deploy-check` blocks drafts, stale sites, validation errors, anything that looks like a credential or a local path, and an internal course on a host that is public by default until you confirm access control.
  - `cf package --target github-pages | vercel | netlify | cloudflare | gitlab-pages | static | zip` prepares a ready-to-upload folder (or a zip that is read back and checked) with the host's config and the steps. Internal courses also get `robots.txt` and `noindex`.
  - `cf bundle` is the fallback when there is no host: the whole course as one HTML file to email, post in Teams, attach in an LMS or open offline. `--embed-mermaid` puts the diagram library inside it, so it works with no internet at all.
  - The skill runs the host's own tool only with your go-ahead, records where the course is live (`cf status` shows it and flags a live copy older than the published version), and `references/deploy.md` lists who can see each host by default and how to restrict it.
- **Evals:** 17 new gate cases (58 in all), and an agent case where the verifier must accept a real paper and catch a plausible one that does not exist.

**From v0.4: a sample gate and memory**
- **Sample gate.** After you approve the blueprint, the factory writes, lays out and reviews one module (or one lesson, your choice in the intake form) and shows it to you as a preview site with a "Sample for review" banner. You approve it or say what to change before the rest of the course is written. The code enforces it: `cf check` refuses other modules, and `cf assemble` and `cf publish` refuse until `sample-approved` is logged.
- **Memory** in two plain Markdown files you can read and edit:
  - `courses/<id>/memory.md`, one course: purpose, decisions at each gate, style and format rules from the sample gate, feedback, open questions, roadmap.
  - `courses/factory-memory.md`, every course: you as author, your audiences, standing preferences, lessons learned, a course roadmap.
- **How memory is used.** Every writer, ui-designer and reviewer gets the memory digest (`cf memory`) in its prompt. Style rules from the sample gate are binding for the rest of the course; the verifier flags departures. A new course starts from your standing preferences, Review & update starts from the course's decisions and roadmap, and the library shows the course roadmap.
- **What memory never holds:** facts for lessons (those still come from cited sources), secrets (`cf note` refuses anything that looks like a credential), and client or project details in the factory memory. Quality rules always win over a preference. See `references/memory.md`.
- **Evals:** 8 new gate cases (41 in all) for the sample gate, the memory notes and the secret guard, and a new agent case that checks a lesson-writer follows the style rules in memory.

**From v0.3: tighter reviews**
- **Blocking quality gates** (`references/quality-rules.json`, enforced by `cf check` and `cf validate`):
  - Answer cues: a correct option clearly longer than every distractor is an error, and so is a course where the correct option is the longest, or the shortest, in more than 35% of questions. Duplicate options and options that echo the stem are flagged.
  - AI slop: stock phrases ("delve", "game-changer", "it's important to note"…), vague attributions ("studies show") and emoji are errors; filler openers, exclamation marks and em-dash overuse are warnings.
  - Grounding: every passage of 12 words or more carries a citation marker such as `[^A1.S2]`, pointing at a source the lesson lists. Each lesson needs a high-trust source, and at least 60% of the course's citations must point to high-trust sources.
  - Sources: exam-dump and AI-chat sites are rejected, forums and social sites are capped at low trust and blogs at medium, and every source needs a one-line `trustReason`.
- **Citations on the site:** numbered superscripts in lessons that open the lesson's Sources tab.
- **Independent reviews:** the `verifier` checks claim by claim against each cited source, plus source quality and writing quality. A new `quiz-auditor` answers every question blind (stems and options only) to catch answers guessable from wording, then checks the key, ambiguity and whether the lesson teaches it.
- **Publish gate on reviews:** `cf review-status` shows each module's reviews. `cf publish` refuses while any review is missing, out of date (the content changed after it) or has open errors. Only the person can accept a finding, with `cf waive` and a reason.
- **Evals for the factory itself** (`/course-factory:run-evals`, details in `evals/README.md`):
  - Deterministic gate cases: a clean course passes, and each planted defect trips its check.
  - Agent cases on a fictional fixture with known answers, scored in code and by an `eval-grader` agent against a rubric.
  - An end-to-end run on a folder of traps, and a process audit of any real course (`cf eval trail`).

**From v0.2:** a dedicated `ui-designer` agent lays out each module for the course site, and `cf ui-check` measures it (v0.2 to v0.7 used the UUI Electric look; v1.0 has its own design).

Works for three kinds of course:
- **Certification prep:** the official exam guide sets the modules and their weights; original exam-style questions.
- **Project onboarding:** built from Confluence, Jira, repos and meetings, with learning paths by role; kept internal.
- **General topic:** for example "How to Write Effective Evals".

## Install

You need Claude Code and Node 18 or later. Node comes with Claude Code only if you installed Claude Code through npm; check with `node --version`.

**Option A: from GitHub (recommended; supports updates)**
```text
/plugin marketplace add jacinthpaul/course-factory
/plugin install course-factory@course-factory-marketplace
```
From a local copy instead: `/plugin marketplace add /path/to/course-factory` (the folder that holds `.claude-plugin/marketplace.json`).

**Option B: try it for one session**
```bash
claude --plugin-dir /path/to/course-factory/plugins/course-factory
```

For Confluence or Jira sources, connect an Atlassian/Confluence MCP server in Claude Code first. Without one, the factory carries on with your other sources and tells you what it couldn't read.

## Use

Run these from the project folder where your courses should live. Each course gets its own folder, `courses/<course-id>/`.

| Command | What it does |
|---|---|
| `/course-factory:new-course` | Opens the brief form in your browser (or, if you prefer, runs a short interview), then runs the full pipeline |
| `/course-factory:new-course path/to/course-brief.json` | Starts from a brief you saved with the form |
| `/course-factory:review-course courses/<id>` | Review & update: health check, change plan, rebuild, new version |
| `/course-factory:deploy-course courses/<id>` | Checks a published course and shares it: GitHub Pages, Vercel, Netlify, Cloudflare Pages, GitLab Pages, an intranet or LMS, a zip, or one HTML file |
| `/course-factory:course-library` | Lists courses, versions, review due dates and where each is live |
| `/course-factory:run-evals` | Runs the factory's own evals: `gates` (seconds, no model calls), `agents`, `e2e`, or `trail courses/<id>` |

**The brief form** is `ui/intake.html` in this plugin. `/course-factory:new-course` opens it for you (via `cf intake`, prefilled); you can also open it in any browser yourself. It saves `course-brief-<topic>.json` and sends nothing anywhere.

## The pipeline

1. **Intake** (for onboarding, the materials checklist, tech stack and time budget too): starts from your standing preferences in factory memory, then asks course type, topic, why the course exists, audience and level, depth (Demo 5–10 min, Quick primer 30–60 min, Standard 2–4 h, Deep dive 8 h+), assessments, sources in trust order, style, reviewers, hosting, review reminder, and whether to review a sample module, a sample lesson or nothing before the full build. `cf init` creates the course memory.
2. **Research:** parallel `researcher` agents, one per area. Every source is recorded with its trust level, and every note line cites a source. For onboarding, the areas follow the team's materials, plus one area that finds 101 and refresher links for the tech stack.
3. **Blueprint:** objectives, modules, lessons, source map, further reading for each module, open questions, and each lesson's question style (scenario, direct or none). For onboarding, the plan must fit the time budget, and it lists the primers and any missing materials.
4. **Gate 1:** you approve the blueprint, including which lessons get scenario questions, direct questions or none.
5. **Sample gate:** one module (or lesson) is written, laid out and reviewed, and shown to you as a preview site. You approve it or ask for changes; what you say is written to the course memory as style rules.
6. **Build the rest:** parallel `lesson-writer` agents, one per remaining module plus one for the extras, following the approved sample and the memory's style rules.
7. **UI pass:** parallel `ui-designer` agents lay each module out for the course site, presentation only; `cf ui-check` measures the result.
8. **Independent reviews:** `cf validate`, then a `verifier` (claim by claim against sources, source quality, AI slop) and a `quiz-auditor` (blind-answer test, key, ambiguity) per module. Open errors go back to a lesson-writer, at most two rounds.
9. **Gate 2:** you review the quality scorecard, any open findings and the draft site; you fix or waive each open error with a reason.
10. **Publish:** only with Gate 1, the Sample gate, a Gate 2 newer than the content and clean reviews. Fingerprints every source, sets the version and the next review date, builds the site and archives a copy, then prints the token and cost report for the build (USD and INR, by phase, agent and model).
11. **Share (optional):** `deploy-course` checks the course against the host you pick, packages it, and uploads it with your go-ahead, or hands you one HTML file.

The architecture picture (skills, agents, checks and gates in one view) is [docs/architecture.png](../../docs/architecture.png) in the repository.

**Review & update:** `cf health` re-checks each source (web pages, files and folders automatically; Confluence and Jira through MCP). `cf contributions` brings in readers' suggestions for you to accept or decline. A light research round looks for anything new. The `change-analyst` agent proposes a minimal plan (update, add, merge, retire or keep), which you approve. Only the affected lessons are rebuilt, laid out and verified. The result is published as v1.1 with a "What's new" page. Lesson and question ids never change, so learner progress carries over.

## What you get

`courses/<id>/site/` is a self-contained static site (`index.html`, `app.js`, `styles.css`, `course-data.js`). Open `index.html` locally, share it with `/course-factory:deploy-course`, or host the folder on any static host. Use internal hosting, or a host with access control, for anything internal. The site uses the UUI Electric look. It follows the learner's light or dark setting, or you can fix it to one with `style.theme` in the brief: `electric`, `electric-light` or `electric-dark`. It includes:
- Progress saved in the learner's browser
- Lesson quizzes with feedback on every option
- A final exam with a pass mark
- Glossary and flashcards
- A printable cheat sheet
- Sources with trust levels, and further reading (original works) for each module
- Feedback questions with a place to suggest content beside them, and a "What's new" page that credits the readers whose suggestions were used, plus role filtering for onboarding courses
- Dark mode, phone-friendly layout and keyboard access

Diagrams render with Mermaid, loaded from a CDN. Offline, the diagram source shows instead, unless the course was bundled with `cf bundle --embed-mermaid`. Fonts (Source Sans 3, Roboto Mono) load from Google Fonts; offline, the system font is used.

## Guardrails built in

- Nothing is written before Gate 1, nothing beyond the sample is written before the Sample gate, and nothing is published before Gate 2. `cf publish` refuses if Gate 2 approval is older than the content, or if any review is missing, stale or has open errors.
- `cf check` and `cf validate` block on structural problems (zero or several correct answers, missing explanations, "all/none of the above", a correct option that is the only hedged one, a stem ending in "a" or "an" that fits only some options, questions that repeat another question, duplicate ids, unknown sources, client data on public hosting) and on the quality rules above. Thresholds live in `references/quality-rules.json`; the skills tell agents to fix content, never to loosen rules.
- Each lesson's questions fit what it teaches: scenario questions only where the lesson teaches a decision, never on orientation lessons, and no questions only for the few lessons with nothing to check, with a reason.
- Writing rules cover grounding, paraphrasing (no copied passages), plain style, redaction for project and client content, and original questions only for certifications.
- Local file paths are stripped from the published site. Memory files are never part of the site.
- `cf deploy-check` refuses to share a draft, a stale site, a site with something that looks like a credential or a local path, or an internal course on a public-by-default host without confirmed access control. Deploy steps are written next to the package, never inside it.
- Further reading must be real: opened by the researcher, re-opened by the verifier, and checked in code for trust, link, authors, year and a reason.
- Onboarding courses must fit their time budget, primers must be 101 or refresher level from trusted sources with a link, a time and a reason, and project links reach the site only as web links: local paths never do, and on public hosting they are dropped.
- Reader contributions are leads, never sources: only you accept them, each accepted one must be used and credited (or set aside) before a release, and names are published only with the reader's consent.
- Memory holds preferences and decisions only; `cf note` refuses anything that looks like a credential.

## Files

```
course-factory/
  .claude-plugin/plugin.json
  skills/new-course | review-course | deploy-course | course-library | run-evals   entry points (/course-factory:…)
  agents/researcher | lesson-writer | ui-designer | verifier | quiz-auditor | change-analyst | eval-grader
  references/   schemas, depth tiers and course types, writing rules, UI rules, sources, gates, memory, deploy, quality-rules.json,
                pricing.json (model prices and the rupee rate for the cost report)
  scripts/cf.mjs   deterministic CLI: init, sources, blueprint, check, assemble, validate, ui-check, quiz-blind,
                   quiz-score, review-status, waive, build, publish, deploy-check, bundle, package, materials, health, feedback,
                   contributions, status,
                   usage, design, log, note, memory, eval (scripts/lib/ holds the modules, deploy.mjs, design.mjs, onboarding.mjs
                   and usage.mjs among them)
  site-template/   the course website (UUI Electric; vendor/ holds the UUI theme tokens, MIT)
  ui/intake.html   the brief form, with the look-and-feel step (cf intake opens a prefilled copy)
  evals/           gate cases, agent cases, the Orion fixture and its inbox of traps (see evals/README.md)
```

`node scripts/cf.mjs help` lists the CLI commands. You can run them by hand too.

## Known limits

- Courses created before v0.6 have no `onboarding` section in their brief, so no time budget or primers are enforced for them; add it through Review & update.
- Primer times are the page's own estimate or the researcher's; learners' pace varies.
- Courses created before v0.5 have no `assessments.furtherReading` in their brief, so further reading is optional for them; add it through Review & update.
- The factory prepares and checks a deployment and runs the host's own tool; access control is set on the host, and plan features and prices change, so check the host's docs before relying on one.
- Courses created before v0.4 have no `sampleGate` in their brief, so they behave as if the sample gate is off; `cf note` creates their `memory.md` the first time it is used.
- The token and cost report reads Claude Code's transcripts on the machine where it runs. A build done on another computer, on the web or in a cloud session is not counted there; run `cf usage` where the build ran. Anything else done in the course's folder during the build is counted too. Prices and the rupee rate are approximate; update `references/pricing.json` when they change.
- Memory lives in the courses folder on your machine. To share preferences with a team, keep the courses folder in a shared git repository.
- Courses built with v0.1 or v0.2 have no citation markers or `trustReason`, so they fail the new gates. Run `/course-factory:review-course` on them to add both before the next publish.
- Agent evals run on a small fictional fixture. Passing them shows the agents follow the process on known material; it does not prove every course is right, which is why Gate 2 stays human.

- Reader contributions arrive as files that readers send you; the site has no server, so nothing reaches you by itself. A name taken off with `uncredit` stays in older copies already shared and in `archive/`. Courses published before v1.10 get the Suggest content option the next time they are built.
- The intake form saves a file; it doesn't yet show live progress. A full console with live run status and gate screens is planned for Phase 2.
- `.docx`, `.pptx` and `.xlsx` sources need `pandoc`, `markitdown` or LibreOffice installed, or exports to PDF or text.
- Web fingerprints can flag cosmetic page changes. The review skill re-reads flagged pages and judges whether the change matters.
- No SCORM/xAPI export or completion tracking across learners yet.
