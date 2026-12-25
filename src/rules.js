// Every rule the tool can report. `level: error` makes the run fail.
export const RULES = {
  'arrow-direction': {
    level: 'error',
    about: 'The left or right arrow key moves the opposite way to where it points.',
    fix: 'Read the direction from the widget itself, getComputedStyle(el).direction, and swap the two arrow keys when it is "rtl".',
  },
  'arrow-dead': {
    level: 'error',
    about: 'The arrow keys do nothing in a widget that needs them.',
    fix: 'Handle the arrow keys and move focus between the items.',
  },
  'focus-lost': {
    level: 'error',
    about: 'After an arrow key, focus is no longer on any item of the widget.',
    fix: 'Move focus to the next item in the same step, and keep the old item on the page until focus has moved.',
  },
  'home-end-wrong': {
    level: 'error',
    about: 'Home or End goes to the wrong place.',
    fix: 'Home goes to the first item (or lowest value) and End to the last one, in both directions. Do not swap them in RTL.',
  },
  'home-end-missing': {
    level: 'warning',
    about: 'Home and End do nothing. They are optional here, but save many key presses.',
    fix: 'Move focus to the first item on Home and to the last item on End.',
  },
  'slider-home-end': {
    level: 'error',
    about: 'Home or End does not reach the lowest or highest value of a slider.',
    fix: 'Set the lowest value on Home and the highest on End, in both directions.',
  },
  'slider-up-down': {
    level: 'error',
    about: 'The up arrow lowers a slider, or the down arrow raises it.',
    fix: 'Up always raises the value and Down always lowers it. Only Left and Right change with direction.',
  },
  'shortcut-taken': {
    level: 'warning',
    about: 'The widget reacts to Alt or Cmd with an arrow key, which the browser uses for Back and Forward.',
    fix: 'Return early when event.altKey or event.metaKey is true.',
  },
  'menu-not-opened': {
    level: 'error',
    about: 'A menu button does not open its menu from the keyboard, or focus does not go into the menu.',
    fix: 'Open the menu on Enter, Space and the down arrow, then focus its first item.',
  },
  'submenu-key': {
    level: 'error',
    about: 'A submenu opens or closes with the wrong arrow key.',
    fix: 'Open with Right and close with Left in LTR. Swap the two in RTL.',
  },
  'menu-focus-return': {
    level: 'warning',
    about: 'After Escape, focus does not go back to the button that opened the menu.',
    fix: 'Call focus() on the menu button when the menu closes with Escape.',
  },
  'tree-key': {
    level: 'error',
    about: 'A tree item opens or closes with the wrong arrow key.',
    fix: 'Open with Right and close with Left in LTR. Swap the two in RTL.',
  },
  'no-name': {
    level: 'error',
    about: 'A control has no name, so a screen reader only says its type.',
    fix: 'Add visible text or an aria-label that says what the control does.',
  },
};
