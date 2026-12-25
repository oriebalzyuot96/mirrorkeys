// One function per kind of widget. Each presses real keys and returns
// { problems: [{ rule, message }], skipped?: string }.

const call = (page, name, ...args) => page.evaluate(([n, a]) => window.__mirrorkeys[n](...a), [name, args]);

const press = async (page, key, restId) => {
  await page.keyboard.press(key);
  await call(page, 'settle', ...(restId === undefined ? [] : [restId]));
};

const OPPOSITE = { right: 'left', left: 'right', up: 'down', down: 'up' };
const KEY = { right: 'ArrowRight', left: 'ArrowLeft', up: 'ArrowUp', down: 'ArrowDown' };
const NAME = { ArrowRight: 'Right', ArrowLeft: 'Left', ArrowUp: 'Up', ArrowDown: 'Down' };

// Press one key several times and describe every step as the user sees it.
async function walk(page, id, key, times) {
  const steps = [];
  let from = await call(page, 'index', id);
  for (let i = 0; i < times; i++) {
    await press(page, key);
    const to = await call(page, 'index', id);
    if (to < 0) {
      steps.push({ move: 'lost' });
      break;
    }
    steps.push(await call(page, 'compare', id, from, to));
    from = to;
  }
  return steps;
}

// Right, wrong, or not possible to tell?
export function judge(steps, way, count) {
  if (steps.some((s) => s.move === 'lost')) return 'lost';
  if (steps.every((s) => s.move === 'same')) return 'still';
  const wrong = OPPOSITE[way];
  if (count === 2) {
    // With two items, "next" and "wrap round" look the same, unless focus stops at the end.
    const moved = steps.find((s) => s.move !== 'same');
    return steps.at(-1).move === 'same' ? (moved.move === wrong ? 'wrong' : 'ok') : 'unclear';
  }
  const real = steps.filter((s) => !s.jump && (s.move === way || s.move === wrong));
  if (!real.length) return 'unclear';
  return real.some((s) => s.move === wrong) ? 'wrong' : 'ok';
}

const swapped = (a, b) => ({ rule: 'arrow-direction', message: `${NAME[KEY[a]]} and ${NAME[KEY[b]]} are swapped: ${NAME[KEY[a]]} moves ${OPPOSITE[a]}.` });

async function arrows(page, id, ways, count, times) {
  const problems = [];
  const [first, second] = ways;
  const results = {};
  results[first] = judge(await walk(page, id, KEY[first], times), first, count);
  if (results[first] !== 'lost') {
    results[second] = judge(await walk(page, id, KEY[second], times), second, count);
    // It may have started at the edge, where the first key has nowhere to go.
    if (results[first] === 'still' && results[second] !== 'still' && results[second] !== 'lost') {
      results[first] = judge(await walk(page, id, KEY[first], times), first, count);
    }
  }
  const values = Object.values(results);
  if (values.includes('lost')) problems.push({ rule: 'focus-lost', message: `Focus left the widget after ${NAME[KEY[ways.find((w) => results[w] === 'lost')]]}.` });
  else if (values.every((v) => v === 'still')) problems.push({ rule: 'arrow-dead', message: `${NAME[KEY[first]]} and ${NAME[KEY[second]]} do nothing.` });
  else {
    if (ways.every((w) => results[w] === 'wrong')) problems.push(swapped(first, second));
    else for (const way of ways) {
      if (results[way] === 'wrong') problems.push({ rule: 'arrow-direction', message: `${NAME[KEY[way]]} moves ${OPPOSITE[way]}.` });
      if (results[way] === 'still') problems.push({ rule: 'arrow-dead', message: `${NAME[KEY[way]]} does nothing.` });
    }
  }
  return { problems, unclear: values.every((v) => v === 'unclear' || v === 'still') && values.includes('unclear') };
}

async function homeEnd(page, id, count, ways) {
  const steps = [];
  for (const key of ['Home', 'End']) {
    let from = await call(page, 'index', id);
    // Start from the middle, or a key that does nothing would look right at the end it belongs to.
    for (const way of [ways[0], ways[0], ways[1], ways[1]]) {
      if (count > 2 ? from > 0 && from < count - 1 : from !== (key === 'Home' ? 0 : 1)) break;
      await press(page, KEY[way]);
      from = await call(page, 'index', id);
    }
    await press(page, key);
    steps.push({ key, from, to: await call(page, 'index', id) });
  }
  const problems = [];
  const missing = [];
  const misplaced = [];
  for (const key of ['Home', 'End']) {
    const goal = key === 'Home' ? 0 : count - 1;
    const mine = steps.filter((s) => s.key === key);
    const wrong = mine.find((s) => s.to !== goal && s.to !== s.from);
    const away = mine.filter((s) => s.from !== goal);
    if (!wrong && away.length && away.every((s) => s.to === s.from)) missing.push(key);
    if (wrong) misplaced.push(`${key} goes to item ${wrong.to + 1} of ${count}, not to the ${key === 'Home' ? 'first' : 'last'} one.`);
  }
  if (misplaced.length) problems.push({ rule: 'home-end-wrong', message: misplaced.join(' ') });
  if (missing.length) problems.push({ rule: 'home-end-missing', message: `${missing.join(' and ')} ${missing.length > 1 ? 'do' : 'does'} nothing.` });
  return problems;
}

async function shortcuts(page, id) {
  const taken = new Set();
  for (const [modifier, name] of [['altKey', 'Alt'], ['metaKey', 'Cmd']]) {
    for (const key of ['ArrowRight', 'ArrowLeft']) {
      const { before, taken: prevented } = await call(page, 'modified', id, key, modifier);
      await call(page, 'settle');
      const after = await call(page, 'index', id);
      if (prevented || after !== before) taken.add(name);
    }
  }
  return taken.size ? [{ rule: 'shortcut-taken', message: `The widget reacts to ${[...taken].join(' and ')} with an arrow key.` }] : [];
}

async function row(page, widget) {
  const { count, stacked } = await call(page, 'layout', widget.id);
  if ((await call(page, 'focusStart', widget.id)) < 0) return { problems: [], skipped: 'no item could take focus' };
  const ways = stacked ? ['down', 'up'] : ['right', 'left'];
  const { problems, unclear } = await arrows(page, widget.id, ways, count, Math.min(count, 8));
  if (problems.some((p) => p.rule === 'focus-lost')) return { problems };
  const dead = problems.some((p) => p.rule === 'arrow-dead' && p.message.includes(' and '));
  // A widget that ignores all keys has one problem, not four.
  if (!dead) {
    // Radio groups have no Home or End in the ARIA patterns.
    if (widget.kind !== 'radio group') problems.push(...(await homeEnd(page, widget.id, count, ways)));
    if (!stacked) problems.push(...(await shortcuts(page, widget.id)));
  }
  return { problems, skipped: unclear ? 'only two items that wrap round, so left and right look the same' : undefined };
}

async function slider(page, widget) {
  const { id } = widget;
  const problems = [];
  if (!(await call(page, 'focus', id))) return { problems, skipped: 'it could not take focus' };
  const read = () => call(page, 'slider', id);
  const run = async (key, times = 3) => {
    const a = await read();
    for (let i = 0; i < times; i++) await press(page, key);
    await call(page, 'settle', id);
    const b = await read();
    return { value: b.value - a.value, x: b.x - a.x, y: b.y - a.y, to: b };
  };
  const start = await read();
  const isSplitter = widget.kind === 'splitter';

  // Left first and then Right, then Left again, so one of the runs always has room.
  const pairs = start.vertical ? ['down', 'up', 'down'] : ['left', 'right', 'left'];
  const seen = {};
  for (const way of pairs) {
    const r = await run(KEY[way]);
    const pixels = start.vertical ? r.y : r.x;
    const sign = way === 'right' || way === 'down' ? 1 : -1;
    if (Math.abs(pixels) >= 1) seen[way] = Math.sign(pixels) === sign ? 'ok' : 'wrong';
    else if (r.value) {
      // The thumb has no box of its own, as in a native range input: use the value.
      const up = start.vertical ? way === 'up' : (way === 'right') === (start.direction === 'ltr');
      seen[way] = r.value > 0 === up ? 'ok' : 'wrong';
    }
  }
  const [a, b] = pairs;
  if (!seen[a] && !seen[b]) return { problems: [{ rule: 'arrow-dead', message: `${NAME[KEY[a]]} and ${NAME[KEY[b]]} do nothing.` }] };
  if (seen[a] === 'wrong' && seen[b] === 'wrong') problems.push(swapped(b, a));
  else for (const way of [a, b]) if (seen[way] === 'wrong') problems.push({ rule: 'arrow-direction', message: `${NAME[KEY[way]]} moves the ${isSplitter ? 'splitter' : 'thumb'} ${OPPOSITE[way]}.` });
  if (isSplitter) return { problems };

  if (!start.vertical) {
    const down = await run('ArrowDown');
    const up = await run('ArrowUp');
    const bad = [];
    if (up.value < 0) bad.push('Up lowers the value');
    if (down.value > 0) bad.push('Down raises the value');
    if (bad.length) problems.push({ rule: 'slider-up-down', message: `${bad.join(' and ')}.` });
  }
  const home = await run('Home', 1);
  const end = await run('End', 1);
  const wrong = [];
  // Two thumbs on one track stop each other, so there only the way they move counts.
  if (start.siblings ? home.value > 0 : home.to.value !== home.to.min) wrong.push(`Home gives ${home.to.value}, the lowest is ${home.to.min}`);
  if (start.siblings ? end.value < 0 : end.to.value !== end.to.max) wrong.push(`End gives ${end.to.value}, the highest is ${end.to.max}`);
  if (wrong.length) problems.push({ rule: 'slider-home-end', message: `${wrong.join('. ')}.` });
  return { problems };
}

const waitFor = async (page, test, ms = 700) => {
  const until = Date.now() + ms;
  for (;;) {
    const state = await call(page, 'menuState');
    if (test(state) || Date.now() > until) return state;
    await page.waitForTimeout(40);
  }
};

async function menu(page, widget) {
  const problems = [];
  if (!(await call(page, 'focus', widget.id))) return { problems, skipped: 'the button could not take focus' };
  await press(page, 'Enter');
  let state = await waitFor(page, (s) => s.menu !== null && s.item !== null, 500);
  if (state.menu === null || state.item === null) {
    await press(page, 'ArrowDown');
    state = await waitFor(page, (s) => s.item !== null, 500);
  }
  if (state.item === null) {
    await page.keyboard.press('Escape');
    if (!state.open) return { problems, skipped: 'no element with role="menu" appeared' };
    return { problems: [{ rule: 'menu-not-opened', message: 'The menu opened, but focus did not go into it.' }] };
  }
  const root = state;
  for (let i = 0; i <= root.count && !state.hasSubmenu; i++) {
    await press(page, 'ArrowDown');
    state = await call(page, 'menuState');
  }
  if (state.hasSubmenu) {
    const parent = state;
    const [open, close] = parent.direction === 'rtl' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    const inside = (s) => s.menu !== null && s.menu !== parent.menu;
    await press(page, open);
    state = await waitFor(page, inside);
    if (inside(state)) {
      await press(page, close);
      state = await waitFor(page, (s) => s.item === parent.item);
      if (state.item !== parent.item) problems.push({ rule: 'submenu-key', message: `${NAME[close]} does not close the submenu "${parent.label}".` });
    } else {
      await press(page, close);
      state = await waitFor(page, inside);
      problems.push({ rule: 'submenu-key', message: inside(state) ? `The submenu "${parent.label}" opens with ${NAME[close]}, not with ${NAME[open]}.` : `${NAME[open]} does not open the submenu "${parent.label}".` });
    }
  }
  for (let i = 0; i < 3 && state.open; i++) {
    await press(page, 'Escape');
    state = await waitFor(page, (s) => !s.open, 400);
  }
  if (!state.open) {
    let back = false;
    for (let i = 0; i < 10 && !(back = await call(page, 'isActive', widget.id)); i++) await page.waitForTimeout(40);
    if (!back) problems.push({ rule: 'menu-focus-return', message: 'Focus did not go back to the button after Escape.' });
  }
  // The menu can have another direction than its button.
  return { problems, direction: root.direction };
}

async function grid(page, widget) {
  const { count } = await call(page, 'layout', widget.id);
  if ((await call(page, 'focusStart', widget.id)) < 0) return { problems: [], skipped: 'no cell could take focus' };
  const { problems } = await arrows(page, widget.id, ['right', 'left'], count, 3);
  return { problems };
}

async function tree(page, widget) {
  const problems = [];
  if ((await call(page, 'focusStart', widget.id)) < 0) return { problems, skipped: 'no item could take focus' };
  const { count } = await call(page, 'layout', widget.id);
  let state = await call(page, 'treeState');
  for (let i = 0; i < count && state && state.expanded === null; i++) {
    await press(page, 'ArrowDown');
    state = await call(page, 'treeState');
  }
  if (!state || state.expanded === null) return { problems, skipped: 'no item that opens was found' };
  const [open, close] = state.direction === 'rtl' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
  const wasOpen = state.expanded === 'true';
  const read = async () => {
    await page.waitForTimeout(60);
    return call(page, 'treeState');
  };
  const [first, second] = wasOpen ? [close, open] : [open, close];
  const verb = wasOpen ? ['close', 'open'] : ['open', 'close'];
  await press(page, first);
  let next = await read();
  if (!next || next.item !== state.item || next.expanded === state.expanded) {
    problems.push({ rule: 'tree-key', message: `${NAME[first]} does not ${verb[0]} "${state.label}".` });
    return { problems };
  }
  await press(page, second);
  next = await read();
  if (!next || next.item !== state.item || next.expanded !== state.expanded) problems.push({ rule: 'tree-key', message: `${NAME[second]} does not ${verb[1]} "${state.label}".` });
  return { problems };
}

export const CHECKS = { tabs: row, toolbar: row, menubar: row, 'radio group': row, slider, splitter: slider, menu, grid, tree };
export { call };
