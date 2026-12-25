// Checks every built page and writes results.json and RESULTS.md.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { RULES, check, openBrowser } from '../src/index.js';

const here = new URL('./', import.meta.url);
const page = (name, query = '') => fileURLToPath(new URL(`dist/${name}.html`, here)).replace(/^/, 'file:///').replaceAll('\\', '/') + query;
const { dependencies } = JSON.parse(readFileSync(new URL('package.json', here), 'utf8'));
const LIBRARIES = {
  mui: ['MUI', '@mui/material', 'theme `direction` and the RTL style plugin'],
  antd: ['Ant Design', 'antd', '`ConfigProvider direction`'],
  radix: ['Radix UI', 'radix-ui', '`Direction.Provider`'],
  mantine: ['Mantine', '@mantine/core', '`DirectionProvider`'],
  'react-aria': ['React Aria', 'react-aria-components', '`I18nProvider`'],
};

const browserInstance = await openBrowser();
const results = [];
await Promise.all(Object.entries(LIBRARIES).map(async ([id, [name, pkg, setup]]) => {
  const options = { browserInstance, wait: 300 };
  const right = await check(page(id), { ...options, rtlUrl: page(id, '?dir=rtl') });
  const forgot = await check(page(id), { ...options, runs: ['rtl'], rtlUrl: page(id, '?dir=rtl&forgot') });
  results.push({ id, name, version: dependencies[pkg], setup, right, forgot });
}));
await browserInstance.close();
results.sort((a, b) => a.name.localeCompare(b.name));

const has = (widget, run, level) => widget.results[run]?.problems.some((p) => RULES[p.rule].level === level);
const cell = (report, run) => {
  const checked = report.widgets.filter((w) => w.results[run] && !w.results[run].skipped);
  const bad = checked.filter((w) => has(w, run, 'error'));
  return bad.length ? `${bad.length} of ${checked.length} wrong: ${bad.map((w) => w.kind).join(', ')}` : `${checked.length} of ${checked.length} right`;
};
const warnings = (r) => {
  const all = r.right.widgets.flatMap((w) => Object.values(w.results).flatMap((x) => x.problems.filter((p) => RULES[p.rule].level === 'warning').map((p) => `${w.kind}: \`${p.rule}\``)));
  return [...new Set(all)].join('<br>') || 'none';
};
const stays = (r) => r.forgot.widgets.filter((w) => w.results.rtl.direction === 'ltr').map((w) => w.kind).join(', ') || 'none';
const skipped = results.flatMap((r) => r.right.widgets.filter((w) => w.results.rtl?.skipped).map((w) => `- ${r.name}, ${w.kind}: ${w.results.rtl.skipped}.`));

const table = [
  '| Library | LTR | RTL, set up as its guide says | RTL, only `dir="rtl"` on the page | Widgets that stay LTR in that last case | Warnings |',
  '| --- | --- | --- | --- | --- | --- |',
  ...results.map((r) => `| ${r.name} ${r.version} | ${cell(r.right, 'ltr')} | ${cell(r.right, 'rtl')} | ${cell(r.forgot, 'rtl')} | ${stays(r)} | ${warnings(r)} |`),
].join('\n');
const date = new Date().toISOString().slice(0, 10);
writeFileSync(new URL('RESULTS.md', here), `# How five React libraries behave

Made by \`npm start\` in this folder on ${date}, in Chrome. Do not edit by hand.

${table}

**The middle columns are the point.** Set up as its guide says means: ${results.map((r) => `${r.name} with ${r.setup}`).join('; ')}. The next column is the common mistake: the page gets \`dir="rtl"\` and the library is not told.

A widget that stays LTR can still have the right keys, because the keys and the picture agree. It is just not mirrored.

Not checked:

${skipped.join('\n') || '- nothing was skipped.'}

## Limits

- One small page per library, with the widgets listed in \`src/\`. It says nothing about the rest of the library.
- Only what the tool can see: keys and focus. Not colours, layout or screen reader speech.
- The author of mirrorkeys also makes a component library, Pelagic UI. It is left out of this table on purpose.
`);
writeFileSync(new URL('results.json', here), `${JSON.stringify({ date, results: results.map(({ right, forgot, ...r }) => ({ ...r, right: right.widgets, forgot: forgot.widgets })) }, null, 2)}\n`);
console.log(table);
