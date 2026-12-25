import { RULES } from './rules.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const title = (widget) => `${widget.kind}${widget.label ? ` "${widget.label}"` : ''}`;

// Group equal problems, so one fault found in both directions is shown once.
export function problemsOf(widget) {
  const grouped = new Map();
  for (const [run, { problems }] of Object.entries(widget.results)) {
    for (const { rule, message } of problems) {
      const key = `${rule}|${message}`;
      if (!grouped.has(key)) grouped.set(key, { rule, message, level: RULES[rule].level, runs: [] });
      grouped.get(key).runs.push(run);
    }
  }
  return [...grouped.values()];
}

export function summary(reports) {
  const total = (key) => reports.reduce((n, r) => n + r[key], 0);
  const widgets = reports.reduce((n, r) => n + r.widgets.length, 0);
  return { widgets, errors: total('errors'), warnings: total('warnings') };
}

export function toText(reports, { color = false } = {}) {
  const paint = (code, text) => (color ? `\u001b[${code}m${text}\u001b[0m` : text);
  const out = [];
  for (const report of reports) {
    const names = Object.fromEntries(report.runs.map((r) => [r.run, r.name]));
    out.push('', paint(1, report.name ?? report.url));
    for (const widget of report.widgets) {
      const problems = problemsOf(widget);
      const skipped = Object.entries(widget.results).filter(([, r]) => r.skipped);
      const mark = problems.some((p) => p.level === 'error') ? paint(31, 'x') : problems.length ? paint(33, '!') : skipped.length ? paint(2, '-') : paint(32, 'ok');
      out.push('', `  ${mark} ${paint(1, title(widget))}  ${paint(2, widget.selector)}`);
      for (const p of problems) {
        const where = p.runs.length === report.runs.length ? '' : ` ${p.runs.map((r) => names[r]).join(', ')} only:`;
        out.push(`      ${paint(p.level === 'error' ? 31 : 33, p.level)}${where} ${p.message}  ${paint(2, p.rule)}`);
        out.push(paint(2, `        fix: ${RULES[p.rule].fix}`));
      }
      if (widget.results.rtl?.direction === 'ltr') out.push(paint(2, '      note: this widget stays LTR when the page is RTL'));
      for (const [run, { skipped: why }] of skipped) out.push(paint(2, `      not checked in ${names[run]}: ${why}`));
    }
  }
  const { widgets, errors, warnings } = summary(reports);
  out.push('', `${plural(widgets, 'widget')}, ${plural(errors, 'error')}, ${plural(warnings, 'warning')}`, '');
  return out.join('\n');
}

const cell = (text) => text.replace(/\|/g, '\\|').replace(/</g, '&lt;');

export function toMarkdown(reports) {
  const { widgets, errors, warnings } = summary(reports);
  const out = ['## mirrorkeys', '', `${plural(widgets, 'widget')}, ${plural(errors, 'error')}, ${plural(warnings, 'warning')}`];
  for (const report of reports) {
    const names = Object.fromEntries(report.runs.map((r) => [r.run, r.name]));
    const rows = report.widgets.flatMap((w) => problemsOf(w).map((p) => `| ${cell(title(w))} | ${p.runs.map((r) => names[r]).join(', ')} | ${p.level} | ${cell(p.message)} | \`${p.rule}\` |`));
    out.push('', `### ${report.name ?? report.url}`, '');
    out.push(...(rows.length ? ['| Widget | Direction | Level | Problem | Rule |', '| --- | --- | --- | --- | --- |', ...rows] : ['No problems found.']));
  }
  return `${out.join('\n')}\n`;
}
