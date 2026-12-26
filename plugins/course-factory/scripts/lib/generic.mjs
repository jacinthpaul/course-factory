// Generic-content notes: a course for one company, client or special need often teaches content that is true
// anywhere. The factory judges each lesson (its "scope") and a generic one carries a note saying so, worded for that
// lesson, with who to ask for the company's own version. The judgement is the agents'; this file checks that it was
// made, that it fits the lesson's sources and that every generic lesson has its own note. No topic list decides it.
// Limits live in references/quality-rules.json → genericNotes. Keep in step with references/writing.md → Generic content.

import { RULES } from './quality.mjs';
import { looksSecret } from './memory.mjs';

const G = RULES.genericNotes;
export const SCOPES = ['generic', 'mixed', 'specific', 'neutral'];
const words = (s) => (String(s || '').trim().match(/\S+/g) || []).length;
const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// Courses for one company, client or project get notes unless the brief says otherwise. Naming the company or need is
// enough; for any other brief the new-course skill reads the topic, outcome and notes and decides.
export const isCompanySpecific = (brief) => brief?.courseType === 'project' || brief?.governance?.clientData === true || !!String(brief?.genericNotes?.notSpecificTo || '').trim();

// What cf init and cf generic-notes write into brief.genericNotes. preference: 'on' | 'off' | null, from factory memory.
export function noteDefaults(brief, preference = null) {
  const given = brief.genericNotes || {};
  return {
    on: typeof given.on === 'boolean' ? given.on : isCompanySpecific(brief) && preference !== 'off',
    notSpecificTo: String(given.notSpecificTo || '').trim() || (brief.governance?.clientData ? 'client' : brief.courseType === 'project' ? 'project' : 'company'),
    ask: String(given.ask || '').trim() || G.defaultAsk,
  };
}

// Problems with the brief's own settings, as plain messages.
export function noteSettingErrors(gn) {
  if (gn === undefined || gn === null) return [];
  if (typeof gn !== 'object' || Array.isArray(gn)) return ['genericNotes must be an object, for example { "on": true, "notSpecificTo": "Contoso" }'];
  const errors = [];
  if (gn.on !== undefined && typeof gn.on !== 'boolean') errors.push('genericNotes.on must be true or false');
  for (const k of ['notSpecificTo', 'ask']) {
    if (gn[k] === undefined) continue;
    if (typeof gn[k] !== 'string') errors.push(`genericNotes.${k} must be text`);
    else if (gn[k].trim().length > G.maxNameChars) errors.push(`genericNotes.${k} is ${gn[k].trim().length} characters; at most ${G.maxNameChars} fit on the note`);
    else if (looksSecret(gn[k])) errors.push(`genericNotes.${k} looks like it contains a credential`);
  }
  return errors;
}

export const noteHeading = (gn, kind = G.defaultKind) => `${kind}, not ${gn?.notSpecificTo || 'company'}-specific`;

// The rule as it is written into memory. Both lines start with MEMORY_KEY so that a second run finds the first.
export const MEMORY_KEY = 'Generic content notes:';
export const courseRule = (gn) => `${MEMORY_KEY} judge every lesson, whatever its topic. Where the content is generic rather than ${gn.notSpecificTo}-specific, add a short note such as "${noteHeading(gn)}", worded for that content, that tells the learner what to ask ${gn.ask} for.`;
export const FACTORY_RULE = `${MEMORY_KEY} on for every course about a specific company, client or need. Judge each lesson; where the content is generic, add a note worded for it and say who to ask for the company's own version. (Change this line to "${MEMORY_KEY} off" to stop.)`;
const undated = (line) => line.replace(/^\d{4}-\d{2}-\d{2}:\s*/, '');
const isRule = (line) => undated(line).toLowerCase().startsWith(MEMORY_KEY.toLowerCase());
// The latest line wins, as for every memory rule.
export const latestRule = (lines) => { const l = (lines || []).filter(isRule).pop(); return l ? undated(l) : null; };
export function notePreference(preferences) {
  const line = latestRule(preferences);
  if (!line) return null;
  return /^generic content notes:\s*off\b/i.test(line) ? 'off' : 'on';
}

// The company's or team's own material: anything they supplied, or a web page marked "own": true (a public handbook).
export const isOwnSource = (s) => !!s && (s.kind === 'web' ? s.own === true : s.own !== false);

/**
 * The judgement itself, for blueprint lessons and written lessons alike.
 * lessons: [{ id, scope, scopeWhy, sources }]; sources: Map id → source record.
 */
export function scopeFindings(lessons, sources, gn) {
  const errors = [];
  if (gn?.on !== true) return errors;
  for (const l of lessons) {
    const where = `lesson ${l.id || '?'}`;
    if (!SCOPES.includes(l.scope)) {
      errors.push({ code: 'scope-missing', where, msg: l.scope ? `scope "${l.scope}" is not one of ${SCOPES.join(', ')}` : `no scope: say whether its content is generic or ${gn.notSpecificTo}-specific`, fix: 'Set "scope" to "generic", "mixed", "specific" or "neutral" (see writing.md → Generic content).' });
      continue;
    }
    if (['specific', 'mixed'].includes(l.scope) && !(l.sources || []).some((id) => isOwnSource(sources.get(id)))) {
      errors.push({ code: 'scope-unproven', where, msg: `scope is "${l.scope}", but none of its sources is the ${gn.notSpecificTo}'s own material`, fix: 'Set scope to "generic" and add a note, or cite the document that states the company\'s own version (a public page of theirs needs "own": true in its source record).' });
    }
    if (l.scope === 'neutral' && words(l.scopeWhy) < G.minWhyWords) {
      errors.push({ code: 'scope-why', where, msg: 'a neutral lesson needs scopeWhy: one sentence on why no company would do this differently', fix: 'Add scopeWhy, for example "Orientation only: how the course is laid out", or set scope to "generic" and add a note.' });
    }
  }
  return errors;
}

// Everything checked on a written course: note shapes always; the judgement and the notes when they are on.
export function genericFindings(course) {
  const errors = [];
  const gn = course.genericNotes || {};
  noteSettingErrors(course.genericNotes).forEach((msg) => errors.push({ code: 'generic-note-settings', where: 'course', msg, fix: 'Correct it in brief.json, or with cf generic-notes.' }));
  const lessons = (course.modules || []).flatMap((m) => m.lessons || []);
  errors.push(...scopeFindings(lessons, new Map((course.sources || []).map((s) => [s.id, s])), gn));
  const seen = new Map();
  for (const l of lessons) {
    const where = `lesson ${l.id || '?'}`;
    let notes = 0;
    (l.blocks || []).forEach((b, i) => {
      if (b?.type !== 'generic') return;
      notes++;
      const bw = `${where} block ${i + 1}`;
      if (!String(b.about || '').trim()) errors.push({ code: 'generic-note-shape', where: bw, msg: 'the note does not say which content is generic', fix: 'Set "about" to a short name for it, in the lesson\'s own words.' });
      if (b.kind !== undefined && (typeof b.kind !== 'string' || !b.kind.trim() || b.kind.length > G.maxKindChars)) errors.push({ code: 'generic-note-shape', where: bw, msg: `"kind" must be 1 to ${G.maxKindChars} characters`, fix: `Leave it out for "${G.defaultKind}", or use a short phrase such as "Vendor default".` });
      const n = words(b.ask);
      if (n < G.minAskWords || n > G.maxAskWords) errors.push({ code: 'generic-note-ask', where: bw, msg: `"ask" is ${n} words; one sentence of ${G.minAskWords} to ${G.maxAskWords} says who to ask and for what`, fix: `Start with "Ask ${gn.ask || G.defaultAsk} for" and name what this lesson leaves open.` });
      const key = norm(b.ask);
      if (key && seen.has(key)) errors.push({ code: 'generic-note-repeat', where: bw, msg: `the same note as ${seen.get(key)}`, fix: 'Word each note for its own content: what exactly may differ at this company?' });
      else if (key) seen.set(key, bw);
    });
    if (gn.on === true && ['generic', 'mixed'].includes(l.scope) && !notes) {
      errors.push({ code: 'generic-note-missing', where, msg: `its content is ${l.scope === 'mixed' ? 'partly ' : ''}generic, but no note says so`, fix: 'Add a block { "type": "generic", "about": "…", "ask": "…" } before the generic part, worded for this lesson.' });
    }
  }
  return errors;
}

// The blueprint makes the first call; a written lesson that leaves it out inherits it.
export function withScope(mod, planned) {
  const byId = new Map((planned?.lessons || []).map((l) => [l.id, l]));
  for (const l of mod?.lessons || []) {
    const p = byId.get(l.id);
    if (!p || l.scope !== undefined || p.scope === undefined) continue;
    l.scope = p.scope;
    if (l.scopeWhy === undefined && p.scopeWhy !== undefined) l.scopeWhy = p.scopeWhy;
  }
  return mod;
}
