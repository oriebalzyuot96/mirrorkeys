# How five React libraries behave

Made by `npm start` in this folder on 2026-12-25, in Chrome. Do not edit by hand.

| Library | LTR | RTL, set up as its guide says | RTL, only `dir="rtl"` on the page | Widgets that stay LTR in that last case | Warnings |
| --- | --- | --- | --- | --- | --- |
| Ant Design 6.7.5 | 3 of 3 right | 3 of 3 right | 2 of 3 wrong: tabs, menu | none | tabs: `shortcut-taken` |
| Mantine 9.9.2 | 4 of 4 right | 4 of 4 right | 4 of 4 wrong: tabs, slider, menu, tree | none | tabs: `shortcut-taken` |
| MUI 9.6.0 | 4 of 4 right | 4 of 4 right | 2 of 4 wrong: tabs, tree | slider | none |
| Radix UI 1.9.1 | 5 of 5 right | 5 of 5 right | 5 of 5 right | tabs, toolbar, radio group, slider, menu | none |
| React Aria 1.23.0 | 5 of 5 right | 5 of 5 right | 3 of 5 wrong: tabs, toolbar, grid | menu | toolbar: `home-end-missing`<br>toolbar: `shortcut-taken` |

**The middle columns are the point.** Set up as its guide says means: Ant Design with `ConfigProvider direction`; Mantine with `DirectionProvider`; MUI with theme `direction` and the RTL style plugin; Radix UI with `Direction.Provider`; React Aria with `I18nProvider`. The next column is the common mistake: the page gets `dir="rtl"` and the library is not told.

A widget that stays LTR can still have the right keys, because the keys and the picture agree. It is just not mirrored.

Not checked:

- Ant Design, tree: no item could take focus.

## Limits

- One small page per library, with the widgets listed in `src/`. It says nothing about the rest of the library.
- Only what the tool can see: keys and focus. Not colours, layout or screen reader speech.
- The author of mirrorkeys also makes a component library, Pelagic UI. It is left out of this table on purpose.
