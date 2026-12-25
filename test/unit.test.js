import assert from 'node:assert/strict';
import { test } from 'node:test';
import { judge } from '../src/checks.js';
import { toMarkdown, toText } from '../src/index.js';

const s = (move, jump = false) => ({ move, jump, line: true });

test('a step that follows the arrow is right, the other way is wrong', () => {
  assert.equal(judge([s('right'), s('right')], 'right', 4), 'ok');
  assert.equal(judge([s('left'), s('left')], 'right', 4), 'wrong');
});

test('wrapping round is not a wrong direction', () => {
  assert.equal(judge([s('right'), s('right'), s('left', true)], 'right', 3), 'ok');
  assert.equal(judge([s('right', true), s('left'), s('left')], 'right', 3), 'wrong');
});

test('two items that wrap round cannot be judged', () => {
  assert.equal(judge([s('right', true), s('left', true)], 'right', 2), 'unclear');
  assert.equal(judge([s('left', true), s('same')], 'right', 2), 'wrong');
  assert.equal(judge([s('right', true), s('same')], 'right', 2), 'ok');
});

test('no movement, and lost focus', () => {
  assert.equal(judge([s('same'), s('same')], 'right', 3), 'still');
  assert.equal(judge([s('right'), { move: 'lost' }], 'right', 3), 'lost');
});

const report = {
  url: 'http://x/', runs: [{ run: 'ltr', name: 'LTR' }, { run: 'rtl', name: 'RTL' }], errors: 1, warnings: 0,
  widgets: [{ kind: 'tabs', label: 'A | <b>', selector: '#t', results: { ltr: { problems: [] }, rtl: { problems: [{ rule: 'arrow-direction', message: 'Right moves left.' }] } } }],
};

test('reports say in which direction the problem is', () => {
  assert.match(toText([report]), /error RTL only: Right moves left\./);
  assert.match(toText([report]), /1 widget, 1 error, 0 warnings/);
});

test('markdown keeps the table whole when a label has a pipe or a tag', () => {
  assert.match(toMarkdown([report]), /tabs "A \\\| &lt;b>"/);
});
