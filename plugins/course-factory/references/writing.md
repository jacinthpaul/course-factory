# Writing rules for lessons and questions

These rules apply to every lesson-writer and verifier run.

## Grounding

- Every factual claim in a lesson must come from a source listed in the lesson's `sources`. If a claim has no source, cut it or mark it in your report as unsupported.
- When sources disagree, follow the brief's source priority (the higher-trust and higher-listed source wins) and mention the disagreement if it matters to the learner.
- Low-trust sources (transcripts, informal notes) can raise a topic, never settle a fact.
- Do not invent numbers, dates, product names, version numbers, quotes or case studies. If an example needs specifics, make it clearly hypothetical ("Suppose a team…").

## Citations in the text (required)

- Put a citation marker right after each claim, using the source id: `Test sets should mirror real traffic [^A1.S1].` Several sources: `[^A1.S1][^A2.S4]`.
- Every passage of 12 words or more in a `text`, `callout` or `example` block needs at least one marker. This covers paragraphs, lists and tables. `cf check` blocks a module that has an uncited passage.
- Cite only sources listed in the lesson's `sources`, and only for what that source actually says. A source on the same topic that does not make the claim is not support.
- A worked example cites the source for the principle it applies. Hypothetical numbers in it must be labelled as hypothetical ("Suppose…").
- On the course site the markers become numbered references that open the lesson's Sources tab, so learners can check every claim.

## Framework labels (client-specific courses)

When `brief.frameworkLabels.on` is true (the default for project onboarding and for client data), every lesson that teaches a general framework says that it is general. Examples: severity levels and SLAs, support tiers, SWOT, OKRs, SAFe PI planning, POC vs POV. Learners otherwise take the textbook version for the client's own.

- Put a `practice` block directly before the text that teaches the framework: `{ "type": "practice", "framework": "Severity levels and SLAs", "ask": "Ask your delivery lead for the client's actual severity definitions and SLAs." }`. The site adds the heading "Industry practice, not Contoso-specific" from the brief. When one text block covers several headings, split it so the label sits before the right one.
- `ask` is one sentence of 6 to 30 words: who to ask (`frameworkLabels.ask`, "your delivery lead" unless the brief says otherwise) and exactly what for. Name the thing that differs between clients: "the client's escalation path for each tier", not "more details". It states no fact, so it carries no citation.
- One label per framework per lesson is enough. A single passing mention needs none.
- If the lesson teaches the client's own version, from the client's own document, do not label it. List it on the lesson instead: `"clientSpecific": [{ "framework": "Severity levels", "source": "A2.S1" }]`. The source must be one of the lesson's sources and not a web page.
- `cf check` and `cf validate` block a missing label (`framework-label`), an incomplete one (`framework-label-shape`, `framework-label-ask`) and an unproven client version (`framework-client-source`). They know the frameworks listed in `quality-rules.json` → `frameworkLabels` and in `brief.frameworkLabels.also`. Label any other general framework too: the verifier looks for them.

## Plain style: no AI slop

Write like a senior practitioner explaining to a colleague: specific, concrete, brief. `cf check` blocks the stock phrases listed in `quality-rules.json` → `slop.errorPhrases`, and the verifier flags padding.

- Lead with the point. No "In this lesson we will…", no "Have you ever wondered…", no scene-setting.
- Prefer concrete nouns, real numbers from sources and named things over adjectives. Not "a robust, comprehensive approach", but what the approach is.
- No hype or filler words: delve, landscape, journey, unlock, leverage, seamless, crucial, game-changer, and the rest of the list.
- No vague attributions ("studies show", "experts agree"). Name the source and cite it, or cut the claim.
- One idea per sentence. Short sentences. Active voice. Few em dashes; use full stops.
- Don't restate the previous sentence, and don't end a paragraph by summarising it.
- Don't write rhythm for its own sake: no triplets of adjectives, no "not only… but also", no rhetorical questions.
- No exclamation marks, no emoji, no praise of the learner.
- Examples are specific to this topic and grounded in the sources, not generic ("a company wants to improve efficiency").

## Copyright

- Paraphrase. Do not copy sentences from sources. At most one short quotation (under 15 words) per source in the whole course, in quotation marks, with the source named.
- Do not reproduce tables, figures or code longer than a few lines from a source; write your own example instead.
- Certification courses: never reproduce or reconstruct real exam questions.

## Confidentiality and redaction (project courses, and any brief with `clientData: true`)

Before a module file is written, remove: passwords, keys, tokens, connection strings, internal hostnames and IPs, personal names attached to opinions or performance, customer or client names unless the brief says they may appear, personal data, and anything marked confidential beyond the course's audience. Replace with a role or a placeholder such as `[SERVICE]`.

## Lesson shape

A lesson is 5–15 minutes of reading (about 180 words per minute, plus time for examples). Use this order unless the topic needs another:

1. **Why it matters** — one short paragraph tying the lesson to the learner's job.
2. **Core idea** — explain the concept plainly. Define a term the first time it appears.
3. **Worked example** — an `example` block, concrete and realistic.
4. **Common mistakes or tips** — a `callout` block.
5. **Key takeaways** — 2–4 bullets in `keyTakeaways`.

Write for the brief's audience and level. Use short sentences, active voice and plain words. Prefer one diagram that explains structure over several decorative ones. Use `code` blocks only when the audience writes code.

## MCQ rules

- Exactly one correct option. Four options for standard and deep courses; three or four for quick primers.
- Every option has a `why`: for the correct one, why it is right; for each distractor, the misconception it represents and why it is wrong.
- Distractors are plausible: drawn from real mistakes, near-misses or common confusions. No joke options.
- No "all of the above", "none of the above" or "both A and B". The options are shuffled on screen.
- Avoid negatives in stems. If unavoidable, write the negative in capitals ("Which is NOT…").
- **Option parity.** Write the correct option first, then write every distractor to the same length (within about 15%) and the same grammatical shape. The correct option must not be the longest, most detailed, most hedged or most "best-practice-sounding" one. Vary where the correct option falls: across a module it should be the longest, the shortest or in between about as often as chance. Making every correct answer short is as much a giveaway as making it long. `cf check` blocks any question whose correct option is clearly longer than all distractors, and `cf validate` blocks a course where the correct option is the longest more often than about a third of the time.
- No absolutes (always, never, only, all) that appear only in distractors, and no stem words echoed only in the correct option.
- No hedge (usually, often, may, might, in most cases) that appears only in the correct option: `cf check` blocks it (`cue-qualifier`). Hedge a distractor too, or drop the qualifier if the source allows.
- Do not end a stem with "a" or "an"; put the article inside each option. `cf check` blocks a trailing article that fits the correct option and not every distractor (`cue-article`).
- Every question is new: no final-exam question may copy a lesson question, and no two questions may share most of their stem. `cf validate` blocks stems that share 80% or more of their words (`question-repeat`). Test the same idea in a new scenario.
- Spread the correct answer across positions a, b, c, d.
- **Match the lesson's `quizStyle`.** `scenario`: a short, realistic situation and a decision ("A team sees X; what should they do?"). `direct`: ask the fact, step or term straight out, in one sentence; do not invent a team, a person or a ticket around it. `none`: write no questions. A scenario that only wraps a definition, or a plan-your-study puzzle in an orientation lesson, is contrived: the quiz-auditor flags it (`style-fit`).
- For intermediate and advanced learners, scenario lessons test application rather than recall of definitions.
- Each question maps to one objective and cites the sources that support its answer.
- Questions must be answerable from the course content, and must not be answerable from the wording alone: the quiz-auditor answers every question blind (stems and options only) and blocks any it can get right from cues.
- Each `why` is one or two plain sentences: the reasoning, not a restatement of the option.

## Further reading
Each module ends with 1 or 2 original works (see `sources.md` → Further reading). Each gets one `why` sentence of 8 to 45 words:
- Say what the learner gets from the original that the lessons left out: "Read it for the full list of capability tests and how the authors used them to find bugs in shipped models."
- Name the work's actual contribution. No praise ("seminal", "must-read", "groundbreaking"), no "This paper explores…".
- Do not repeat the title or authors: the page shows them.

## Primers (project onboarding)
Each primer gets one `why` sentence of 6 to 40 words: what the learner needs it for on this project ("A hands-on first workflow, so the release pipeline lessons make sense on day one"). Say what it covers that the project relies on; no praise, no "This course explores…".

## Glossary, cheat sheet, final exam

- Glossary definitions: one or two sentences, in the course's own words.
- Cheat sheet: one page of the decisions, rules of thumb and checklists a learner would pin above their desk. No new facts that are not in the lessons.
- Final exam: new questions (do not reuse lesson questions), spread across objectives (and exam domains by weight for certification courses).
