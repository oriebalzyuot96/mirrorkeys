import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { check, openBrowser, storybookUrls, toText } from '../src/index.js';

const example = (name) => fileURLToPath(new URL(`../examples/${name}.html`, import.meta.url));
const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const run = (...args) => new Promise((done) => execFile(process.execPath, [cli, ...args], (error, stdout, stderr) => done({ code: error?.code ?? 0, stdout, stderr })));

let browserInstance;
before(async () => { browserInstance = await openBrowser(); });
after(() => browserInstance?.close());

const page = (body, script = '') => `data:text/html,${encodeURIComponent(`<!doctype html><meta charset="utf-8"><title>t</title><style>[role=tablist],[role=toolbar],[role=radiogroup]{display:flex;gap:4px}</style>${body}<script>${script}</script>`)}`;
const tabs = (n = 4) => `<div><div id="w" role="tablist">${Array.from({ length: n }, (_, i) => `<button role="tab" tabindex="${i ? -1 : 0}">Tab${i}</button>`).join('')}</div></div>`;
// Moves by `step(event, list)`: 1 is the next item, -1 the one before.
const keys = (step, wrap = true) => `const w=document.getElementById('w'),b=[...w.querySelectorAll('button')];
w.addEventListener('keydown',e=>{if(e.altKey||e.metaKey)return;const d=(${step})(e,w);let to=b.indexOf(document.activeElement)+d;
if(e.key==='Home')to=0;else if(e.key==='End')to=b.length-1;else if(!d)return;
to=${wrap ? '(to+b.length)%b.length' : 'Math.max(0,Math.min(b.length-1,to))'};b[to].focus()})`;
const byWidget = "(e,w)=>{const r=getComputedStyle(w).direction==='rtl';return e.key===(r?'ArrowLeft':'ArrowRight')?1:e.key===(r?'ArrowRight':'ArrowLeft')?-1:0}";
const byPage = "(e)=>{const r=document.documentElement.dir==='rtl';return e.key===(r?'ArrowLeft':'ArrowRight')?1:e.key===(r?'ArrowRight':'ArrowLeft')?-1:0}";
const never = "(e)=>e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0";

const rules = (report, run) => report.widgets.flatMap((w) => (w.results[run]?.problems ?? []).map((p) => `${w.kind}:${p.rule}`)).sort();
const go = (url, options) => check(url, { browserInstance, ...options });

test('good.html has no problems in any direction', async () => {
  const report = await go(example('good'), { runs: ['ltr', 'rtl', 'island'] });
  assert.deepEqual(report.widgets.map((w) => w.kind).sort(), ['grid', 'menu', 'slider', 'tabs', 'toolbar', 'tree']);
  assert.deepEqual([report.errors, report.warnings], [0, 0]);
  assert.ok(report.widgets.every((w) => Object.values(w.results).every((r) => !r.skipped)), 'nothing was skipped');
});

test('broken.html: every planted fault is found, in the right direction', async () => {
  const report = await go(example('broken'));
  const both = ['button:no-name', 'menu:menu-focus-return', 'slider:slider-home-end', 'tabs:shortcut-taken', 'toolbar:shortcut-taken'];
  assert.deepEqual(rules(report, 'ltr'), both);
  assert.deepEqual(rules(report, 'rtl'), [
    ...both, 'grid:arrow-direction', 'menu:submenu-key', 'slider:arrow-direction', 'tabs:arrow-direction', 'tabs:home-end-wrong',
    'toolbar:arrow-direction', 'toolbar:home-end-wrong', 'tree:tree-key',
  ].sort());
});

test('a widget that reads the page direction fails as an LTR part of an RTL page', async () => {
  const report = await go(page(tabs(), keys(byPage)), { runs: ['ltr', 'rtl', 'island'] });
  assert.deepEqual([rules(report, 'ltr'), rules(report, 'rtl'), rules(report, 'island')], [[], [], ['tabs:arrow-direction']]);
});

test('two tabs: judged when focus stops at the end, skipped when it wraps', async () => {
  const stops = await go(page(tabs(2), keys(never, false)));
  assert.deepEqual([rules(stops, 'ltr'), rules(stops, 'rtl')], [[], ['tabs:arrow-direction']]);
  const wraps = await go(page(tabs(2), keys(never)));
  assert.match(wraps.widgets[0].results.rtl.skipped, /only two items/);
});

test('tabs without arrow keys have one problem', async () => {
  const report = await go(page(tabs()));
  assert.deepEqual(rules(report, 'ltr'), ['tabs:arrow-dead']);
  assert.equal(report.errors, 1, 'the same problem in both directions counts once');
});

test('aria-activedescendant works like real focus', async () => {
  const body = '<div><div id="w" role="tablist" tabindex="0" aria-activedescendant="t0" aria-label="x"><div role="tab" id="t0">A</div><div role="tab" id="t1">B</div><div role="tab" id="t2">C</div></div></div>';
  const script = `let i=0;w.addEventListener('keydown',e=>{if(e.altKey||e.metaKey)return;const d=(${byWidget})(e,w);if(e.key==='Home')i=0;else if(e.key==='End')i=2;else i=(i+d+3)%3;w.setAttribute('aria-activedescendant','t'+i)})`;
  const report = await go(page(body, script));
  assert.deepEqual([rules(report, 'ltr'), rules(report, 'rtl')], [[], []]);
});

test('widgets inside an open shadow root are checked', async () => {
  const report = await go(page('<div id="h"></div>', `h.attachShadow({mode:'open'}).innerHTML=${JSON.stringify(`<style>[role=tablist]{display:flex}</style>${tabs()}`)}`));
  assert.deepEqual(rules(report, 'rtl'), ['tabs:arrow-dead']);
});

test('a native range input passes', async () => {
  const report = await go(page('<label>Size <input type="range"></label>'));
  assert.deepEqual([report.widgets.length, report.errors, report.warnings], [1, 0, 0]);
});

test('Storybook: only stories are listed, and --match filters them', async () => {
  const server = createServer((_, res) => res.end(JSON.stringify({ entries: { a: { id: 'tabs--basic', type: 'story', title: 'Tabs', name: 'Basic' }, b: { id: 'tabs--docs', type: 'docs', title: 'Tabs', name: 'Docs' }, c: { id: 'menu--basic', type: 'story', title: 'Menu', name: 'Basic' } } })));
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}/`;
  assert.deepEqual((await storybookUrls(base)).map((s) => s.name), ['Tabs/Basic', 'Menu/Basic']);
  assert.deepEqual(await storybookUrls(base, { match: 'tabs' }), [{ name: 'Tabs/Basic', url: `${base}iframe.html?id=tabs--basic&viewMode=story` }]);
  server.close();
});

test('exit codes: 0 clean, 1 errors, 2 nothing checked or wrong use', async () => {
  const [good, broken, empty, wrong] = await Promise.all([
    run(example('good'), '--only', 'ltr'),
    run(example('broken'), '--only', 'rtl', '--format', 'json'),
    run('data:text/html,<p>hi</p>', '--only', 'ltr'),
    run('x', '--format', 'pdf'),
  ]);
  assert.deepEqual([good.code, broken.code, empty.code, wrong.code], [0, 1, 2, 2]);
  assert.ok(JSON.parse(broken.stdout)[0].errors > 0);
  assert.match(empty.stderr, /no widgets found/);
});

test('a part that sets its own direction keeps it in the island run, and is noted when it stays LTR', async () => {
  const body = tabs().replace('<div>', '<div dir="rtl">');
  const own = await go(page(body, keys(byWidget)), { runs: ['island'] });
  assert.equal(own.widgets[0].results.island.direction, 'rtl');
  const fixed = await go(page(tabs().replace('<div>', '<div dir="ltr">'), keys(byWidget)));
  assert.match(toText([fixed]), /stays LTR when the page is RTL/);
});

test('a page that switches back to LTR stops the run instead of passing', async () => {
  const url = page(tabs(), `${keys(never)};document.documentElement.dir='ltr';addEventListener('load',()=>document.documentElement.dir='ltr')`);
  await assert.rejects(go(url), /not RTL in the RTL run/);
});
