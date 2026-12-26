// Quality gates: answer cues, AI-slop phrasing, claim-level citations and source quality.
// Rules and thresholds live in references/quality-rules.json. Findings use the same shape as validate.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RULES_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'references', 'quality-rules.json');
export const RULES = JSON.parse(fs.readFileSync(RULES_FILE, 'utf8'));

const TRUST_RANK = { low: 0, medium: 1, high: 2 };
const MARKER = new RegExp(RULES.citations.markerPattern, 'g');
const HAS_MARKER = new RegExp(RULES.citations.markerPattern);
const words = (s) => (String(s || '').replace(MARKER, ' ').trim().match(/\S+/g) || []).length;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const phraseRe = (p) => new RegExp(`(^|[^a-z])${esc(p.toLowerCase()).replace(/'/g, "['’]")}($|[^a-z])`, 'i');
const ERROR_PHRASES = RULES.slop.errorPhrases.map((p) => [p, phraseRe(p)]);
const WARN_WORDS = RULES.slop.warnWords.map((p) => [p, new RegExp(`\\b${esc(p)}\\b`, 'gi')]);
const VAGUE = RULES.slop.vagueAttributions.map((p) => [p, phraseRe(p)]);
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;
const ABSOLUTE = new RegExp(`\\b(${RULES.answerCues.absoluteWords.join('|')})\\b`, 'i');
const HEDGE = new RegExp(`(^|[^a-z])(${(RULES.answerCues.hedgeWords || []).map(esc).join('|')})($|[^a-z])`, 'i');
// a sentence-completion stem that ends in "a" or "an" (optionally followed by a blank or an ellipsis)
const STEM_ARTICLE = /(?:^|\s)(a|an)\s*(?:_+|\.\.\.|…)?\s*[:.]?\s*$/i;
const startsWithVowel = (s) => /^[aeiou]/i.test(String(s || '').replace(MARKER, '').replace(/^[^a-z0-9]+/i, ''));
const STOP = new Set('about above after again against because before being below between both could does doing during each from further having here into itself just more most other over same should some such than that their them then there these they this those through under until very what when where which while with would your their team model answer option which following'.split(' '));

export function citationIds(text) {
  const out = [];
  String(text || '').replace(MARKER, (m, id) => { out.push(id); return m; });
  return out;
}

function hostOf(url) {
  try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; }
}
function domainRule(host, table) {
  if (!host) return null;
  for (const d of Object.keys(table)) if (host === d || host.endsWith('.' + d)) return table[d];
  return null;
}
export function isBlocked(url) {
  const h = hostOf(url);
  return !!h && RULES.sources.blockedDomains.some((d) => h === d || h.endsWith('.' + d));
}
export function trustCap(src) {
  const cap = domainRule(hostOf(src.location || ''), RULES.sources.maxTrustByDomain);
  if (!cap) return null;
  if (src.official === true && cap === 'medium') return null; // e.g. a vendor's own GitHub repo or docs on a shared host
  return cap;
}

// Chunks of a markdown block separated by blank lines.
function chunks(md) { return String(md || '').split(/\n\s*\n/).map((c) => c.trim()).filter(Boolean); }

function contentWords(s) {
  return new Set((String(s || '').toLowerCase().match(/[a-z][a-z-]{4,}/g) || []).filter((w) => !STOP.has(w)));
}

function answerCues(q, where, out, tally) {
  const opts = q.options || [];
  const ci = opts.findIndex((o) => o && o.correct === true);
  if (ci < 0 || opts.length < 3) return;
  const len = opts.map((o) => String(o.text || '').replace(MARKER, '').trim().length);
  const c = len[ci];
  const d = len.filter((_, i) => i !== ci);
  const maxD = Math.max(...d);
  const minD = Math.min(...d);
  const R = RULES.answerCues;
  tally.n++;
  if (c > maxD) tally.longest++;
  if (c < minD) tally.shortest++;
  if (c > maxD * R.lengthRatio && c - maxD >= R.lengthMinGapChars) {
    out.errors.push({ code: 'cue-length', where, msg: `the correct option (${c} chars) is clearly longer than every distractor (longest ${maxD})`, fix: 'Shorten the correct option or lengthen distractors so all options are similar; a learner should not be able to pick the longest.' });
  }
  const norm = opts.map((o) => String(o.text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());
  if (new Set(norm).size !== norm.length) out.errors.push({ code: 'cue-duplicate', where, msg: 'two options say the same thing', fix: 'Rewrite one of them.' });
  const absD = opts.filter((o, i) => i !== ci && ABSOLUTE.test(o.text || '')).length;
  if (absD >= 2 && !ABSOLUTE.test(opts[ci].text || '')) {
    out.warnings.push({ code: 'cue-absolute', where, msg: 'distractors use absolute words (always, never, only…) and the correct option does not', fix: 'Remove absolutes from distractors or use them in the correct option too.' });
    tally.absolute++;
  }
  const stemW = contentWords(q.stem);
  const ov = opts.map((o) => [...contentWords(o.text)].filter((w) => stemW.has(w)).length);
  if (ov[ci] >= 2 && ov.every((n, i) => i === ci || ov[ci] - n >= 2)) out.warnings.push({ code: 'cue-overlap', where, msg: 'the correct option repeats the stem\'s wording much more than the distractors', fix: 'Reword so the answer cannot be matched to the stem by words alone.' });
  if (HEDGE.test(opts[ci].text || '') && opts.every((o, i) => i === ci || !HEDGE.test(o.text || ''))) {
    out.errors.push({ code: 'cue-qualifier', where, msg: 'the correct option is the only hedged one (usually, often, may…); test-wise learners pick the qualified option', fix: 'Hedge a distractor too, or state the correct option without the qualifier if the source allows it.' });
  }
  const art = String(q.stem || '').replace(MARKER, '').match(STEM_ARTICLE);
  if (art) {
    const wantVowel = art[1].toLowerCase() === 'an';
    const fits = opts.map((o) => startsWithVowel(o.text) === wantVowel);
    if (fits[ci] && fits.some((f, i) => i !== ci && !f)) out.errors.push({ code: 'cue-article', where, msg: `the stem ends in "${art[1]}", which only fits some options, including the correct one`, fix: 'End the stem before the article and put "a" or "an" at the start of each option.' });
  }
  for (const o of opts) if (/\boption [a-e]\b|\(([a-e])\)|\banswer [a-e]\b/i.test(o.why || '')) { out.warnings.push({ code: 'why-letter', where, msg: 'an explanation refers to an option by letter, but options are shuffled on screen', fix: 'Refer to the option by its words.' }); break; }
}

function stemWords(s) {
  return new Set(String(s || '').replace(MARKER, ' ').toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) || []);
}
function repeatScan(questions, out) {
  const R = RULES.answerCues;
  const sim = R.repeatSimilarity ?? 0.8;
  const minW = R.repeatMinWords ?? 5;
  const ws = questions.map((q) => stemWords(q.stem));
  for (let i = 0; i < questions.length; i++) {
    if (ws[i].size < minW) continue;
    for (let j = 0; j < i; j++) {
      if (ws[j].size < minW) continue;
      let both = 0;
      for (const w of ws[i]) if (ws[j].has(w)) both++;
      const jac = both / (ws[i].size + ws[j].size - both);
      if (jac >= sim) {
        out.errors.push({ code: 'question-repeat', where: questions[i].id, msg: `repeats ${questions[j].id} (${Math.round(100 * jac)}% of the stem's words are the same)`, fix: 'Ask about the idea in a new scenario, so the learner has to apply it rather than recall the earlier question.' });
        break;
      }
    }
  }
}

function slopScan(text, where, out, acc) {
  const t = String(text || '');
  if (!t.trim()) return;
  const plain = t.replace(MARKER, '');
  acc.words += words(plain);
  acc.dashes += (plain.match(/—/g) || []).length;
  for (const [p, re] of ERROR_PHRASES) if (re.test(plain)) out.errors.push({ code: 'slop-phrase', where, msg: `uses the stock phrase "${p}"`, fix: 'Say the specific thing plainly, or cut the sentence.' });
  for (const [p, re] of WARN_WORDS) { const n = (plain.match(re) || []).length; if (n) acc.warn[p] = (acc.warn[p] || 0) + n; }
  if (EMOJI.test(plain)) out.errors.push({ code: 'slop-emoji', where, msg: 'contains emoji', fix: 'Remove emoji.' });
  if (/!(\s|$)/.test(plain.replace(/`[^`]*`/g, ''))) out.warnings.push({ code: 'slop-exclaim', where, msg: 'uses an exclamation mark', fix: 'Use a full stop.' });
  for (const sentence of t.split(/(?<=[.!?])\s+/)) {
    for (const [p, re] of VAGUE) {
      if (re.test(sentence) && !HAS_MARKER.test(sentence)) out.errors.push({ code: 'vague-attribution', where, msg: `"${p}" without a citation in the same sentence`, fix: 'Name and cite the study or source, or cut the claim.' });
    }
  }
  const first = plain.trim().toLowerCase();
  for (const o of RULES.slop.fillerOpeners) if (first.startsWith(o)) { out.warnings.push({ code: 'slop-opener', where, msg: `opens with "${o}…"`, fix: 'Start with the point.' }); break; }
}

const IS_LIST_OR_TABLE = /^\s*([-*+]|\d+[.)]|\|)/;
function citationScan(md, where, lessonSources, sources, out, acc) {
  let prev = '';
  for (const ch of chunks(md)) {
    if (/^#{1,6}\s/.test(ch)) { prev = ''; continue; }
    const ids = citationIds(ch);
    // a list or table introduced by a cited sentence ending in a colon counts as cited
    const introduced = IS_LIST_OR_TABLE.test(ch) && /:\s*$/.test(prev) && citationIds(prev).length > 0;
    prev = ch;
    acc.cites.push(...ids);
    for (const id of ids) {
      if (!sources.has(id)) out.errors.push({ code: 'citation-unknown', where, msg: `cites unknown source ${id}`, fix: 'Use an id from research/sources.json.' });
      else if (!lessonSources.has(id)) out.errors.push({ code: 'citation-not-in-lesson', where, msg: `cites ${id}, which is not in the lesson's sources list`, fix: `Add ${id} to the lesson's "sources" or cite a listed source.` });
    }
    if (!ids.length && !introduced && words(ch) >= RULES.citations.minWordsForCitation) {
      const preview = ch.replace(/\s+/g, ' ').slice(0, 70);
      out.errors.push({ code: 'uncited', where, msg: `passage has no citation: "${preview}…"`, fix: 'Add [^SOURCE-ID] after the claim, using a source that supports it; cut the passage if none does.' });
    }
  }
}

// Returns { errors, warnings, stats } to merge into validateCourse.
export function qualityChecks(course) {
  const out = { errors: [], warnings: [] };
  const sources = new Map((course.sources || []).map((s) => [s.id, s]));
  const tally = { n: 0, longest: 0, shortest: 0, absolute: 0 };
  const acc = { words: 0, dashes: 0, warn: {}, cites: [] };

  // sources
  for (const s of sources.values()) {
    const w = s.id;
    if (isBlocked(s.location)) out.errors.push({ code: 'source-blocked', where: w, msg: `${hostOf(s.location)} is on the blocked list (exam dumps or AI chat transcripts)`, fix: 'Remove the source and everything that rests on it.' });
    const cap = trustCap(s);
    if (cap && TRUST_RANK[s.trust] > TRUST_RANK[cap]) out.errors.push({ code: 'source-trust-cap', where: w, msg: `marked ${s.trust} trust, but ${hostOf(s.location)} sources are at most ${cap}`, fix: `Set trust to ${cap}, or replace it with a primary source.` });
    if (RULES.sources.requireTrustReason && !String(s.trustReason || '').trim()) out.errors.push({ code: 'source-trust-reason', where: w, msg: 'has no trustReason', fix: 'Say why this source is authoritative for what it supports (e.g. "official exam guide", "peer-reviewed, NeurIPS 2023").' });
    if (s.kind === 'web' && !s.publisher) out.warnings.push({ code: 'source-publisher', where: w, msg: 'web source has no publisher', fix: 'Record who published it.' });
    const date = s.published || s.lastModified;
    if (date && /^\d{4}/.test(date) && course.courseType !== 'project' && s.role !== 'further-reading') {
      const age = new Date().getFullYear() - Number(date.slice(0, 4));
      if (age > RULES.sources.oldSourceYears) out.warnings.push({ code: 'source-old', where: w, msg: `dated ${date} (${age} years old)`, fix: 'Check that it is still current, or find a newer source.' });
    }
  }

  // lessons
  for (const m of course.modules || []) {
    if (m.summary) slopScan(m.summary, `${m.id} summary`, out, acc);
    for (const l of m.lessons || []) {
      const ls = new Set(l.sources || []);
      if ((l.sources || []).length && !(l.sources || []).some((id) => sources.get(id)?.trust === 'high')) {
        out.errors.push({ code: 'lesson-no-high-trust', where: l.id, msg: 'cites no high-trust source', fix: 'Ground the lesson in at least one primary, authoritative source.' });
      }
      const citedHere = new Set();
      (l.blocks || []).forEach((b, i) => {
        const where = `${l.id} block ${i + 1}`;
        if (['text', 'callout', 'example'].includes(b.type)) {
          slopScan(b.md, where, out, acc);
          if (b.title) slopScan(b.title, where, out, acc);
          const before = acc.cites.length;
          citationScan(b.md, where, ls, sources, out, acc);
          acc.cites.slice(before).forEach((id) => citedHere.add(id));
        } else if (b.type === 'practice') slopScan(b.ask, where, out, acc); // the label states no fact, so it needs no citation
        else if (b.caption) slopScan(b.caption, where, out, acc);
      });
      (l.keyTakeaways || []).forEach((t) => slopScan(t, `${l.id} takeaways`, out, acc));
      for (const id of ls) if (!citedHere.has(id)) out.warnings.push({ code: 'source-uncited-in-lesson', where: l.id, msg: `lists ${id} but never cites it in the text`, fix: 'Cite it where it supports a claim, or remove it from the lesson sources.' });
      for (const q of l.quiz || []) {
        answerCues(q, q.id, out, tally);
        slopScan(q.stem, q.id, out, acc);
        (q.options || []).forEach((o) => { slopScan(o.text, q.id, out, acc); slopScan(o.why, q.id, out, acc); });
      }
    }
  }
  // repeated questions: a question (often a final-exam one) that copies another is answered from memory, not understanding
  const allQs = [];
  for (const m of course.modules || []) for (const l of m.lessons || []) for (const q of l.quiz || []) allQs.push(q);
  for (const q of course.finalExam?.questions || []) allQs.push(q);
  repeatScan(allQs, out);
  for (const q of course.finalExam?.questions || []) {
    answerCues(q, q.id, out, tally);
    slopScan(q.stem, q.id, out, acc);
    (q.options || []).forEach((o) => { slopScan(o.text, q.id, out, acc); slopScan(o.why, q.id, out, acc); });
  }
  for (const g of course.glossary || []) slopScan(g.definition, `glossary "${g.term}"`, out, acc);
  if (course.cheatSheet?.md) slopScan(course.cheatSheet.md, 'cheat sheet', out, acc);
  if (course.capstone?.md) slopScan(course.capstone.md, 'capstone', out, acc);

  // further reading: 1-2 original works per module, each a real, high-trust source with authors, a year and a reason to read it
  const FR = RULES.furtherReading || { min: 1, max: 2, minWhyWords: 8, maxWhyWords: 45, requireTrust: 'high' };
  const frOn = !!course.assessments?.furtherReading;
  for (const m of course.modules || []) {
    const list = Array.isArray(m.furtherReading) ? m.furtherReading : [];
    if (!frOn && !list.length) continue;
    const w = `${m.id} further reading`;
    if (frOn && list.length < FR.min) out.errors.push({ code: 'reading-missing', where: w, msg: `has ${list.length} further-reading items; each module needs ${FR.min}-${FR.max}`, fix: 'Add the original paper, standard, white paper or book this module builds on, from the research sources.' });
    if (list.length > FR.max) out.errors.push({ code: 'reading-count', where: w, msg: `has ${list.length} further-reading items; at most ${FR.max}`, fix: 'Keep the one or two most original works.' });
    const seen = new Set();
    list.forEach((r, i) => {
      const wi = `${w} ${i + 1}`;
      const s = sources.get(r.source);
      if (seen.has(r.source)) out.errors.push({ code: 'reading-duplicate', where: wi, msg: `${r.source} is listed twice`, fix: 'List each work once.' });
      seen.add(r.source);
      if (!s) { out.errors.push({ code: 'reading-unknown', where: wi, msg: `source ${r.source || '(none)'} is not in the source list`, fix: 'Record the work as a source first (role "further-reading"), then point to its id.' }); return; }
      if (TRUST_RANK[s.trust] < TRUST_RANK[FR.requireTrust]) out.errors.push({ code: 'reading-trust', where: wi, msg: `${s.id} is ${s.trust} trust; further reading must be ${FR.requireTrust} trust (an original or primary work)`, fix: 'Point to the original paper, standard or official publication instead of a summary.' });
      if (!/^https?:\/\//i.test(String(s.location || ''))) out.errors.push({ code: 'reading-link', where: wi, msg: `${s.id} has no web link learners can open`, fix: 'Use the publisher, DOI (https://doi.org/...), arXiv or official URL.' });
      if (!/^\d{4}/.test(String(s.published || ''))) out.errors.push({ code: 'reading-meta', where: wi, msg: `${s.id} has no publication year`, fix: 'Record "published" (at least the year) from the work itself.' });
      if (!String(s.authors || s.publisher || '').trim()) out.errors.push({ code: 'reading-meta', where: wi, msg: `${s.id} names no authors or publisher`, fix: 'Record the authors as they appear on the work.' });
      const ww = (String(r.why || '').match(/\S+/g) || []).length;
      if (ww < FR.minWhyWords) out.errors.push({ code: 'reading-why', where: wi, msg: `the reason to read ${s.id} is missing or too short (${ww} words)`, fix: 'One sentence: what the work is and what the learner gets from reading it.' });
      else if (ww > FR.maxWhyWords) out.warnings.push({ code: 'reading-why', where: wi, msg: `the reason to read ${s.id} runs to ${ww} words`, fix: 'Keep it to one sentence.' });
    });
  }

  // course-level
  const R = RULES.answerCues;
  if (tally.n >= R.minQuestionsForShareChecks) {
    const sl = tally.longest / tally.n;
    if (sl > R.maxShareCorrectLongest) out.errors.push({ code: 'cue-length-share', where: 'questions', msg: `the correct option is the longest in ${tally.longest} of ${tally.n} questions (${Math.round(100 * sl)}%; chance is about 25%)`, fix: 'Rebalance option lengths so the longest option is correct no more often than chance.' });
    const ss = tally.shortest / tally.n;
    if (ss > R.maxShareCorrectShortest) out.errors.push({ code: 'cue-short-share', where: 'questions', msg: `the correct option is the shortest in ${tally.shortest} of ${tally.n} questions (${Math.round(100 * ss)}%; chance is about 25%)`, fix: 'Rebalance option lengths: the correct option should be longest, shortest or in between about as often as chance.' });
  }
  if (acc.words) {
    const per = (n) => (1000 * n) / acc.words;
    if (per(acc.dashes) > RULES.slop.emDashesPer1000) out.warnings.push({ code: 'slop-dashes', where: 'course', msg: `${acc.dashes} em dashes in ${acc.words} words`, fix: 'Use full stops, commas or colons instead of most em dashes.' });
    for (const [w, n] of Object.entries(acc.warn)) if (per(n) > RULES.slop.warnWordsPer1000) out.warnings.push({ code: 'slop-word', where: 'course', msg: `"${w}" appears ${n} times`, fix: 'Use plainer, more specific words.' });
  }
  if (acc.cites.length) {
    const high = acc.cites.filter((id) => sources.get(id)?.trust === 'high').length;
    const share = high / acc.cites.length;
    const C = RULES.citations;
    if (share < C.minHighTrustCitationShare) out.errors.push({ code: 'high-trust-share', where: 'course', msg: `only ${Math.round(100 * share)}% of citations point to high-trust sources (minimum ${Math.round(100 * C.minHighTrustCitationShare)}%)`, fix: 'Replace medium- and low-trust support with primary sources.' });
    else if (share < C.warnHighTrustCitationShare) out.warnings.push({ code: 'high-trust-share', where: 'course', msg: `${Math.round(100 * share)}% of citations point to high-trust sources`, fix: 'Aim for 75% or more.' });
  }
  return {
    ...out,
    stats: {
      questions: tally.n,
      correctIsLongest: tally.n ? `${tally.longest}/${tally.n}` : '0/0',
      correctIsShortest: tally.n ? `${tally.shortest}/${tally.n}` : '0/0',
      citations: acc.cites.length,
      highTrustCitationShare: acc.cites.length ? Math.round((100 * acc.cites.filter((id) => sources.get(id)?.trust === 'high').length) / acc.cites.length) : null,
      words: acc.words,
    },
  };
}
