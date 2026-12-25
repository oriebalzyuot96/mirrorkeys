import type { Browser, Page } from 'playwright-core';

export type Run = 'ltr' | 'rtl' | 'island';
export type Rule =
  | 'arrow-direction' | 'arrow-dead' | 'focus-lost' | 'home-end-wrong' | 'home-end-missing' | 'slider-home-end' | 'slider-up-down'
  | 'shortcut-taken' | 'menu-not-opened' | 'submenu-key' | 'menu-focus-return' | 'tree-key' | 'no-name';
export interface Problem { rule: Rule; message: string }
export interface Result { direction: 'ltr' | 'rtl' | null; problems: Problem[]; skipped?: string }
export interface Widget { kind: string; label: string; selector: string; results: Partial<Record<Run, Result>> }
export interface Report { url: string; runs: { run: Run; name: string; widgets: number }[]; widgets: Widget[]; errors: number; warnings: number }
export interface Options {
  /** Default: ['ltr', 'rtl'] */
  runs?: Run[];
  /** Address of the RTL version, if the page has its own. */
  rtlUrl?: string;
  /** Click these first, for example to open a calendar. */
  open?: string[];
  wait?: number;
  timeout?: number;
  viewport?: { width: number; height: number };
  ignore?: Rule[];
  /** Path of the browser to start. */
  browser?: string;
  headed?: boolean;
  /** Use a browser that is already running. It is not closed. */
  browserInstance?: Browser;
}

export const RULES: Record<Rule, { level: 'error' | 'warning'; about: string; fix: string }>;
export function check(target: string, options?: Options): Promise<Report>;
export function checkPage(page: Page, options?: { island?: boolean; ignore?: Rule[] }): Promise<(Omit<Widget, 'results'> & Result)[]>;
export function openBrowser(options?: { browser?: string; headed?: boolean }): Promise<Browser>;
export function storybookUrls(base: string, options?: { match?: string }): Promise<{ name: string; url: string }[]>;
export function toText(reports: Report[], options?: { color?: boolean }): string;
export function toMarkdown(reports: Report[]): string;
export function toUrl(target: string): string;
