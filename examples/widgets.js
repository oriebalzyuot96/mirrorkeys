// Small widgets for the two example pages. `correct` picks the right or the
// broken behaviour, so both pages have the same HTML and differ only in the keys.
window.setup = function setup(correct) {
  const $ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const isRtl = (el) => getComputedStyle(el).direction === 'rtl';
  // The broken page forgets that the two arrows swap in RTL.
  const step = (el, key) => {
    const forward = correct && isRtl(el) ? 'ArrowLeft' : 'ArrowRight';
    const back = forward === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
    return key === forward ? 1 : key === back ? -1 : 0;
  };
  const reserved = (event) => correct && (event.altKey || event.metaKey || event.ctrlKey);

  for (const list of $('[role="tablist"], [role="toolbar"]')) {
    const items = $('button', list);
    list.addEventListener('keydown', (event) => {
      if (reserved(event)) return;
      const at = items.indexOf(document.activeElement);
      let to = step(list, event.key) ? (at + step(list, event.key) + items.length) % items.length : -1;
      if (event.key === 'Home') to = correct || !isRtl(list) ? 0 : items.length - 1;
      if (event.key === 'End') to = correct || !isRtl(list) ? items.length - 1 : 0;
      if (to < 0) return;
      event.preventDefault();
      items.forEach((item, i) => {
        item.tabIndex = i === to ? 0 : -1;
        if (item.role === 'tab') item.setAttribute('aria-selected', String(i === to));
      });
      items[to].focus();
    });
  }

  for (const thumb of $('[role="slider"]')) {
    const draw = (value) => {
      thumb.setAttribute('aria-valuenow', value);
      thumb.style.insetInlineStart = `${value}%`;
    };
    draw(50);
    thumb.addEventListener('keydown', (event) => {
      if (reserved(event)) return;
      const now = Number(thumb.getAttribute('aria-valuenow'));
      const by = step(thumb, event.key) || (event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0);
      if (by) draw(Math.min(100, Math.max(0, now + by * 5)));
      else if (event.key === 'Home' && correct) draw(0);
      else if (event.key === 'End' && correct) draw(100);
      else return;
      event.preventDefault();
    });
  }

  for (const button of $('[aria-haspopup="menu"]:not([role])')) {
    const menu = document.getElementById(button.getAttribute('aria-controls'));
    const items = (m) => [...m.children].filter((el) => el.role === 'menuitem');
    const show = (m) => {
      m.hidden = false;
      items(m)[0].focus();
    };
    button.addEventListener('click', () => show(menu));
    menu.addEventListener('keydown', (event) => {
      const item = document.activeElement;
      const list = item.closest('[role="menu"]');
      const all = items(list);
      const sub = item.getAttribute('aria-controls') && document.getElementById(item.getAttribute('aria-controls'));
      if (event.key === 'ArrowDown') all[(all.indexOf(item) + 1) % all.length].focus();
      else if (event.key === 'ArrowUp') all.at(all.indexOf(item) - 1).focus();
      else if (sub && step(list, event.key) === 1) show(sub);
      else if (list !== menu && step(list, event.key) === -1) {
        list.hidden = true;
        $(`[aria-controls="${list.id}"]`)[0].focus();
      } else if (event.key === 'Escape') {
        $('[role="menu"]').forEach((m) => (m.hidden = true));
        if (correct) button.focus();
        else item.blur();
      } else return;
      event.preventDefault();
    });
  }

  for (const grid of $('[role="grid"]')) {
    const cells = $('[role="gridcell"]', grid);
    grid.addEventListener('keydown', (event) => {
      if (reserved(event)) return;
      const by = step(grid, event.key) || (event.key === 'ArrowDown' ? 7 : event.key === 'ArrowUp' ? -7 : 0);
      const to = cells[cells.indexOf(document.activeElement) + by];
      if (!by || !to) return;
      event.preventDefault();
      cells.forEach((cell) => (cell.tabIndex = cell === to ? 0 : -1));
      to.focus();
    });
  }

  for (const tree of $('[role="tree"]')) {
    tree.addEventListener('keydown', (event) => {
      const item = document.activeElement;
      const by = step(tree, event.key);
      if (!by || !item.hasAttribute('aria-expanded')) return;
      event.preventDefault();
      item.setAttribute('aria-expanded', String(by === 1));
    });
  }
};
