// Question style per lesson: the factory decides, lesson by lesson, whether a lesson's check is
// scenario questions, direct questions or no questions at all. Keep in step with
// references/depth-and-types.md → Question style per lesson.

export const QUIZ_STYLES = ['scenario', 'direct', 'none'];

// Lessons that orient the learner (welcome, how the course or the exam works, before you start)
// have nothing to apply, so a scenario question there is contrived.
export const ORIENTATION = /\b(welcome|introduction to (this|the) (course|programme|program)|about this course|course (overview|map|roadmap)|how (this|the) [\w\s\-–]{0,30}?\b(course|exam|test|certification|assessment) works|how to (use|take|study with) this course|before you (start|begin)|start here|(exam|test|certification) (format|logistics|overview|policies|registration|day)|plan(ning)? your (prep|preparation|study)|study plan)\b/i;

export const isOrientation = (title) => ORIENTATION.test(String(title || ''));

// None is for lessons with nothing to check; at most a quarter of the lessons (and at least one is always allowed).
export const noneAllowed = (lessonCount) => Math.max(1, Math.floor(lessonCount / 4));

const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;

/**
 * lessons: [{ id, title, quizStyle, quizWhy, count }] where count is the planned (blueprint mcqs) or written (quiz length) number of questions.
 * opts: { assessments, requireStyle } — requireStyle is true for a blueprint (every lesson must say), false for a course built before v1.8.
 * Returns { errors, warnings } with { code, where, msg, fix }. Course-level codes: quiz-none-share.
 */
export function quizFitFindings(lessons, { assessments = {}, requireStyle = false } = {}) {
  const errors = [];
  const warnings = [];
  if (assessments.lessonMcqs === false) return { errors, warnings };
  let none = 0;
  for (const l of lessons) {
    const where = `lesson ${l.id || '?'}`;
    const style = l.quizStyle;
    if (style === undefined || style === null || style === '') {
      if (requireStyle) errors.push({ code: 'quiz-style', where, msg: 'no quizStyle: say whether this lesson gets scenario questions, direct questions or none', fix: 'Set quizStyle to "scenario", "direct" or "none" (see depth-and-types.md → Question style per lesson).' });
      continue;
    }
    if (!QUIZ_STYLES.includes(style)) {
      errors.push({ code: 'quiz-style', where, msg: `quizStyle "${style}" is not one of ${QUIZ_STYLES.join(', ')}`, fix: 'Use "scenario", "direct" or "none".' });
      continue;
    }
    if (style === 'none') {
      none++;
      if (l.count > 0) errors.push({ code: 'quiz-none-has-questions', where, msg: `quizStyle is "none" but the lesson has ${l.count} question${l.count === 1 ? '' : 's'}`, fix: 'Remove the questions, or change quizStyle to "direct" or "scenario".' });
      if (words(l.quizWhy) < 4) errors.push({ code: 'quiz-none-why', where, msg: 'a lesson with no questions needs quizWhy: one sentence on why there is nothing to check', fix: 'Add quizWhy, for example "Orientation only: how the course is laid out; nothing to apply yet".' });
      continue;
    }
    if (!(l.count > 0)) errors.push({ code: 'quiz-missing', where, msg: `quizStyle is "${style}" but the lesson has no questions`, fix: `Write the ${style} questions, or set quizStyle to "none" with a quizWhy.` });
    if (style === 'scenario' && assessments.scenarioQuestions === false) errors.push({ code: 'quiz-scenario-off', where, msg: 'the brief turns scenario questions off, but this lesson is set to scenario', fix: 'Set quizStyle to "direct" (or "none").' });
    if (style === 'scenario' && isOrientation(l.title)) errors.push({ code: 'quiz-style-fit', where, msg: `"${l.title}" is an orientation lesson: a scenario question here is contrived`, fix: 'Set quizStyle to "direct" for facts the learner must know (format, timing, pass mark), or "none" with a quizWhy.' });
  }
  const cap = noneAllowed(lessons.length);
  if (none > cap) errors.push({ code: 'quiz-none-share', where: 'course', msg: `${none} of ${lessons.length} lessons have no questions; at most ${cap} may`, fix: 'Keep "none" for lessons with nothing to check (orientation, logistics); give the others direct questions.' });
  return { errors, warnings };
}

// The blueprint decides each lesson's question style; a module lesson that leaves it out inherits it.
export function withQuizStyle(mod, planned) {
  const byId = new Map((planned?.lessons || []).map((l) => [l.id, l]));
  for (const l of mod?.lessons || []) {
    const p = byId.get(l.id);
    if (!p) continue;
    if (l.quizStyle === undefined && p.quizStyle !== undefined) l.quizStyle = p.quizStyle;
    if (l.quizWhy === undefined && p.quizWhy !== undefined) l.quizWhy = p.quizWhy;
  }
  return mod;
}

// Short label for blueprint.md and Gate 1: "3 scenario", "2 direct", "none: <why>"
export function quizLabel(l) {
  if (l.quizStyle === 'none') return `none${l.quizWhy ? `: ${l.quizWhy}` : ''}`;
  const n = l.mcqs ?? (l.quiz || []).length;
  return l.quizStyle ? `${n ?? ''} ${l.quizStyle}`.trim() : `${n ?? ''}`;
}
