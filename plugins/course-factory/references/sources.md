# Finding and recording sources

Researcher agents follow this. Record every source you use in `research/sources-<area>.json` (shape in `schemas.md`), and tag every claim in `research/notes-<area>.md` with its source id, like `[A2.S3]`.

**Reader contributions are leads, never sources.** A suggestion sent from a course's Suggest content page may point to a source: open that source, rate it like any other and cite it. `cf sources` and `cf validate` refuse a contribution file as a source.

## Where to look, by kind

| Kind | How | What to record |
|---|---|---|
| Web | WebSearch, then WebFetch the best pages. Prefer official docs, standards bodies, vendor guides, peer-reviewed papers, then established practitioners. Skip content farms, forums and brain-dump sites. | URL, title, publisher, page date if shown, `retrievedAt` today |
| Certification guide | Search the certifying body's own site for the exam guide or blueprint. | URL, exam name, guide version/date in `version`, domains and weights in notes |
| Folder / file | Glob the folder, Read the files. PDFs, Markdown, text and images read directly. For `.docx`, `.pptx`, `.xlsx`: convert first if a converter exists (`pandoc`, `markitdown`, `libreoffice --headless --convert-to pdf`); otherwise list the file in `gaps` and ask the user for a PDF or text export. | Absolute path (`kind: file`). Record a whole folder (`kind: folder`) only when every file you used from it deserves the same trust; a folder that mixes a policy, a blog and meeting notes is recorded file by file |
| Confluence | Use any connected Atlassian / Confluence MCP tools (search the named spaces or page trees, then fetch pages). If none are connected, say so in your report and continue with other sources. | Page URL, title, space, page version in `version`, last-modified date |
| Jira / ADO | Use connected MCP tools; read epics, decisions and recurring issue themes, not individual chatter. | Issue or filter URL, title |
| Meeting transcripts | Read `.vtt`, `.txt`, `.md` or converted `.docx`. Extract topics, decisions and open questions. | Path, meeting name and date, `trust: low` |

## Source hierarchy and trust

Go to the primary source. If a blog post summarises a paper or a vendor guide, read and cite the paper or the guide instead.

| Tier | What counts | `trust` |
|---|---|---|
| Primary | Official documentation by the owner of the thing documented; standards and specifications (ISO, IETF RFCs, W3C, NIST); official exam guides; peer-reviewed papers and well-cited preprints by identifiable authors; government and regulator publications; the vendor's own repository (mark `"official": true`); approved project documentation (Confluence pages owned by the team) | `high` |
| Reputable secondary | Established technical publications, books from known publishers, recognised experts' own sites, maintained community references (MDN, Wikipedia for orientation only), Jira decisions | `medium` |
| Weak | Forums, Q&A sites, social media, personal notes, meeting transcripts, undated or anonymous pages, SEO tutorial farms | `low` |
| Never | Exam dumps and "practice question" banks from other providers, AI chat transcripts, pages that read as AI-generated filler (no author, no date, generic headings, no specifics), paywalled summaries of other sources | do not record |

Rules:
- Every source needs a `trustReason`: one line on why it is authoritative for what it supports ("Anthropic's official docs for its eval tooling", "peer-reviewed, NeurIPS 2023 Datasets and Benchmarks"). `cf sources` rejects sources without one.
- `cf sources` caps trust by domain using `quality-rules.json` (for example Reddit and Quora at most `low`, Medium, YouTube, Stack Overflow and GitHub at most `medium`) and rejects blocked domains. A vendor's own docs or repo on a shared host may set `"official": true` to lift a `medium` cap; the verifier checks that claim.
- Key claims, meaning things learners will act on or be tested on, need a primary source, or two independent reputable sources that agree.
- Record `published` or `lastModified` when the page shows one. For tools, versions, prices, limits and policies, prefer sources from the last two years.
- Every lesson must cite at least one `high` source, and at least 60% of all citations in the course must point to `high` sources. `cf validate` blocks a course below that.

## Further reading (origins)

Each module ends with 1 or 2 original works: the paper, standard, specification, book chapter or white paper where its main idea was defined, by the people who did the work. They are for learners who want to go to the source, so they follow stricter rules than ordinary sources:

- Opened and confirmed by the researcher (title, authors, year at that link). Never from memory.
- `"role": "further-reading"`, `"trust": "high"`, `authors` (or `publisher` for a standard or official guide), `published` with at least the year, and a stable https link: DOI, arXiv abstract, ACL Anthology, the standards body's page or the publisher's page.
- The original itself, not a summary of it. Age does not matter, and further-reading sources are not flagged as old.
- Each item in the module has a one-sentence `why` (8 to 45 words) saying what the learner gets from reading it.

`cf check` blocks a module whose further reading is missing, over two items, weak, unlinked, missing its origin details or missing its reason, when `brief.assessments.furtherReading` is on (the default for new courses). The verifier opens each one.

Examples of good picks: "Beyond Accuracy: Behavioral Testing of NLP Models with CheckList" (Ribeiro et al., ACL 2020) for a module on test cases; RFC 2119 for a module on requirement keywords; the Google SRE book's "Release Engineering" chapter for a module on release processes.

## Primers (project onboarding)

Primers are 101 or refresher links for each technology in `brief.onboarding.techStack`, for new joiners who need the basics before the project-specific lessons make sense. They are optional for the learner and do not count against the course's time budget.

- Official first: the vendor's getting-started page or quickstart, then the vendor's own hands-on course, then a well-known free course. Opened and confirmed by the researcher, never from memory.
- `"role": "primer"`, trust high or medium (`"official": true` for the vendor's own page on a shared host), an https link, and in the blueprint a level (`101` or `refresher`), the time it takes and one sentence on why.
- Short: under an hour is ideal for a 101; `cf` flags anything over four hours. Link the chapter the project needs, not a whole curriculum.
- At most one 101 and one refresher per technology. `cf` names any technology in the stack that has no primer.

The brief's source order breaks ties: a source kind listed earlier outranks one listed later.

## Notes format

```markdown
# Area 2: Building the test set

## Key points
- Test sets should include edge and adversarial cases, not only happy paths [A2.S1][A2.S4].
- …

## Disagreements
- [A2.S2] recommends X; [A2.S5] recommends Y. Higher trust: A2.S2.

## Gaps
- No high-trust source on Z.

## Candidate terms for the glossary
- Golden set: …

## Further reading candidates
- A2.S7: Ribeiro et al. 2020, CheckList: the paper that introduced capability-based behavioural tests; shows how to build a test matrix.
```

Keep notes factual and compact. They are the only material lesson writers see besides the sources themselves.
