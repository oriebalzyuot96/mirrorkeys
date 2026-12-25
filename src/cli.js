#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { RULES, check, openBrowser, storybookUrls, toMarkdown, toText } from './index.js';

const HELP = `mirrorkeys: press the keys on every widget, in LTR and in RTL.

Usage
  mirrorkeys <address or file> [more addresses]
  mirrorkeys --storybook <address>

Options
  --rtl-url <address>   Address of the RTL version, if the page has its own
  --only <ltr|rtl>      Check one direction
  --island              Also check each widget as an LTR part of an RTL page
  --open <selector>     Click this first, for example to open a calendar (repeatable)
  --storybook <address> Check the stories of a running Storybook
  --match <text>        Only stories whose name contains this text
  --ignore <rule>       Skip a rule (repeatable)
  --strict              Fail on warnings too
  --wait <ms>           Wait after the page has loaded
  --browser <path>      Browser to use. Default: Chrome, then Edge
  --headed              Show the browser window
  --format <name>       text, json or md. Default: text
  --out <file>          Write the report to a file
  --rules               List the rules
  -h, --help            Show this help
  -v, --version         Show the version

Exit codes
  0  no errors    1  errors found    2  the check could not run
`;

const stop = (message) => {
  console.error(`mirrorkeys: ${message}`);
  process.exit(2);
};

let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: {
      'rtl-url': { type: 'string' },
      only: { type: 'string' },
      island: { type: 'boolean' },
      open: { type: 'string', multiple: true },
      storybook: { type: 'string' },
      match: { type: 'string' },
      ignore: { type: 'string', multiple: true },
      strict: { type: 'boolean' },
      wait: { type: 'string' },
      browser: { type: 'string' },
      headed: { type: 'boolean' },
      format: { type: 'string', default: 'text' },
      out: { type: 'string' },
      rules: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  });
} catch (error) {
  stop(error.message);
}
const { values: o, positionals } = args;

if (o.version) {
  console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
  process.exit(0);
}
if (o.rules) {
  for (const [name, { level, about }] of Object.entries(RULES)) console.log(`${name.padEnd(18)} ${level.padEnd(8)} ${about}`);
  process.exit(0);
}
if (o.help || (!positionals.length && !o.storybook)) {
  console.log(HELP);
  process.exit(o.help ? 0 : 2);
}
if (!['text', 'json', 'md'].includes(o.format)) stop(`unknown format "${o.format}". Use text, json or md.`);
if (o.only && !['ltr', 'rtl'].includes(o.only)) stop('--only takes ltr or rtl.');
if (o.wait !== undefined && !/^\d+$/.test(o.wait)) stop('--wait takes a number of milliseconds.');
if (o['rtl-url'] && positionals.length !== 1) stop('--rtl-url works with one address at a time.');
for (const rule of o.ignore ?? []) if (!RULES[rule]) stop(`unknown rule "${rule}". See mirrorkeys --rules.`);

let browser;
try {
  const targets = positionals.map((url) => ({ url }));
  if (o.storybook) {
    const stories = await storybookUrls(o.storybook, { match: o.match });
    if (!stories.length) throw new Error('no story matches.');
    targets.push(...stories);
  }
  browser = await openBrowser({ browser: o.browser, headed: o.headed });
  const runs = [...(o.only ? [o.only] : ['ltr', 'rtl']), ...(o.island ? ['island'] : [])];
  const reports = [];
  for (const { url, name } of targets) {
    const report = await check(url, { runs, browserInstance: browser, rtlUrl: o['rtl-url'], open: o.open, ignore: o.ignore, wait: Number(o.wait ?? 0) });
    reports.push(name ? { name, ...report } : report);
  }
  // A page with nothing to test must not look like a pass.
  if (!reports.some((r) => r.widgets.length)) throw new Error('no widgets found, so nothing was checked. Try --wait, or --open for a widget that starts closed.');

  const color = o.format === 'text' && !o.out && process.stdout.isTTY && !process.env.NO_COLOR;
  const text = o.format === 'json' ? `${JSON.stringify(reports, null, 2)}\n` : o.format === 'md' ? toMarkdown(reports) : toText(reports, { color });
  if (o.out) writeFileSync(o.out, text);
  else process.stdout.write(text);
  process.exitCode = reports.some((r) => r.errors || (o.strict && r.warnings)) ? 1 : 0;
} catch (error) {
  console.error(`mirrorkeys: ${error.message}`);
  process.exitCode = 2;
} finally {
  await browser?.close();
}
