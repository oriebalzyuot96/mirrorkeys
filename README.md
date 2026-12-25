# mirrorkeys

**Presses the keys on your tabs, menus, sliders and calendars in a real browser, in LTR and in RTL, and reports the ones that go the wrong way.**

<img src="docs/demo.svg" width="860" alt="Four tabs in a right-to-left page. The right arrow key moves focus to the left, and mirrorkeys reports: error, RTL only, Right and Left are swapped.">

```sh
npx github:oriebalzyuot96/mirrorkeys http://localhost:3000
```

No setup and no test to write. It uses the Chrome or Edge you already have. To keep it in a project: `npm install --save-dev github:oriebalzyuot96/mirrorkeys`.

[العربية](#بالعربي) · [What it checks](#what-it-checks) · [In your tests](#in-your-playwright-tests) · [GitHub Action](#github-action) · [Limits](#limits)

## Why

Most tools look at the page. They do not press the keys, so they miss a right arrow that moves left. In Arabic, Hebrew, Persian and Urdu pages this is one of the most repeated keyboard bugs: [Medusa](https://github.com/medusajs/medusa/issues/17187), [Fluent UI](https://github.com/microsoft/fluentui/issues/28935), [Gutenberg](https://github.com/WordPress/gutenberg/issues/64963), [Excalidraw](https://github.com/excalidraw/excalidraw/issues/12349), [Flutter](https://github.com/flutter/flutter/issues/78660).

I built the same small page with five React libraries. **Set up as their guides say, all five were right. With only `dir="rtl"` on the page, which is easy to do by mistake, four of the five moved the wrong way.** [See the results](scorecard/RESULTS.md) and [run them yourself](scorecard).

## The one rule

> An arrow key moves to where it points on the screen.

mirrorkeys does not guess from your code. It presses a key, looks at where focus was and where it is now, and compares the two boxes on the screen. So it needs no settings, and it also works for an LTR part inside an RTL page.

## What it checks

| Widget | Found by | Checked |
| --- | --- | --- |
| Tabs, toolbar, menu bar | `tablist`, `toolbar`, `menubar` | Arrows, Home and End, Alt and Cmd shortcuts |
| Radio group | `radiogroup` with `role="radio"` | Arrows, Alt and Cmd shortcuts |
| Slider | `slider`, `input type="range"` | Arrows, up and down, lowest and highest value |
| Splitter | focusable `separator` | Arrows |
| Menu button | `aria-haspopup="menu"` | Opens, takes focus, submenu keys, focus after Escape |
| Calendar and grid | `grid` | Left and right |
| Tree | `tree` | Open and close keys |
| Any control | accessibility tree | Has a name |

`mirrorkeys --rules` lists every rule. Errors make the run fail. Warnings do not, unless you add `--strict`.

## Use

```sh
mirrorkeys http://localhost:3000/settings page.html   # addresses and files
mirrorkeys localhost:3000 --rtl-url localhost:3000/ar # the RTL page has its own address
mirrorkeys --storybook localhost:6006 --match tabs    # stories of a running Storybook
mirrorkeys localhost:3000 --open "#pick-a-date"       # click something first
mirrorkeys localhost:3000 --island                    # also as an LTR part of an RTL page
mirrorkeys localhost:3000 --format json --out report.json
```

Without `--rtl-url`, mirrorkeys sets `dir="rtl"` on the page before your code runs. If your library takes its direction from a setting, such as a theme or a provider, give it a page with that setting on.

`--island` is a hard test. A library that takes its direction from a provider needs a second provider around the LTR part.

Exit codes: `0` no errors, `1` errors found, `2` the check could not run. A page where no widget is found gives `2`, so an empty page never looks like a pass.

**It presses real keys**, so tabs change, sliders move and menus open. Use it on a test or development page, not on live data.

## In your Playwright tests

```js
import { checkPage } from 'mirrorkeys';

test('keys go the right way', async ({ page }) => {
  await page.goto('/ar/settings');
  const widgets = await checkPage(page);
  expect(widgets.flatMap((w) => w.problems)).toEqual([]);
});
```

It needs a Chromium browser.

## GitHub Action

```yaml
- run: npm run preview &
- uses: oriebalzyuot96/mirrorkeys@v0.1.0
  with:
    urls: http://localhost:4173
    args: --strict
```

The report is added to the job summary.

## Limits

- Chromium only. Firefox and Safari are not checked.
- It finds widgets by their ARIA roles. A tab list made of plain `div`s is invisible to it, and to screen readers.
- Two items that wrap round cannot be judged, because left and right give the same result. It says so.
- Widgets that start closed, such as a calendar in a popup, need `--open`.
- No mouse, touch or drag yet.
- Passing does not mean a page is accessible. Use it next to [axe](https://github.com/dequelabs/axe-core) and tests with people.

## Other tools

- [rtl-audit](https://www.npmjs.com/package/rtl-audit) and [dhad](https://github.com/aijacob/dhad) check how an RTL page looks and reads. Use one of them with this.
- [aria-ease](https://github.com/aria-ease/aria-ease) lets you write a full keyboard contract for one component.

## بالعربي

**`mirrorkeys` بتكبس أزرار الكيبورد على التبويبات والقوائم والسلايدر والتقويم بمتصفح حقيقي، مرة بالإنجليزي ومرة بالعربي، وبتحكيلك وين الغلط.**

القاعدة وحدة: **السهم بيروح وين ما بيأشر على الشاشة.**

```sh
npx github:oriebalzyuot96/mirrorkeys http://localhost:3000
```

إذا الصفحة العربية إلها عنوان لحالها، زيدوا `--rtl-url`. الأداة بتكبس أزرار حقيقية، فاستعملوها على صفحة تجربة مش على بيانات حقيقية.

## Help

A wrong result is the most useful report. Please send a small page that shows it. See [CONTRIBUTING.md](CONTRIBUTING.md).

MIT © [Orieb Alzyuot](https://oriebalzyuot96.github.io)
