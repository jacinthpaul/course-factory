# Depth tiers and course types

## Depth tiers

Depth sets how wide research goes and how big the course is. `cf validate` warns when a course falls outside its tier.

| | Quick primer | Standard | Deep dive |
|---|---|---|---|
| Learner time | 30–60 min | 2–4 hours | 8+ hours |
| Research areas (researcher agents) | 2–3 | 4–6 | 6–10 |
| Sources to aim for | 5–12 | 12–30 | 25–60 |
| Modules | 2–3 | 4–6 | 8–12 |
| Lessons in total | 4–9 | 12–30 | 30–60 |
| Minutes per lesson | 5–8 | 6–12 | 8–15 |
| MCQs per lesson | 2–3 | 3–4 | 4–5 |
| Final exam | optional, 10 questions | 20 questions | 40 questions |
| Exercises | none | capstone scenario | one exercise per module + capstone |
| Glossary | up to 15 terms | 15–40 terms | 40+ terms |
| Cheat sheet | one page | one page | one page per module group |

Change depth only through the brief (new course) or the change plan (Review & update). A depth change is a major version bump.

## Course types

### Certification prep (`certification`)

- **Source of truth:** the official exam guide or blueprint. Record its version and date in the source's `version`. If you cannot find an official guide, stop and tell the user before Gate 1.
- **Structure:** modules mirror the exam domains. Set each module's `weight` to the domain percentage. Final-exam questions per domain follow the weights.
- **Questions:** exam-style scenario MCQs at the stated level. Write original questions only. Never copy, reconstruct or paraphrase real exam questions, brain dumps or practice tests from other providers.
- **Extras:** one lesson on how the exam works (format, timing, scoring, policies) from the official page; a mock final exam; a domain-by-domain cheat sheet.
- **Review triggers:** a new exam-guide version, retired or added domains, changed weights, changed product features the exam tests.

### Project onboarding (`project`)

- **Sources:** Confluence spaces, Jira projects, repositories, folders of docs and decks, meeting transcripts. Use connected MCP tools for Confluence and Jira when they exist.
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
