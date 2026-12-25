import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { installHelpers } from './in-page.js';
import { CHECKS, call } from './checks.js';
import { RULES } from './rules.js';

export { RULES };
export { toText, toMarkdown } from './report.js';

const NAMED = new Set(['button', 'link', 'tab', 'menuitem', 'slider', 'checkbox', 'radio', 'switch', 'combobox', 'textbox', 'spinbutton']);

/** Turn a file path or an address without a scheme into a full address. */
export function toUrl(target) {
  if (/^(https?|file|data):/.test(target)) return target;
  if (existsSync(target)) return pathToFileURL(resolve(target)).href;
  return `http${/^(localhost|127\.|\[::1\])/.test(target) ? '' : 's'}://${target}`;
}

/** Uses the browser already on the computer, so there is nothing big to download. */
export async function openBrowser({ browser: path, headed = false } = {}) {
  const tries = path ? [{ executablePath: path }] : [{ channel: 'chrome' }, { channel: 'msedge' }, {}];
  for (const options of tries) {
    try {
      return await chromium.launch({ headless: !headed, ...options });
    } catch {
      // Try the next one.
    }
  }
  throw new Error(path ? `Could not start the browser at ${path}` : 'No Chrome, Edge or Chromium found. Install one, or pass --browser <path>.');
}

async function unnamed(page) {
  const session = await page.context().newCDPSession(page);
  try {
    const { nodes } = await session.send('Accessibility.getFullAXTree');
    const found = [];
    for (const node of nodes) {
      const role = node.role?.value;
      if (node.ignored || !NAMED.has(role) || node.name?.value?.trim() || !node.backendDOMNodeId) continue;
      const { node: dom } = await session.send('DOM.describeNode', { backendNodeId: node.backendDOMNodeId });
      const attributes = [];
      for (let i = 0; i < (dom.attributes?.length ?? 0); i += 2) {
        if (['id', 'class', 'type', 'data-testid'].includes(dom.attributes[i])) attributes.push(`${dom.attributes[i]}="${dom.attributes[i + 1].slice(0, 40)}"`);
      }
      found.push({ role, html: `<${[dom.localName, ...attributes].join(' ')}>` });
    }
    return found;
  } finally {
    await session.detach();
  }
}

/** Check the page as it is now. Use this inside your own Playwright tests. */
export async function checkPage(page, { island = false, ignore = [] } = {}) {
  await page.evaluate(installHelpers);
  if (island) await call(page, 'islands');
  await call(page, 'settle');
  const address = page.url();
  const widgets = [];
  for (const found of await call(page, 'find')) {
    let result;
    try {
      result = await CHECKS[found.kind](page, found);
    } catch (error) {
      if (page.isClosed()) throw error;
      result = { problems: [], skipped: `the check stopped: ${error.message.split('\n')[0]}` };
    }
    const { id, ...widget } = found;
    widgets.push({ ...widget, ...(result.direction && { direction: result.direction }), problems: result.problems.filter((p) => !ignore.includes(p.rule)), ...(result.skipped && { skipped: result.skipped }) });
    if (page.url().split('#')[0] !== address.split('#')[0]) {
      widgets.at(-1).skipped = 'a key press opened another page, so the rest was not checked';
      break;
    }
  }
  if (!ignore.includes('no-name')) {
    for (const { role, html } of await unnamed(page)) {
      widgets.push({ kind: role, label: '', selector: html, direction: null, problems: [{ rule: 'no-name', message: `This ${role} has no name.` }] });
    }
  }
  return widgets;
}

const RUNS = { ltr: 'LTR', rtl: 'RTL', island: 'LTR part in an RTL page' };

/**
 * Open one address in each direction and check every widget on it.
 * @returns {Promise<{ url: string, widgets: object[], errors: number, warnings: number }>}
 */
export async function check(target, options = {}) {
  const { runs = ['ltr', 'rtl'], rtlUrl, open = [], wait = 0, timeout = 30000, viewport = { width: 1280, height: 900 }, ignore = [] } = options;
  const browser = options.browserInstance ?? (await openBrowser(options));
  const url = toUrl(target);
  const merged = new Map();
  const count = {};
  try {
    for (const run of runs) {
      const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.on('dialog', (dialog) => dialog.dismiss().catch(() => {}));
      const rtl = run !== 'ltr';
      // Set before the page's own code runs, so libraries that read it at the start see it.
      if (!(rtl && rtlUrl)) {
        await page.addInitScript((dir) => {
          const set = () => document.documentElement?.setAttribute('dir', dir);
          set();
          document.addEventListener('DOMContentLoaded', set);
        }, rtl ? 'rtl' : 'ltr');
      }
      await page.goto(rtl && rtlUrl ? toUrl(rtlUrl) : url, { timeout, waitUntil: 'load' });
      if (wait) await page.waitForTimeout(wait);
      // Some sites set their own direction again when they start. That run would test LTR and call it RTL.
      if (rtl && (await page.evaluate(() => ![document.documentElement, document.body].some((el) => getComputedStyle(el).direction === 'rtl')))) {
        throw new Error(`the page is not RTL in the RTL run: ${page.url()}. Pass the address of its RTL version with --rtl-url, or use --only ltr.`);
      }
      for (const selector of open) await page.locator(selector).first().click({ timeout: 5000 });
      const widgets = await checkPage(page, { island: run === 'island', ignore });
      count[run] = widgets.length;
      for (const widget of widgets) {
        // Match by order, not by selector: many libraries make new ids on every load.
        const base = `${widget.kind}|${widget.direction === null ? widget.selector : ''}`;
        let key = base;
        for (let n = 2; merged.get(key)?.results[run]; n++) key = `${base}|${n}`;
        const entry = merged.get(key) ?? { kind: widget.kind, label: widget.label, selector: widget.selector, results: {} };
        entry.results[run] = { direction: widget.direction, problems: widget.problems, ...(widget.skipped && { skipped: widget.skipped }) };
        merged.set(key, entry);
      }
      await context.close();
    }
  } finally {
    if (!options.browserInstance) await browser.close();
  }

  const widgets = [...merged.values()];
  let errors = 0;
  let warnings = 0;
  for (const { results } of widgets) {
    // The same problem in both directions is one problem.
    const seen = new Set();
    for (const { problems } of Object.values(results)) for (const { rule } of problems) seen.add(rule);
    for (const rule of seen) RULES[rule].level === 'error' ? errors++ : warnings++;
  }
  return { url, runs: runs.map((r) => ({ run: r, name: RUNS[r], widgets: count[r] })), widgets, errors, warnings };
}

/** The addresses of every story in a running or built Storybook. */
export async function storybookUrls(base, { match } = {}) {
  const root = toUrl(base).replace(/\/$/, '');
  const response = await fetch(`${root}/index.json`);
  if (!response.ok) throw new Error(`No Storybook at ${root}: index.json answered ${response.status}.`);
  const { entries } = await response.json();
  return Object.values(entries)
    .filter((entry) => entry.type === 'story' && (!match || `${entry.title}/${entry.name}`.toLowerCase().includes(match.toLowerCase())))
    .map((entry) => ({ name: `${entry.title}/${entry.name}`, url: `${root}/iframe.html?id=${encodeURIComponent(entry.id)}&viewMode=story` }));
}
