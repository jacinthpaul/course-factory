// Framework labels: in a client-specific course, a lesson that teaches a general framework (severity levels,
// support tiers, SWOT, OKRs …) says so, and says who to ask for the version this client really uses.
// The frameworks and the word limits live in references/quality-rules.json → frameworkLabels.
// Keep in step with references/writing.md → Framework labels.

import { RULES } from './quality.mjs';
import { looksSecret } from './memory.mjs';

const FL = RULES.frameworkLabels;
const words = (s) => (String(s || '').trim().match(/\S+/g) || []).length;
const plain = (s) => String(s || '').replace(new RegExp(RULES.citations.markerPattern, 'g'), ' ');
const CATALOG = FL.frameworks.map((f) => ({ name: f.name, together: !!f.together, res: f.patterns.map((p) => new RegExp(p, f.caseSensitive ? '' : 'i')) }));
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Courses about one client or one project get labels unless the brief says otherwise.
export const isClientSpecific = (brief) => brief?.courseType === 'project' || brief?.governance?.clientData === true;

// What cf init and cf labels write into brief.frameworkLabels. preference: 'on' | 'off' | null, from factory memory.
export function labelDefaults(brief, preference = null) {
  const given = brief.frameworkLabels || {};
  return {
    on: typeof given.on === 'boolean' ? given.on : isClientSpecific(brief) && preference !== 'off',
    notSpecificTo: String(given.notSpecificTo || '').trim() || (brief.governance?.clientData || brief.courseType !== 'project' ? 'client' : 'project'),
    ask: String(given.ask || '').trim() || FL.defaultAsk,
    also: (given.also || []).map((x) => String(x).trim()).filter(Boolean),
  };
}

// Problems with the brief's own settings, as plain messages.
export function labelSettingErrors(fl) {
  if (fl === undefined || fl === null) return [];
  if (typeof fl !== 'object' || Array.isArray(fl)) return ['frameworkLabels must be an object, for example { "on": true, "notSpecificTo": "Contoso" }'];
  const errors = [];
  if (fl.on !== undefined && typeof fl.on !== 'boolean') errors.push('frameworkLabels.on must be true or false');
  for (const k of ['notSpecificTo', 'ask']) {
    if (fl[k] === undefined) continue;
    if (typeof fl[k] !== 'string') errors.push(`frameworkLabels.${k} must be text`);
    else if (fl[k].trim().length > FL.maxNameChars) errors.push(`frameworkLabels.${k} is ${fl[k].trim().length} characters; at most ${FL.maxNameChars} fit on the label`);
    else if (looksSecret(fl[k])) errors.push(`frameworkLabels.${k} looks like it contains a credential`);
  }
  if (fl.also !== undefined && (!Array.isArray(fl.also) || fl.also.some((x) => typeof x !== 'string'))) errors.push('frameworkLabels.also must be a list of framework names');
  return errors;
}

export const labelText = (fl) => `Industry practice, not ${fl?.notSpecificTo || 'client'}-specific`;

// The rule as it is written into memory. Both lines start with MEMORY_KEY so that a second run finds the first.
export const MEMORY_KEY = 'Framework labels:';
export const courseRule = (fl) => `${MEMORY_KEY} wherever a lesson teaches a general framework (severity levels and SLAs, support tiers, SWOT, OKRs, SAFe PI, POC vs POV and the like), label it "${labelText(fl)}" and tell the learner what to ask ${fl.ask} for, such as the actual severity definitions and SLAs.`;
export const FACTORY_RULE = `${MEMORY_KEY} on for every client-specific course. A lesson that teaches a general framework is labelled "Industry practice, not <client>-specific" and says who to ask for the client's own version. (Change this line to "${MEMORY_KEY} off" to stop.)`;
const isRule = (line) => line.replace(/^\d{4}-\d{2}-\d{2}:\s*/, '').toLowerCase().startsWith(MEMORY_KEY.toLowerCase());
// The latest line wins, as for every memory rule.
export function labelPreference(preferences) {
  const line = (preferences || []).filter(isRule).pop();
  if (!line) return null;
  return /framework labels:\s*off\b/i.test(line) ? 'off' : 'on';
}
export const latestRule = (lines) => (lines || []).filter(isRule).pop()?.replace(/^\d{4}-\d{2}-\d{2}:\s*/, '') || null;

const hits = (f, text) => (f.together ? f.res.every((re) => re.test(text)) : f.res.some((re) => re.test(text)));
// A name written on a label or a clientSpecific entry covers a framework when it is its name or uses one of its terms.
const covers = (name, f) => String(name || '').trim().toLowerCase() === f.name.toLowerCase() || f.res.some((re) => re.test(String(name || '')));

/**
 * Frameworks a lesson teaches, as opposed to mentions once in passing: named in its title, a heading, a block title,
 * a takeaway or a question, or used in two or more passages. Returns [{ framework, where }].
 */
export function taughtFrameworks(lesson, also = []) {
  const catalog = [...CATALOG, ...also.map((name) => ({ name, together: false, res: [new RegExp(`(^|[^a-z0-9])${escRe(name)}($|[^a-z0-9])`, 'i')] }))];
  const strong = [['the title', lesson.title]];
  const passages = [];
  (lesson.blocks || []).forEach((b, i) => {
    if (b.type === 'practice') return;
    if (b.title) strong.push([`the title of block ${i + 1}`, b.title]);
    if (b.caption) passages.push(b.caption);
    if (b.type === 'diagram') passages.push(b.mermaid);
    for (const chunk of plain(b.md).split(/\n\s*\n/)) {
      const body = [];
      for (const line of chunk.split('\n')) if (/^\s*#{1,6}\s/.test(line)) strong.push([`a heading in block ${i + 1}`, line]); else body.push(line);
      if (body.join('').trim()) passages.push(body.join('\n'));
    }
  });
  (lesson.keyTakeaways || []).forEach((t) => strong.push(['a key takeaway', plain(t)]));
  (lesson.quiz || []).forEach((q) => strong.push([`question ${q.id}`, [q.stem, ...(q.options || []).filter((o) => o?.correct).map((o) => o.text)].join('\n')]));
  const out = [];
  for (const f of catalog) {
    const s = strong.find(([, text]) => hits(f, String(text || '')));
    const n = passages.filter((p) => hits(f, String(p || ''))).length;
    if (s) out.push({ framework: f, where: s[0] });
    else if (n >= FL.minPassages) out.push({ framework: f, where: `${n} passages` });
  }
  return out;
}

// Findings for a course: the shape of every label, and (when labels are on) a label for every general framework taught.
export function frameworkFindings(course) {
  const errors = [];
  const fl = course.frameworkLabels || {};
  labelSettingErrors(course.frameworkLabels).forEach((msg) => errors.push({ code: 'framework-label-settings', where: 'course', msg, fix: 'Correct it in brief.json, or with cf labels.' }));
  const sources = new Map((course.sources || []).map((s) => [s.id, s]));
  for (const m of course.modules || []) for (const l of m.lessons || []) {
    const where = `lesson ${l.id || '?'}`;
    const labels = [];
    (l.blocks || []).forEach((b, i) => {
      if (b?.type !== 'practice') return;
      labels.push(b);
      const bw = `${where} block ${i + 1}`;
      if (!String(b.framework || '').trim()) errors.push({ code: 'framework-label-shape', where: bw, msg: 'the label does not name its framework', fix: 'Set "framework", for example "Severity levels and SLAs".' });
      const n = words(b.ask);
      if (n < FL.minAskWords || n > FL.maxAskWords) errors.push({ code: 'framework-label-ask', where: bw, msg: `"ask" is ${n} words; one sentence of ${FL.minAskWords} to ${FL.maxAskWords} says who to ask and for what`, fix: `For example "Ask ${fl.ask || FL.defaultAsk} for the client's actual severity definitions and SLAs."` });
    });
    const own = Array.isArray(l.clientSpecific) ? l.clientSpecific : [];
    for (const c of own) {
      const src = sources.get(c?.source);
      if (!String(c?.framework || '').trim() || !src || !(l.sources || []).includes(c.source) || src.kind === 'web') {
        errors.push({ code: 'framework-client-source', where, msg: `clientSpecific "${c?.framework || '?'}" needs one of the lesson's own sources that is the client's or the team's document, not a web page (it has ${c?.source || 'none'})`, fix: 'Name the source that states the client\'s own version, or remove the entry and add a label.' });
      }
    }
    if (fl.on !== true) continue;
    for (const { framework: f, where: at } of taughtFrameworks(l, Array.isArray(fl.also) ? fl.also : [])) {
      if (labels.some((b) => covers(b.framework, f)) || own.some((c) => covers(c?.framework, f))) continue;
      errors.push({ code: 'framework-label', where, msg: `teaches "${f.name}" (${at}) without the label "${labelText(fl)}"`, fix: `Add a block { "type": "practice", "framework": "${f.name}", "ask": "Ask ${fl.ask || FL.defaultAsk} for …" } before it. If the lesson teaches the client's own version, list it in the lesson's "clientSpecific" with the client's document as its source.` });
    }
  }
  return errors;
}
