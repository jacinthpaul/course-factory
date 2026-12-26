// Presentation checks for the course site template. Warnings only: these never block a build.
// Each finding: { code, where, msg, fix }. Thresholds are deliberately simple so the ui-designer agent can act on them.

const words = (s) => (String(s || '').trim().match(/\S+/g) || []).length;
const paragraphs = (md) => String(md || '').split(/\n\s*\n/).filter((p) => p.trim() && !/^\s*([-*+]|\d+[.)]|\||#|```|>)/.test(p.trim()));

export const UI_LIMITS = {
  paragraphWords: 110,
  lessonTitleChars: 70,
  courseTitleChars: 60,
  moduleSummaryWords: 40,
  calloutWords: 70,
  exampleWords: 180,
  tableColumns: 5,
  tableCellWords: 35,
  listItems: 9,
  codeLines: 40,
  diagramNodes: 12,
  stemWords: 60,
  optionWords: 28,
  takeaways: [2, 4],
  glossaryWords: 45,
  wordsPerMinute: 200,
};

function tables(md) {
  const out = [];
  const lines = String(md || '').split('\n');
  for (let i = 0; i < lines.length - 1; i++) {
    if (lines[i].includes('|') && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])) {
      const cols = lines[i].trim().replace(/^\||\|$/g, '').split('|').length;
      const rows = [];
      let j = i + 2;
      while (j < lines.length && lines[j].includes('|') && lines[j].trim()) { rows.push(lines[j].trim().replace(/^\||\|$/g, '').split('|')); j++; }
      out.push({ cols, rows });
      i = j;
    }
  }
  return out;
}

function lists(md) {
  const out = [];
  let run = 0;
  for (const line of String(md || '').split('\n')) {
    if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) run++;
    else if (line.trim()) { if (run) out.push(run); run = 0; }
  }
  if (run) out.push(run);
  return out;
}

export function uiCheck(course) {
  const f = [];
  const L = UI_LIMITS;
  const add = (code, where, msg, fix) => f.push({ code, where, msg, fix });
  if ((course.title || '').length > L.courseTitleChars) add('title-long', 'course', `course title is ${course.title.length} characters; the top menu truncates after about ${L.courseTitleChars}`, 'Shorten the title; move detail into the subtitle.');
  for (const m of course.modules || []) {
    if (words(m.summary) > L.moduleSummaryWords) add('summary-long', m.id, `module summary is ${words(m.summary)} words; cards read best under ${L.moduleSummaryWords}`, 'Cut the summary to one or two short sentences.');
    for (const l of m.lessons || []) {
      const w = l.id;
      if ((l.title || '').length > L.lessonTitleChars) add('lesson-title-long', w, `lesson title is ${l.title.length} characters; it wraps to three lines in the sidebar`, 'Shorten the title.');
      const blocks = l.blocks || [];
      let textWords = 0; let visual = 0; let runText = 0; let maxRun = 0;
      blocks.forEach((b, i) => {
        const bw = `${w} block ${i + 1}`;
        if (b.type === 'text') {
          runText++; maxRun = Math.max(maxRun, runText);
          textWords += words(b.md);
          paragraphs(b.md).forEach((p, k) => {
            const n = words(p);
            if (n > L.paragraphWords) add('wall-of-text', bw, `paragraph ${k + 1} is ${n} words`, 'Split it, or turn a sequence or a set of options into a list or table.');
          });
          for (const t of tables(b.md)) {
            if (t.cols > L.tableColumns) add('table-wide', bw, `table has ${t.cols} columns; phones show about ${L.tableColumns}`, 'Drop or merge columns, or split into two tables.');
            const big = t.rows.flat().filter((c) => words(c) > L.tableCellWords).length;
            if (big) add('table-cell-long', bw, `${big} table cell(s) over ${L.tableCellWords} words`, 'Keep cells to a phrase; move explanation into the text.');
            visual++;
          }
          for (const n of lists(b.md)) if (n > L.listItems) add('list-long', bw, `list has ${n} items`, `Group it under subheadings or keep the ${L.listItems} that matter most.`);
          if (/^#{1,2}\s/m.test(b.md || '')) add('heading-level', bw, 'uses # or ## headings; lessons should use ### for sections', 'Change to ###.');
        } else if (b.type !== 'generic') { // a generic-content note is one line: it neither breaks a run of text nor counts as a visual
          runText = 0;
          visual++;
          if (b.type === 'callout') textWords += words(b.md);
          if (b.type === 'callout' && words(b.md) > L.calloutWords) add('callout-long', bw, `callout is ${words(b.md)} words`, 'Callouts are for one tip or warning: cut it or move the rest into the text.');
          if (b.type === 'example') { textWords += words(b.md); if (words(b.md) > L.exampleWords) add('example-long', bw, `example is ${words(b.md)} words`, 'Trim the example to the steps that make the point.'); }
          if (b.type === 'code' && String(b.code || '').split('\n').length > L.codeLines) add('code-long', bw, `code block has ${String(b.code).split('\n').length} lines`, 'Show only the lines that matter; describe the rest.');
          if (b.type === 'diagram') {
            if (!b.caption) add('diagram-caption', bw, 'diagram has no caption', 'Add a one-line caption saying what the diagram shows.');
            const nodes = new Set((String(b.mermaid || '').match(/\b[A-Za-z][\w]*(?=\s*[\[({>])/g) || []));
            if (nodes.size > L.diagramNodes) add('diagram-big', bw, `diagram has about ${nodes.size} nodes`, `Split it, or keep it under ${L.diagramNodes} nodes.`);
            if (/\bstyle\s|classDef|%%\{/.test(b.mermaid || '')) add('diagram-style', bw, 'diagram sets its own styles', 'Remove style and classDef lines so it follows the site theme.');
          }
        }
      });
      if (maxRun >= 4) add('no-break', w, `${maxRun} text blocks in a row with no example, callout, table or diagram`, 'Break the run with a worked example, a callout or a small table.');
      if (!visual && Number(l.minutes) >= 6) add('no-visual', w, 'no example, callout, table, code or diagram in the whole lesson', 'Add at least one worked example or callout.');
      // reading time + about a minute per question + half a minute per table, diagram or example
      const est = Math.max(1, Math.round(textWords / L.wordsPerMinute + (l.quiz || []).length + visual * 0.5));
      if (Number(l.minutes) && est && (est > Number(l.minutes) * 1.6 || est * 2.2 < Number(l.minutes))) add('minutes-off', w, `reading time looks like ${est} min but the lesson says ${l.minutes}`, 'Adjust the minutes or the length.');
      const kt = (l.keyTakeaways || []).length;
      if (kt && (kt < L.takeaways[0] || kt > L.takeaways[1])) add('takeaways', w, `${kt} key takeaways`, `Keep ${L.takeaways[0]}–${L.takeaways[1]}.`);
      if (!kt) add('takeaways-missing', w, 'no key takeaways', 'Add 2–4 key takeaways.');
      for (const q of l.quiz || []) {
        if (words(q.stem) > L.stemWords) add('stem-long', q.id, `question stem is ${words(q.stem)} words`, 'Tighten the scenario to what the question needs.');
        const long = (q.options || []).filter((o) => words(o.text) > L.optionWords).length;
        if (long) add('option-long', q.id, `${long} option(s) over ${L.optionWords} words`, 'Shorten options; keep them similar in length.');
      }
    }
  }
  for (const q of course.finalExam?.questions || []) {
    if (words(q.stem) > L.stemWords) add('stem-long', q.id, `question stem is ${words(q.stem)} words`, 'Tighten the scenario.');
  }
  for (const g of course.glossary || []) {
    if (words(g.definition) > L.glossaryWords) add('glossary-long', `glossary "${g.term}"`, `definition is ${words(g.definition)} words`, 'Keep definitions to one or two sentences (they also become flashcards).');
  }
  if (course.cheatSheet?.md && words(course.cheatSheet.md) > 450) add('cheatsheet-long', 'cheat sheet', `cheat sheet is ${words(course.cheatSheet.md)} words; it no longer fits one printed page`, 'Cut to the rules and checklists a learner pins up.');
  const byLesson = {};
  for (const x of f) { const k = x.where.split(' ')[0]; byLesson[k] = (byLesson[k] || 0) + 1; }
  return { findings: f, byTarget: byLesson };
}
