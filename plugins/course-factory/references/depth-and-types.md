# Depth tiers and course types

## Depth tiers

Depth sets how wide research goes and how big the course is. `cf validate` warns when a course falls outside its tier (for Demo it refuses).

| | Demo | Quick primer | Standard | Deep dive |
|---|---|---|---|---|
| Learner time | 5–10 min | 30–60 min | 2–4 hours | 8+ hours |
| Research areas (researcher agents) | 1 | 2–3 | 4–6 | 6–10 |
| Sources to aim for | 2–4 | 5–12 | 12–30 | 25–60 |
| Modules | 1 | 2–3 | 4–6 | 8–12 |
| Lessons in total | 1–2 | 4–9 | 12–30 | 30–60 |
| Minutes per lesson | 3–8 | 5–8 | 6–12 | 8–15 |
| MCQs per lesson | 2–3 | 2–3 | 3–4 | 4–5 |
| Final exam | none | optional, 10 questions | 20 questions | 40 questions |
| Exercises | none | none | capstone scenario | one exercise per module + capstone |
| Glossary | up to 5 terms | up to 15 terms | 15–40 terms | 40+ terms |
| Cheat sheet | optional, a few lines | one page | one page | one page per module group |
| Certificate of completion | none | none | yes (unlocks when every lesson is done) | yes (unlocks when every lesson is done) |

**Demo** is for showing or testing the factory end to end in a few minutes: the same research, gates, reviews and site, on one module. Unlike the other tiers its limits are hard: `cf blueprint` and `cf validate` refuse more than one module, more than two lessons, more than 10 minutes (reading plus one minute per question) or a final exam. `cf init` turns off the final exam, exercises and the module-level Sample gate (the module is the whole course; Gate 2 reviews it). Further reading still applies (one item is enough).

Change depth only through the brief (new course) or the change plan (Review & update). A depth change is a major version bump.

## Question style per lesson

Not every lesson needs the same kind of check, and some need none. The factory decides lesson by lesson, in the blueprint, and the person sees and can change each choice at Gate 1. Each blueprint lesson sets `quizStyle`:

| `quizStyle` | Use it when | Example |
|---|---|---|
| `scenario` | The lesson teaches a decision, a diagnosis or a procedure the learner must apply to a situation. | "A release scores 96% and one critical case fails. What does the policy say?" |
| `direct` | The lesson teaches facts, terms, steps or "where and who" that the learner must know, and a made-up situation would only wrap the fact. Beginner courses, foundations and most general courses lean this way. | "How often is each LLM judge calibrated, and against what?" |
| `none` | The lesson has nothing worth checking: a welcome, how the course is laid out, how an exam is booked, a reading list. Give `quizWhy`, one sentence on why. | Lesson 1 of an exam-prep course: format, timing and booking. |

How to choose:
1. **Orientation lessons** (welcome, how the course or the exam works, before you start, study plans) never get scenario questions: `cf blueprint` and `cf validate` refuse them (`quiz-style-fit`). Use `none`, or `direct` when there are facts the learner will need (pass mark, timing, retake policy).
2. **Certification prep:** `scenario` for lessons on exam domains, because the exam asks that way. Exam logistics and orientation get `none` or `direct`.
3. **General courses:** `direct` for foundations and for beginner audiences; `scenario` only where the lesson teaches a judgement the learner will make at work. Do not dress a definition up as a story.
4. **Project onboarding:** `direct` practical questions ("where do you find…", "who approves…"); `scenario` for workflows and incidents ("what happens when…"); `none` for the welcome and team introductions.
5. **No questions is the exception.** At most a quarter of the lessons may be `none` (`quiz-none-share`), and each needs a `quizWhy` (`quiz-none-why`). A lesson set to `none` has no questions (`quiz-none-has-questions`); a `direct` or `scenario` lesson has them (`quiz-missing`). On the site, a lesson with no questions shows **Mark lesson complete** instead of a quiz.
6. When the brief turns `assessments.scenarioQuestions` off, no lesson may be `scenario` (`quiz-scenario-off`).

The final exam is not affected: it follows the course type (scenario items for certification prep).

## Course types

### Certification prep (`certification`)

- **Source of truth:** the official exam guide or blueprint. Record its version and date in the source's `version`. If you cannot find an official guide, stop and tell the user before Gate 1.
- **Structure:** modules mirror the exam domains. Set each module's `weight` to the domain percentage. Final-exam questions per domain follow the weights.
- **Questions:** exam-style scenario MCQs at the stated level for the domain lessons; orientation and exam-logistics lessons get direct questions or none (see Question style per lesson). Write original questions only. Never copy, reconstruct or paraphrase real exam questions, brain dumps or practice tests from other providers.
- **Extras:** one lesson on how the exam works (format, timing, scoring, policies) from the official page; a mock final exam; a domain-by-domain cheat sheet.
- **Review triggers:** a new exam-guide version, retired or added domains, changed weights, changed product features the exam tests.

### Project onboarding (`project`)

- **Materials first.** Onboarding is built from what the team already has. The intake asks for each of these (`cf materials` prints the checklist, with what was given and what is missing):
  1. Kickoff meeting: transcript, recording or notes
  2. Decks: kickoff, client, solution or architecture
  3. KT (knowledge transfer) sessions: recordings or transcripts
  4. Architecture and design docs, ADRs
  5. Code repositories: README, CONTRIBUTING, setup scripts
  6. Environment and access setup guide
  7. Wiki or Confluence space
  8. Jira or board: workflow, definition of done
  9. Team structure and roles (RACI)
  10. Glossary of project and client terms
  11. Release, deployment and support runbooks
  12. Coding standards, PR and review guidelines

  Recordings cannot be read: learners get the link, and the content needs a transcript (Teams, Zoom and Stream export `.vtt`). Decks and documents are read as text. Whatever is missing is shown at Gate 1, so the person can fetch it or accept the gap.
- **Sources:** the materials above, plus Confluence spaces and Jira projects through connected MCP tools when they exist.
- **A few hours, not a curriculum.** `brief.onboarding.timeBudgetHours` (default 3, at most 8) caps the core course: lesson reading plus one minute per question. `cf blueprint` and `cf validate` refuse a plan or course that runs over. Use the quick or standard tier, teach what is specific to the project, and link to the wiki, runbooks and KT recordings rather than retelling them.
- **Primers.** For each technology in `brief.onboarding.techStack`, one 101 and at most one refresher link (official getting-started pages and the vendor's own courses first), each with its time and one sentence on why the learner needs it here. They are optional, sit on a "Before you start" page and on the modules that rely on them, and do not count against the time budget. Lessons point to them instead of teaching the basics.
- **Structure:** start with the big picture (what the product does, who uses it, how the team works), then architecture and environments, then workflows (how work moves from ticket to release), then where to find things and who owns what (by role, not by person).
- **Paths by role:** tag lessons with `roles` (for example `["Developer", "QA"]`). Lessons with no roles are for everyone.
- **Questions:** practical ones: "where do you find…", "what happens when…", "who approves…".
- **Confidentiality:** treat all content as internal. Never include credentials, tokens, hostnames of production systems, personal data, customer data, or opinions attributed to named people. If `clientData` is true, hosting must stay internal and the redaction pass in `writing.md` is mandatory.
- **Transcripts:** low trust. Use them to find topics, decisions and recurring questions; confirm every fact against a document before it goes in a lesson. Never quote people.
- **Review triggers:** edited Confluence pages, new decisions in Jira, new files in watched folders, new meeting series.

### General topic (`general`)

- **Sources:** web research first (official documentation, standards, peer-reviewed papers, well-known practitioners), then the user's own files.
- **Structure:** concept → worked example → practice. Include a "common mistakes" element in most lessons.
- **Contested points:** where credible sources disagree, say so and show both positions; do not pick a winner unless the evidence is clear.
- **Review triggers:** new versions of tools or standards, new research, broken links.
