// Runs inside the tested page. It only looks and moves focus; key presses come
// from the browser itself (see checks.js), so the page receives real events.
// The function is serialised, so it must not use anything from outside itself.
export function installHelpers() {
  if (window.__mirrorkeys) return;

  const registry = [];
  const idOf = (el) => {
    let i = registry.indexOf(el);
    if (i < 0) i = registry.push(el) - 1;
    return i;
  };

  // Like querySelectorAll, but also looks inside open shadow roots.
  const deepAll = (selector, root = document) => {
    const out = [];
    const visit = (node) => {
      for (const el of node.querySelectorAll('*')) {
        if (el.matches(selector)) out.push(el);
        if (el.shadowRoot) visit(el.shadowRoot);
      }
    };
    if (root.shadowRoot) visit(root.shadowRoot);
    visit(root);
    return out;
  };

  const parentOf = (el) => el.assignedSlot || el.parentElement || el.getRootNode().host || null;
  const closest = (el, selector) => {
    for (let n = el; n; n = parentOf(n)) if (n.matches(selector)) return n;
    return null;
  };
  const contains = (outer, inner) => {
    for (let n = inner; n; n = parentOf(n)) if (n === outer) return true;
    return false;
  };

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    if (closest(el, '[inert], [aria-hidden="true"]')) return false;
    return getComputedStyle(el).visibility !== 'hidden';
  };
  // A native range input is often made transparent on purpose, so size is enough.
  const enabled = (el) => !el.matches(':disabled');

  const direction = (el) => getComputedStyle(el).direction;

  const active = () => {
    let el = document.activeElement;
    while (el && el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
    return el;
  };
  // The item the user is on, for both ways of building a widget:
  // moving real focus, or aria-activedescendant.
  const current = () => {
    const el = active();
    if (!el) return null;
    const ref = el.getAttribute('aria-activedescendant');
    return (ref && el.getRootNode().getElementById?.(ref)) || el;
  };

  const label = (el) => {
    const ids = el.getAttribute('aria-labelledby');
    const byId = ids && ids.split(/\s+/).map((i) => el.getRootNode().getElementById?.(i)).map((e) => e?.getAttribute('aria-label') || e?.textContent || '').join(' ');
    const text = el.getAttribute('aria-label') || byId || el.labels?.[0]?.textContent || el.textContent || '';
    return text.replace(/\s+/g, ' ').trim().slice(0, 40);
  };

  const pathOf = (el) => {
    const parts = [];
    for (let n = el; n && n !== document.documentElement; n = parentOf(n)) {
      if (n.id && !/[:\d]/.test(n.id)) {
        parts.unshift('#' + CSS.escape(n.id));
        break;
      }
      const same = n.parentNode ? [...n.parentNode.children].filter((s) => s.localName === n.localName) : [];
      parts.unshift(n.localName + (same.length > 1 ? `:nth-of-type(${same.indexOf(n) + 1})` : ''));
      if (parts.length === 5) break;
    }
    return parts.join(' > ');
  };

  const ROWS = {
    tablist: { kind: 'tabs', items: '[role="tab"]' },
    toolbar: { kind: 'toolbar', items: 'button, a[href], [role="button"], [role="radio"], [role="checkbox"], [role="link"]' },
    menubar: { kind: 'menubar', items: '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]' },
    radiogroup: { kind: 'radio group', items: '[role="radio"]' },
  };
  const SLIDER = '[role="slider"], input[type="range"]';
  const CELL = '[role="gridcell"], [role="grid"] td';

  const itemsOf = (widget) => {
    const row = ROWS[widget.getAttribute('role')];
    let selector = row?.items;
    if (widget.getAttribute('role') === 'grid') selector = CELL;
    if (widget.getAttribute('role') === 'tree') selector = '[role="treeitem"]';
    if (widget.getAttribute('role') === 'menu') selector = ROWS.menubar.items;
    const owner = `[role="${widget.getAttribute('role')}"]`;
    return deepAll(selector, widget).filter((el) => visible(el) && enabled(el) && closest(parentOf(el), owner) === widget);
  };

  const describe = (el, kind) => ({
    id: idOf(el),
    kind,
    label: kind === 'menu' || kind === 'slider' ? label(el) : el.getAttribute('aria-label') || label(itemsOf(el)[0] || el),
    selector: pathOf(el),
    direction: direction(el),
  });

  const find = () => {
    const found = [];
    const add = (selector, kind, ok = () => true) => {
      for (const el of deepAll(selector)) if (visible(el) && enabled(el) && ok(el)) found.push(describe(el, kind));
    };
    for (const [role, { kind }] of Object.entries(ROWS)) add(`[role="${role}"]`, kind, (el) => itemsOf(el).length > 1);
    add(SLIDER, 'slider', (el) => el.getAttribute('aria-disabled') !== 'true');
    add('[role="separator"][tabindex]:not([tabindex="-1"])', 'splitter');
    add('[aria-haspopup="menu"], [aria-haspopup="true"]', 'menu', (el) => !closest(el, '[role="menu"], [role="menubar"], [role="tree"]'));
    add('[role="grid"]', 'grid', (el) => itemsOf(el).length > 5);
    add('[role="tree"]', 'tree', (el) => itemsOf(el).length > 0);
    return found;
  };

  const focusStart = (id) => {
    const widget = registry[id];
    const items = itemsOf(widget);
    const focusable = (el) => (el.matches('[tabindex="0"], button:not([tabindex="-1"]), a[href]:not([tabindex="-1"])') ? el : deepAll('[tabindex="0"], button:not([tabindex="-1"])', el)[0]);
    const chosen = items.find((el) => el.matches('[aria-selected="true"], [aria-checked="true"], [aria-pressed="true"]') && focusable(el));
    const target = widget.matches('[tabindex="0"]') ? widget : focusable(chosen || widget) || items.map(focusable).find(Boolean);
    target?.focus();
    return index(id);
  };
  const focus = (id) => {
    registry[id].focus();
    return contains(registry[id], active());
  };

  const index = (id) => {
    const at = current();
    return at ? itemsOf(registry[id]).findIndex((el) => contains(el, at)) : -1;
  };

  // Where did focus go, as the user sees it? Both boxes are read at the same
  // moment, so a strip that scrolls while focus moves does not confuse it.
  const compare = (id, from, to) => {
    const boxes = itemsOf(registry[id]).map((el) => el.getBoundingClientRect());
    const a = boxes[from];
    const b = boxes[to];
    if (!a || !b) return { move: 'lost' };
    if (from === to) return { move: 'same' };
    const overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (overlap < Math.min(a.height, b.height) / 2) return { move: b.top > a.top ? 'down' : 'up', line: false };
    const mid = (r) => (r.left + r.right) / 2;
    const line = boxes.filter((r) => Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) >= Math.min(a.height, r.height) / 2).map(mid);
    const ends = [Math.min(...line), Math.max(...line)];
    return {
      move: mid(b) > mid(a) ? 'right' : 'left',
      line: true,
      // Going straight from one end to the other is wrapping round, in either direction.
      jump: ends.includes(mid(a)) && ends.includes(mid(b)),
    };
  };

  const layout = (id) => {
    const boxes = itemsOf(registry[id]).map((el) => el.getBoundingClientRect());
    const stacked = boxes.length > 1 && boxes.every((r, i) => i === 0 || r.top >= boxes[i - 1].bottom - 1);
    return { count: boxes.length, stacked, direction: direction(registry[id]) };
  };

  const slider = (id) => {
    const el = registry[id];
    const r = el.getBoundingClientRect();
    const num = (attr, native) => {
      const v = el.getAttribute(attr) ?? native;
      return v === undefined || v === null || v === '' ? null : Number(v);
    };
    const native = el.matches('input');
    return {
      value: native ? Number(el.value) : num('aria-valuenow'),
      min: num('aria-valuemin', native ? el.min || 0 : 0),
      max: num('aria-valuemax', native ? el.max || 100 : 100),
      x: (r.left + r.right) / 2,
      y: (r.top + r.bottom) / 2,
      vertical: el.getAttribute('role') === 'separator' ? r.width > r.height : el.getAttribute('aria-orientation') === 'vertical',
      direction: direction(el),
      siblings: deepAll(SLIDER).filter((s) => s !== el && s.getBoundingClientRect().width && parentOf(parentOf(s)) && contains(parentOf(parentOf(s)), el)).length,
    };
  };

  const menus = () => deepAll('[role="menu"]').filter(visible).map(idOf);
  const menuState = () => {
    const at = current();
    const menu = at && closest(at, '[role="menu"]');
    const item = at && closest(at, ROWS.menubar.items);
    return {
      open: menus().length,
      menu: menu ? idOf(menu) : null,
      item: item ? idOf(item) : null,
      label: item ? label(item) : '',
      hasSubmenu: !!item?.matches('[aria-haspopup="menu"], [aria-haspopup="true"]'),
      count: menu ? itemsOf(menu).length : 0,
      direction: menu ? direction(menu) : null,
    };
  };
  const treeState = () => {
    const at = current();
    const item = at && closest(at, '[role="treeitem"]');
    return item ? { item: idOf(item), label: label(item), expanded: item.getAttribute('aria-expanded'), direction: direction(item) } : null;
  };

  // Alt+Left is "Back" and Cmd+Left is "Back" on a Mac. These are sent as page
  // events, because a real Alt+Left could leave the page under test.
  const modified = (id, key, modifier) => {
    const at = active();
    const before = index(id);
    const code = key === 'ArrowLeft' ? 37 : 39;
    const event = new KeyboardEvent('keydown', { key, code: key, keyCode: code, which: code, [modifier]: true, bubbles: true, cancelable: true, composed: true });
    at.dispatchEvent(event);
    return { before, taken: event.defaultPrevented };
  };

  const settle = async (id) => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    await frame();
    await frame();
    if (id === undefined) return;
    // Wait for a moving thumb or handle to come to rest.
    let last = null;
    for (let i = 0, still = 0; i < 40 && still < 3; i++) {
      const r = registry[id].getBoundingClientRect();
      still = last && r.left === last.left && r.top === last.top ? still + 1 : 0;
      last = r;
      await frame();
    }
  };

  // A library that already sets a direction on its own part keeps it.
  const islands = () => {
    for (const { id } of find()) {
      const parent = registry[id].parentElement;
      const own = parent && closest(parent, '[dir]');
      if (parent && (!own || own.matches('html, body'))) parent.setAttribute('dir', 'ltr');
    }
  };

  window.__mirrorkeys = { find, focusStart, focus, index, compare, layout, slider, menuState, treeState, modified, settle, islands, isActive: (id) => contains(registry[id], active()) };
}
