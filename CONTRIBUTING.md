# Contributing

```sh
npm install
npm test
```

The tests need Chrome or Edge.

- `src/in-page.js` runs inside the tested page. It finds widgets and reads boxes.
- `src/checks.js` has one function per kind of widget and presses the keys.
- `src/rules.js` has the text of every rule.
- `examples/good.html` must stay clean and `examples/broken.html` must keep every planted fault. A new check needs both.

**Good first tasks:** a horizontal `listbox`, trees that use a hidden input for focus (Ant Design), rows and columns that Home and End should reach in a grid.

To run the library comparison: `cd scorecard && npm install && npm start`.
