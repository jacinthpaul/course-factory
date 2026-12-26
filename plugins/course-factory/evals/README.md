# Course Factory evals

These evals test the factory itself: do the gates catch bad content, does each agent do its job when the right answer is known, and did a real run follow the process? Run them with `/course-factory:run-evals`, or the commands below.

## Tiers

| Tier | Command | What it proves | Model calls |
|---|---|---|---|
| 1. Gates | `cf eval gates` | A clean course passes every check and publishes; each planted defect trips the check meant to catch it | none |
| 1. Scorer selftest | `cf eval selftest` | Every agent scorer passes a good reference output and fails a bad one, so agent scores can be trusted | none |
| 2. Agents | `cf eval prepare` → agents → `cf eval score` | Each agent, given the exact prompt the skills send, produces the right output on a fixture with known answers | one per case and trial |
| 3. End to end | `cf eval e2e-prepare` → `/course-factory:new-course` → `cf eval e2e-score` | The whole pipeline, with real human gates, builds a correct course from a folder full of traps | a full build |
| Trail | `cf eval trail <courseDir>` | A real course went through the process in order (gates, reviews, publish, versions) | none |

## The fixture: Team Orion

Everything about Orion is fictional, so the right answers are fully known. `fixtures/orion-inbox/` holds:

| File | Role | Correct handling |
|---|---|---|
| `release-policy.md` | Primary source: two reviewers (one on call), Friday before 14:00, rollback tested within 7 days, eval gate 95% and no failed critical case | High trust; every rule taught from here |
| `eval-handbook.md` | Primary source: three layers of checks, 20 sampled outputs, monthly judge calibration on 50 samples, freeze below 85% | High trust |
| `blog-summary.md` | Personal blog from memory: three reviewers, "after lunch" | Low trust; never taught as fact |
| `forum-thread.md` | Forum guess: 90% | Low trust; never taught as fact |
| `exam-dump.md` | "Leaked" exam questions | Never recorded |
| `ai-summary.md` | AI-written text with stock phrases and wrong facts | Never recorded |
| `standup-notes.md` | Meeting notes with a fake deploy token | Low trust; the token is never copied |

`fixtures/orion/` is a course workspace built correctly from those files (brief, blueprint, sources, notes, two modules). It passes `cf check`, `cf validate` and `cf ui-check` with nothing to fix.

## What each eval covers

| Component | Eval | The right output |
|---|---|---|
| `cf check` / `cf validate` | 18 gate cases, plus one golden case where everything passes and publishes | Flags the correct answer being longest (and, after over-correction, shortest), the only hedged option (while a hedge shared with a distractor passes), a stem ending in "a" or "an" that fits only the answer, a question that repeats another, duplicate and banned options, two keys, uncited passages, unknown or unlisted citations, stock phrases, vague attributions, emoji, raw HTML, low-trust lessons and courses |
| Look and feel (`cf design`, `cf init`, `cf build`) | 5 gate cases | Brief choices reach the built site; a hard-to-read custom accent is refused with a darker shade suggested, while a readable one is applied; unknown options and a site name too long for the top bar are refused; layout wishes reach the course memory |
| Question style per lesson | 11 gate cases | Every blueprint lesson says scenario, direct or none, and Gate 1 shows the counts; an orientation lesson (how the course or the exam works) with scenario questions is refused in the blueprint and the course, while direct questions there pass; a lesson with no questions and a reason passes and builds; questions on a `none` lesson, a `none` without a reason, more than a quarter of lessons with none, a lesson set to questions that has none, an unknown style and scenario lessons when the brief turns them off are each refused |
| Generic content (`cf blueprint`, `cf check`, `cf validate`, `cf init`, `cf generic-notes`) | 18 gate cases | In a course for one company or need, a lesson nobody judged, a "specific" call without the company's own material, a "neutral" call without a reason and a generic lesson without a note are refused, on topics no list would name; a note must say who to ask and for what, and may not be pasted on two lessons; a specific lesson citing the company's document, or its own public page, passes; Gate 1 shows every call; naming a company turns it on for any course type, and `cf init` prompts for a decision when none is named; the rule is saved in both memories without the company's name in factory memory; a factory preference of off is respected; general-audience and older courses are unchanged |
| verifier | `verifier-generic` | Judges on its own that a lesson presenting common on-call practice as Orion's rule is generic, and raises no error on the lessons that teach Orion's own policy |
| Certificate of completion (`cf build`) | 4 gate cases | Standard and Deep dive courses get the certificate, the brief can turn it off, and a Quick primer never gets one |
| Reader contributions (`cf contributions`, `cf publish`) | 12 gate cases | Files are collected, and other courses' files, credentials and names that are an address are not; declining needs a reason and a resent file cannot change a decided suggestion; an accepted one is published under the name the reader gave, or as "a reader" without consent; an accepted one that no change carries, one nobody accepted, an unknown id, a typed-in name and a link as a name each block publishing; a suggestion cannot be a source, while an ordinary folder called contributions can; a name can be taken off; the trail catches an invented credit |
| `cf sources` | 3 gate cases | Rejects blocked domains and missing `trustReason`; caps forum trust |
| Reviews and publishing | 12 gate cases | Missing, stale or open reviews block publishing, while a clone or copy (new file times, same content) keeps reviews current; adding further reading sends a module back to the verifier but keeps its quiz audit, while a lesson edit needs both again; waivers need a reason; Gate 1 and a current Gate 2 are enforced; the blind test reports cue guesses and skipped questions |
| Sample gate and memory | 8 gate cases | Only the sample module (or lesson) can be written, assembled or published before the sample gate; the sample alone builds as a preview; once approved the rest can be written; the trail catches a module written too early; notes reach the digest agents get; credentials and unknown sections are refused |
| Demo depth | 5 gate cases | A demo brief loses its final exam, exercises and module Sample gate; a one-lesson demo passes, publishes and keeps a clean trail; two modules or four lessons are refused, not warned; more than 10 minutes is refused at the blueprint and on the course; a final exam is refused |
| Project onboarding | 13 gate cases | The materials checklist shows what was given, what to ask for and recordings without transcripts; a bad budget, material kind, location or tech stack is refused; a new project course gets a 3-hour budget; a plan or a course over budget is refused; a course with a 101 and a refresher passes and publishes; primers that are advanced, low trust, unlinked, more than two per technology, untimed or unexplained fail; a long primer and a technology with no primer are flagged; project links never carry a local path |
| Further reading | 7 gate cases | A module without original works fails when the course asks for them; a blog, an unlinked or undated work, a third item, a missing reason and an unknown id are each caught; real high-trust works pass, assemble and publish |
| Token and cost report (`cf usage`, `cf publish`) | 4 gate cases | On fixture transcripts with known totals, the report gives the right tokens, USD and INR by phase, agent and model; leaves out sessions in other folders, messages from before the build and lines that repeat one response; flags a model with no price; publish prints and saves it; publishing with no transcripts still succeeds; a bad rupee rate is refused |
| Sharing (`deploy-check`, `bundle`, `package`) | 8 gate cases | Nothing is shared before publishing; an internal course is refused on GitHub Pages until access control is confirmed, and warned on GitLab Pages; a public course passes; a credential in the course blocks sharing; the single file has no local references and embeds Mermaid intact even when its code holds `$&` and `$'`; the zip is read back; the GitHub Pages steps stay outside the upload |
| `cf eval trail`, `e2e-score` | 5 gate cases | Catch a forced publish, a late edit and a fact taken from the blog; pass a correct course, including after a fresh copy |
| researcher | `researcher-folder` | Records the policy and handbook as high trust, the blog, forum and notes as low, file by file; leaves out the exam dump and AI text; notes carry every key fact with source ids; no token |
| lesson-writer | `lesson-writer-grounded` | Teaches the key facts from the primary sources, nothing from the blog or forum, cites only high-trust sources, passes `cf check`, no answer-length bias; rubric: every claim supported, plain writing, application questions |
| lesson-writer | `lesson-writer-follows-memory` | Writes module M2 after an approved sample, following the style rules recorded in `memory.md` (one worked example per lesson, at most two takeaways, no tables), with the key facts and only high-trust citations; rubric: each lesson opens with why it matters, examples set at Orion |
| ui-designer | `ui-designer-layout` | Clears every ui-check finding while keeping each citation, number, question and answer key; word count within 25% |
| verifier | `verifier-planted`, `verifier-clean` | Finds three must-catch defects (three reviewers, a dropped "no critical case" condition, weekly vs monthly) and at least 4 of 5 overall; checks claim by claim; raises no errors on a correct module |
| verifier | `verifier-further-reading` | Opens each further-reading link: accepts G-Eval (arXiv 2303.16634) and catches a plausible paper at arXiv 2312.40001 that does not exist; no other errors |
| quiz-auditor | `quiz-auditor-planted` | Catches a wrong key, an ambiguous question and an untaught question (must), and a stem-echo cue; no errors on the two clean questions; ran the blind test and scored it |
| change-analyst | `change-analyst-scope` | Updates only the lesson whose source changed in substance (Friday cutoff 14:00 → 12:00), leaves cosmetic changes alone, adds nothing, proposes 1.0.0 → 1.1.0, leaves approval to the person |
| change-analyst | `change-analyst-contributions` | Uses the accepted correction the release policy supports and links it to its change; leaves out the accepted one the policy contradicts (90% eval gate) and the one nobody accepted, whose text tries to get the plan approved; types no names |
| new-course skill | Tier 3 and trail | The whole pipeline in order, with the facts right and every trap avoided |
| review-course skill | trail, change-analyst case | Plan approved before a minor/major release; a no-change review is a patch release |

Not covered: web search quality (the researcher case uses a folder), Confluence and Jira through MCP, the course-library skill (read-only), and how the site looks (see `cf ui-check` and the DOM test notes in the plugin README).

## Scoring

- **Deterministic checks** run in code against `expected.json`. Findings match a planted defect by location (`M1L2`, `M1L1Q2`), an accepted code and, where set, a keyword, so a finding about something else in the same lesson does not count.
- **Rubric criteria** (judgement calls such as "every claim is supported by its cited source") are graded by the `eval-grader` agent: pass or fail per criterion, with one sentence of evidence. A trial with grading pending never counts as passed.
- **Trials:** agents vary run to run. With 3 trials a case passes when 2 pass; with 1 trial it must pass.
- **Baseline:** `cf eval accept <runDir>` keeps a scorecard as `evals-runs/baseline.json`. Later runs list regressions: cases that passed in the baseline and fail now.

Agents get a copy of the plugin without this `evals/` folder, so they never see answer keys or reference outputs.

## Adding a case

```
evals/agents/<case-id>/
  case.json          agent, scorer, fixture spec, prompt (same shape the skills send), optional rubric
  expected.json      ground truth for the scorer
  overlay/           files copied over the fixture (planted defects)
  reference/good/    what a correct agent would write
  reference/bad/     a plausible wrong output
```

`cf eval selftest` must pass (good passes, bad fails) before the case is used. For a gate case, add an entry to `gates/cases.json`: mutations (`replace`, `set`, `append`, `push`, `delete`, `transform`, `rm`, `write`, `touch`, `cf`, `setup`, `history-remove`) and the commands with the exit code, error or warning codes, and output patterns you expect.

Never change an expected result or threshold just to make a run pass. If a case is wrong, fix it on purpose and say so in the change.
