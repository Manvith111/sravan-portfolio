// Admin canvas for Grid info. The boxes are drawn with the same code the visitor page uses (public/js/info-boxes.js),
// so the canvas shows what visitors see. Each box has two parts on the canvas: the heading and the points. Each part
// can be dragged inside its box, double-clicked to type, and has its own settings in the panel on the right, like the
// elements of the page layout canvas. Click the box background for the box settings, or the background of the grid
// for the grid-wide settings. Nothing is saved until "Save grid info" is pressed.
import { h } from '/js/dom.js';
import { gridBoxElement, clampOffset } from '/js/info-boxes.js';
import { findTextStyle, textStyleCss } from '/js/fonts.js';
import { sizePx } from '/js/picture.js';
import { pictureEditor } from '/admin/picture-editor.js';

const MAX_BOXES = 12;
const MAX_RADIUS = 40;
const HISTORY_LIMIT = 100;
const COALESCE_MS = 800;
const DRAG_THRESHOLD = 6;

const BULLET_CHOICES = [
  ['dot', 'Dot (circle)'],
  ['square', 'Square'],
  ['dash', 'Dash'],
  ['number', 'Numbers (1, 2, 3)'],
  ['none', 'None'],
];
const COLUMN_CHOICES = [1, 2, 3, 4].map((n) => [String(n), `${n} per row`]);
const SIZE_CHOICES = Array.from({ length: 21 }, (_, n) => [String(n * 2), n === 0 ? '0 · style size' : String(n * 2)]);
const BOX_LAYOUT_CHOICES = [
  ['stack', 'Stacked: heading above the points'],
  ['center', 'Centred'],
  ['split', 'Split: heading beside the points'],
  ['overlay', 'Overlay: text at the bottom of the picture'],
];
const HOVER_CHOICES = [
  ['none', 'None'],
  ['border', 'White border'],
  ['lift', 'Lift up'],
  ['zoom', 'Zoom in'],
  ['tilt', 'Cursor tilt (leans toward the pointer)'],
];
const NUMBER_SETTINGS = ['columns', 'headingSize', 'contentSize'];

// Text settings of one part. The box-level settings (background, corner radius, text position inside the box) live in
// the heading's style too, since the box has one style object.
const TEXT_FIELDS = { font: '', size: 0, width: 0, align: '', bold: false, italic: false, color: '' };
const DEFAULT_TEXT = { ...TEXT_FIELDS, offsetX: 0, offsetY: 0 };
const DEFAULT_BOX_STYLE = { ...DEFAULT_TEXT, vertical: '', background: '', radius: -1 };
const DEFAULT_PICTURE = { opacity: 40, posX: 50, posY: 50, zoom: 100 };
// Which saved object each part reads, and the canvas element that shows it.
const PART_KEY = { heading: 'style', points: 'contentStyle' };
const PART_ELEMENT = { heading: '.grid-heading', points: '.bullet-list, .grid-empty' };
const PART_TITLE = { box: 'Box settings', heading: 'Heading', points: 'Points' };

// Set while the canvas has changes that are not saved yet. The admin shell reads it before it switches tabs.
let hasUnsaved = false;
export function hasUnsavedGrid() {
  return hasUnsaved;
}
window.addEventListener('beforeunload', (event) => {
  if (!hasUnsaved) return;
  event.preventDefault();
  event.returnValue = '';
});

const clone = (value) => JSON.parse(JSON.stringify(value));
const newBoxId = () => `box-${Math.random().toString(36).slice(2, 10)}`;
const limitOffset = (value) => Math.round(clampOffset(value) * 10) / 10;

// Form controls ---------------------------------------------------------------

function selectField(text, choices, value, onChange) {
  const select = h(
    'select',
    { onchange: (event) => onChange(event.target.value) },
    choices.map(([option, label]) => h('option', { value: option }, label))
  );
  select.value = String(value);
  return h('label', { class: 'field' }, h('span', {}, text), select);
}

function checkField(text, checked, onChange) {
  return h(
    'label',
    { class: 'le-check' },
    h('input', { type: 'checkbox', checked: checked || undefined, onchange: (event) => onChange(event.target.checked) }),
    text
  );
}

// A checkbox that turns a colour on or off. Off stores an empty string, which means "not set".
function colourToggle(text, value, fallback, onSet) {
  const on = h('input', { type: 'checkbox', checked: Boolean(value) || undefined });
  const picker = h('input', {
    type: 'color',
    value: value || fallback,
    disabled: !value || undefined,
    oninput: (event) => onSet(event.target.value),
  });
  on.addEventListener('change', () => {
    picker.disabled = !on.checked;
    onSet(on.checked ? picker.value : '');
  });
  return h('label', { class: 'le-check' }, on, ` ${text}`, picker);
}

function rangeField(text, min, max, value, format, onInput, step = 1) {
  const output = h('output', {}, format(value));
  const input = h('input', {
    type: 'range',
    min: String(min),
    max: String(max),
    step: String(step),
    value: String(value),
    oninput: (event) => {
      const next = Number(event.target.value);
      output.textContent = format(next);
      onInput(next);
    },
  });
  return h('label', { class: 'field le-range' }, h('span', {}, text, ' ', output), input);
}

function textField(text, value, maxLength, onInput, role) {
  return h('label', { class: 'field' }, h('span', {}, text), h('input', { value, maxlength: String(maxLength), dataset: { role }, oninput: (event) => onInput(event.target.value) }));
}

function areaField(text, value, onInput, role) {
  return h(
    'label',
    { class: 'field' },
    h('span', {}, text),
    h('textarea', { rows: '6', maxlength: '4000', placeholder: 'One point per line', dataset: { role }, oninput: (event) => onInput(event.target.value) }, value)
  );
}

function group(title, children) {
  return h('section', { class: 'le-group' }, h('h4', { class: 'le-group-title' }, title), ...children);
}

// State -----------------------------------------------------------------------

// The text settings of a saved style, without its positions and box-level settings.
function textOf(style = {}) {
  return { ...DEFAULT_TEXT, font: style.font || '', size: style.size || 0, align: style.align || '', bold: style.bold === true, italic: style.italic === true, color: style.color || '' };
}

function startState(profile) {
  const info = profile.gridInfo || {};
  const firstStyle = (profile.textStyles || [])[0]?.id || '';
  return {
    selected: 'grid',
    part: 'box',
    settings: {
      columns: info.columns || 2,
      bullet: info.bullet || 'dot',
      headingStyle: info.headingStyle || firstStyle,
      headingAlign: info.headingAlign || 'left',
      headingSize: info.headingSize || 0,
      contentStyle: info.contentStyle || firstStyle,
      contentAlign: info.contentAlign || 'left',
      contentSize: info.contentSize || 0,
      radius: info.radius ?? 12,
      hover: info.hover || 'border',
      verticalAlign: info.verticalAlign || 'top',
    },
    boxes: (profile.gridBoxes || []).map((box) => ({
      id: box.id,
      title: box.title || '',
      layout: box.layout || 'stack',
      style: { ...DEFAULT_BOX_STYLE, ...(box.style || {}) },
      contentStyle: box.contentStyle ? { ...DEFAULT_TEXT, ...box.contentStyle } : textOf(box.style),
      items: (box.items || []).join('\n'),
      background: { url: box.background?.url || '', ...DEFAULT_PICTURE, ...(box.background || {}) },
      clear: false,
    })),
  };
}

function findBox(ctx, id) {
  return ctx.state.boxes.find((box) => box.id === id);
}

// Undo and redo. Each step is a copy of the settings and boxes. Quick repeated changes of the same kind are merged.
function snapshot(ctx) {
  return clone({ settings: ctx.state.settings, boxes: ctx.state.boxes });
}

function updateHistoryButtons(ctx) {
  ctx.undoButton.disabled = ctx.history.past.length === 0;
  ctx.redoButton.disabled = ctx.history.future.length === 0;
}

function checkpoint(ctx, key, force = false) {
  const history = ctx.history;
  const now = Date.now();
  const sameKind = !force && key === history.lastKey && now - history.lastAt < COALESCE_MS;
  history.lastAt = now;
  if (sameKind) return;
  history.past.push(snapshot(ctx));
  if (history.past.length > HISTORY_LIMIT) history.past.shift();
  history.future = [];
  history.lastKey = key;
  updateHistoryButtons(ctx);
}

function markDirty(ctx) {
  hasUnsaved = true;
  ctx.status.textContent = 'Unsaved changes';
}

function setSetting(ctx, key, value) {
  checkpoint(ctx, `setting:${key}`);
  const next = NUMBER_SETTINGS.includes(key) || key === 'radius' ? Number(value) : value;
  ctx.state.settings = { ...ctx.state.settings, [key]: next };
  markDirty(ctx);
  redraw(ctx);
}

// Changes one box. The patch is merged into the box; key groups repeated changes of the same field.
function updateBox(ctx, id, patch, key) {
  checkpoint(ctx, `box:${id}:${key}`);
  ctx.state.boxes = ctx.state.boxes.map((box) => (box.id === id ? { ...box, ...patch } : box));
  markDirty(ctx);
  redraw(ctx);
}

// Box-level settings (in the box's style): text position inside the box, background, corner radius.
function setBoxStyle(ctx, id, key, value) {
  const box = findBox(ctx, id);
  updateBox(ctx, id, { style: { ...box.style, [key]: value } }, `style:${key}`);
}

// Settings of one part (the heading or the points).
function setPartText(ctx, id, part, key, value) {
  const field = PART_KEY[part];
  const box = findBox(ctx, id);
  updateBox(ctx, id, { [field]: { ...box[field], [key]: value } }, `${field}:${key}`);
}

function reorder(ctx, order) {
  const current = ctx.state.boxes.map((box) => box.id);
  if (order.join() === current.join()) return;
  checkpoint(ctx, 'order', true);
  ctx.state.boxes = order.map((id) => findBox(ctx, id));
  markDirty(ctx);
  redraw(ctx);
}

function applySnapshot(ctx, snap) {
  ctx.history.lastKey = null;
  ctx.state.settings = snap.settings;
  ctx.state.boxes = snap.boxes;
  if (ctx.state.selected !== 'grid' && !findBox(ctx, ctx.state.selected)) select(ctx, 'grid');
  markDirty(ctx);
  updateHistoryButtons(ctx);
  redraw(ctx);
  renderPanel(ctx);
}

function undo(ctx) {
  if (!ctx.history.past.length) return;
  ctx.history.future.push(snapshot(ctx));
  applySnapshot(ctx, ctx.history.past.pop());
}

function redo(ctx) {
  if (!ctx.history.future.length) return;
  ctx.history.past.push(snapshot(ctx));
  applySnapshot(ctx, ctx.history.future.pop());
}

// Boxes ------------------------------------------------------------------------

function addBox(ctx) {
  if (ctx.state.boxes.length >= MAX_BOXES) {
    ctx.status.textContent = `You can add up to ${MAX_BOXES} boxes.`;
    return;
  }
  checkpoint(ctx, 'add', true);
  const box = {
    id: newBoxId(),
    title: 'New box',
    layout: 'stack',
    style: { ...DEFAULT_BOX_STYLE },
    contentStyle: { ...DEFAULT_TEXT },
    items: '',
    background: { url: '', ...DEFAULT_PICTURE },
    clear: false,
  };
  ctx.state.boxes = [...ctx.state.boxes, box];
  markDirty(ctx);
  redraw(ctx);
  select(ctx, box.id, 'box');
}

function deleteBox(ctx) {
  const id = ctx.state.selected;
  if (id === 'grid' || !findBox(ctx, id)) return;
  checkpoint(ctx, 'delete', true);
  ctx.state.boxes = ctx.state.boxes.filter((box) => box.id !== id);
  markDirty(ctx);
  redraw(ctx);
  select(ctx, 'grid');
}

// Moves the selected box one place up (-1) or down (+1). The saved order is the order on screen.
function moveBox(ctx, direction) {
  const id = ctx.state.selected;
  const order = ctx.state.boxes.map((box) => box.id);
  const from = order.indexOf(id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= order.length) return;
  [order[from], order[to]] = [order[to], order[from]];
  reorder(ctx, order);
}

// Selection and drawing -------------------------------------------------------

// Shows which box and which part is selected. Only the outlines change here; the canvas is not rebuilt.
function markSelection(ctx) {
  if (!ctx.grid) return;
  const { selected, part } = ctx.state;
  ctx.canvas.classList.toggle('is-grid-selected', selected === 'grid');
  for (const node of ctx.grid.querySelectorAll('.grid-box')) node.classList.toggle('is-selected', node.dataset.el === selected);
  for (const el of ctx.grid.querySelectorAll('[data-part]')) {
    el.classList.toggle('is-part-selected', el.closest('.grid-box')?.dataset.el === selected && el.dataset.part === part);
  }
  for (const old of ctx.grid.querySelectorAll('.gc-handle')) old.remove();
  if (selected !== 'grid' && (part === 'heading' || part === 'points')) addResizeHandle(ctx, selected, part);
}

// The square at the bottom right of the selected part. Dragging it changes the part's width, like the page layout canvas.
function addResizeHandle(ctx, id, part) {
  const box = ctx.grid.querySelector(`.grid-box[data-el="${id}"]`);
  const element = box?.querySelector(PART_ELEMENT[part]);
  if (!box || !element) return;
  const boxRect = box.getBoundingClientRect();
  const elRect = element.getBoundingClientRect();
  box.append(
    h('span', {
      class: 'gc-handle',
      dataset: { part },
      style: { left: `${elRect.right - boxRect.left}px`, top: `${elRect.bottom - boxRect.top}px` },
    })
  );
}

// Selects a box ('box'), or one part of it ('heading' or 'points'), or the grid ('grid').
function select(ctx, id, part = 'box') {
  ctx.state.selected = id;
  ctx.state.part = part;
  markSelection(ctx);
  updateToolbar(ctx);
  renderPanel(ctx);
}

function gridLook(settings, fonts, styles) {
  const heading = findTextStyle(styles, settings.headingStyle);
  const content = findTextStyle(styles, settings.contentStyle);
  const look = {
    heading: { ...textStyleCss(heading, fonts) },
    content: { ...textStyleCss(content, fonts) },
    bullet: settings.bullet,
    customFonts: fonts,
    box: { display: 'flex', flexDirection: 'column' },
  };
  look.heading.fontSize = sizePx(settings.headingSize) || look.heading.fontSize;
  look.content.fontSize = sizePx(settings.contentSize) || look.content.fontSize;
  return look;
}

// The box as the visitor page reads it: points split from the text, and no picture while it is being cleared.
function previewBox(box) {
  return {
    id: box.id,
    title: box.title,
    layout: box.layout,
    style: box.style,
    contentStyle: box.contentStyle,
    items: box.items
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
    background: box.clear ? { ...box.background, url: '' } : box.background,
  };
}

function drawCanvas(ctx) {
  const { settings, boxes } = ctx.state;
  const look = gridLook(settings, ctx.customFonts, ctx.styles);
  const hover = HOVER_CHOICES.some(([value]) => value === settings.hover) ? settings.hover : 'border';
  const nodes = boxes.map((box) => {
    const node = gridBoxElement(previewBox(box), look);
    node.classList.add('le-el');
    return node;
  });
  ctx.grid = h(
    'section',
    {
      class: `info-grid gc-grid hover-${hover}`,
      style: { '--grid-cols': String(settings.columns), '--box-radius': `${settings.radius}px` },
      'aria-label': 'Grid info boxes',
    },
    nodes.length ? nodes : h('p', { class: 'gc-empty' }, 'No boxes yet. Press Add box to make one.')
  );
  ctx.canvas.replaceChildren(ctx.grid);
  markSelection(ctx);
}

function updateToolbar(ctx) {
  const onBox = ctx.state.selected !== 'grid';
  const index = ctx.state.boxes.findIndex((box) => box.id === ctx.state.selected);
  ctx.moveUp.disabled = !onBox || index <= 0;
  ctx.moveDown.disabled = !onBox || index === ctx.state.boxes.length - 1;
  ctx.deleteButton.disabled = !onBox;
  ctx.count.textContent = `${ctx.state.boxes.length} of ${MAX_BOXES} boxes`;
  updateHistoryButtons(ctx);
}

function redraw(ctx) {
  drawCanvas(ctx);
  updateToolbar(ctx);
}

// Properties panel ------------------------------------------------------------

function renderPanel(ctx) {
  const { selected, part } = ctx.state;
  const box = selected === 'grid' ? null : findBox(ctx, selected);
  if (!box) {
    ctx.props.replaceChildren(h('h3', { class: 'le-props-title' }, 'Grid settings'), ...gridSettingsGroups(ctx));
    return;
  }
  ctx.props.replaceChildren(h('h3', { class: 'le-props-title' }, PART_TITLE[part] || PART_TITLE.box), ...partGroups(ctx, box, part));
}

function gridSettingsGroups(ctx) {
  const { settings } = ctx.state;
  const styleOptions = (ctx.styles || []).map((style) => [style.id, style.name]);
  const set = (key) => (value) => setSetting(ctx, key, value);
  return [
    group('Layout', [
      selectField('Boxes per row', COLUMN_CHOICES, settings.columns, set('columns')),
      selectField('Bullet style', BULLET_CHOICES, settings.bullet, set('bullet')),
      selectField('Hover effect', HOVER_CHOICES, settings.hover, set('hover')),
      rangeField('Corner radius', 0, MAX_RADIUS, settings.radius, (value) => `${value}px`, set('radius')),
    ]),
    group('Heading', [
      selectField('Text style', styleOptions, settings.headingStyle, set('headingStyle')),
      selectField('Size (0 = style size)', SIZE_CHOICES, settings.headingSize, set('headingSize')),
    ]),
    group('Points', [
      selectField('Text style', styleOptions, settings.contentStyle, set('contentStyle')),
      selectField('Size (0 = style size)', SIZE_CHOICES, settings.contentSize, set('contentSize')),
    ]),
  ];
}

// The panel for the selected part: the heading (its text and style), the points (their text and style), or the box.
function partGroups(ctx, box, part) {
  if (part === 'heading') {
    return [
      group('Heading text', [textField('Heading', box.title, 60, (value) => updateBox(ctx, box.id, { title: value }, 'title'), 'title')]),
      group('Text style of the heading', textStyleFields(ctx, box.id, 'heading')),
    ];
  }
  if (part === 'points') {
    return [
      group('Points', [areaField('Points (one per line)', box.items, (value) => updateBox(ctx, box.id, { items: value }, 'items'), 'items')]),
      group('Text style of the points', textStyleFields(ctx, box.id, 'points')),
    ];
  }
  return boxGroups(ctx, box);
}

// Font, size, alignment, bold, italic, colour, plus reset buttons, for one part. The same controls for both parts.
function textStyleFields(ctx, id, part) {
  const st = findBox(ctx, id)[PART_KEY[part]];
  const set = (key, value) => setPartText(ctx, id, part, key, value);
  return [
    selectField('Font', [['', 'Grid default'], ...ctx.fonts], st.font, (value) => set('font', value)),
    rangeField('Size (0 = grid default)', 0, 40, st.size, (value) => (value ? `${value}px step` : 'grid default'), (value) => set('size', value), 2),
    rangeField('Width (% of box, 0 = auto)', 0, 100, st.width, (value) => (value ? `${value}%` : 'auto'), (value) => set('width', value)),
    h('div', { class: 'le-flags' }, checkField('Bold', st.bold, (on) => set('bold', on)), checkField('Italic', st.italic, (on) => set('italic', on))),
    colourToggle('Custom text colour', st.color, '#ffffff', (value) => set('color', value)),
    h(
      'div',
      { class: 'row-actions' },
      h('button', { type: 'button', class: 'ghost small', onclick: () => resetPartPosition(ctx, id, part) }, 'Reset position'),
      h('button', { type: 'button', class: 'ghost small', onclick: () => resetPartText(ctx, id, part) }, 'Reset text style')
    ),
  ];
}

function boxGroups(ctx, box) {
  const id = box.id;
  const picture = pictureEditor({
    url: box.clear ? '' : box.background.url,
    focus: box.background,
    frameClass: 'pe-box',
    sample: { title: box.title || 'Heading', text: 'One point from this box' },
    onApply: (file, settings) => {
      if (!file) {
        updateBox(ctx, id, { background: { ...box.background, ...settings }, clear: false }, 'picture');
        return saveNow(ctx);
      }
      if (!ctx.savedIds.has(id)) return notifyFirst(ctx);
      return ctx.onUpload(id, file, settings);
    },
    onRemove: () => {
      updateBox(ctx, id, { clear: true, background: { ...box.background, url: '' } }, 'picture');
      return saveNow(ctx);
    },
  });
  return [
    group('Box', [
      selectField('Layout of this box', BOX_LAYOUT_CHOICES, box.layout, (value) => updateBox(ctx, id, { layout: value }, 'layout')),
      colourToggle('Background colour', box.style.background, '#000000', (value) => setBoxStyle(ctx, id, 'background', value)),
      rangeField('Corner radius', -1, MAX_RADIUS, box.style.radius, (value) => (value < 0 ? 'grid default' : `${value}px`), (value) => setBoxStyle(ctx, id, 'radius', value)),
      h('p', { class: 'muted le-hint' }, 'Click the heading or the points on the canvas to edit each one.'),
    ]),
    group('Picture', [picture]),
  ];
}

function resetPartPosition(ctx, id, part) {
  const field = PART_KEY[part];
  checkpoint(ctx, `reset-position:${id}:${part}`, true);
  const box = findBox(ctx, id);
  ctx.state.boxes = ctx.state.boxes.map((item) => (item.id === id ? { ...item, [field]: { ...box[field], offsetX: 0, offsetY: 0 } } : item));
  markDirty(ctx);
  redraw(ctx);
  renderPanel(ctx);
}

function resetPartText(ctx, id, part) {
  const field = PART_KEY[part];
  checkpoint(ctx, `reset-text:${id}:${part}`, true);
  const box = findBox(ctx, id);
  ctx.state.boxes = ctx.state.boxes.map((item) => (item.id === id ? { ...item, [field]: { ...box[field], ...TEXT_FIELDS } } : item));
  markDirty(ctx);
  redraw(ctx);
  renderPanel(ctx);
}

function notifyFirst(ctx) {
  ctx.status.textContent = 'Save the grid first, then add the picture';
}

// Canvas pointer and keyboard -------------------------------------------------

// Pressing a part (heading or points) moves that part; pressing elsewhere in a box moves the box through the grid.
// A press without a move only selects.
function startPointer(ctx, event) {
  if (event.button !== 0 || event.target.isContentEditable) return;
  ctx.canvas.focus({ preventScroll: true });
  if (event.target.classList?.contains('gc-handle')) {
    const box = event.target.closest('.grid-box');
    startResize(ctx, event, box, event.target.dataset.part);
    return;
  }
  const node = event.target.closest?.('.grid-box');
  if (!node || !ctx.grid.contains(node)) {
    select(ctx, 'grid');
    return;
  }
  const partEl = event.target.closest('[data-part]');
  if (partEl && node.contains(partEl)) {
    startPartDrag(ctx, event, node, partEl.dataset.part);
    return;
  }
  startBoxDrag(ctx, event, node);
}

// Drags one part inside its box. The part follows the pointer live; the new place is saved on release.
function startPartDrag(ctx, event, box, part) {
  const id = box.dataset.el;
  const element = box.querySelector(PART_ELEMENT[part]);
  const field = PART_KEY[part];
  const current = findBox(ctx, id)[field];
  const rect = box.getBoundingClientRect();
  const start = { x: event.clientX, y: event.clientY };
  let offset = { x: current.offsetX || 0, y: current.offsetY || 0 };
  let dragging = false;
  const move = (moveEvent) => {
    if (!dragging) {
      if (Math.hypot(moveEvent.clientX - start.x, moveEvent.clientY - start.y) < DRAG_THRESHOLD) return;
      dragging = true;
      element.classList.add('is-moving');
    }
    offset = {
      x: limitOffset((current.offsetX || 0) + ((moveEvent.clientX - start.x) / rect.width) * 100),
      y: limitOffset((current.offsetY || 0) + ((moveEvent.clientY - start.y) / rect.height) * 100),
    };
    element.style.left = `${offset.x}%`;
    element.style.top = `${offset.y}%`;
  };
  const finish = () => {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', finish);
    document.removeEventListener('pointercancel', finish);
    element.classList.remove('is-moving');
    if (!dragging) {
      select(ctx, id, part);
      return;
    }
    updateBox(ctx, id, { [field]: { ...findBox(ctx, id)[field], offsetX: offset.x, offsetY: offset.y } }, `position:${part}`);
    select(ctx, id, part);
  };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', finish);
  document.addEventListener('pointercancel', finish);
}

// Dragging the handle changes the width of the part, as a share of the box width. Released, it is saved.
function startResize(ctx, event, box, part) {
  const id = box.dataset.el;
  const element = box.querySelector(PART_ELEMENT[part]);
  const field = PART_KEY[part];
  const boxWidth = box.getBoundingClientRect().width;
  const startWidth = element.getBoundingClientRect().width;
  const startX = event.clientX;
  let width = findBox(ctx, id)[field].width || 0;
  const move = (moveEvent) => {
    width = Math.round(Math.min(100, Math.max(10, ((startWidth + moveEvent.clientX - startX) / boxWidth) * 100)));
    element.style.width = `${width}%`;
  };
  const finish = () => {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', finish);
    document.removeEventListener('pointercancel', finish);
    updateBox(ctx, id, { [field]: { ...findBox(ctx, id)[field], width } }, `width:${part}`);
    select(ctx, id, part);
  };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', finish);
  document.addEventListener('pointercancel', finish);
}

// Drags a whole box to a new place in the grid. The saved order is the order on screen.
function startBoxDrag(ctx, event, node) {
  const id = node.dataset.el;
  const start = { x: event.clientX, y: event.clientY };
  let dragging = false;
  const move = (moveEvent) => {
    if (!dragging) {
      if (Math.hypot(moveEvent.clientX - start.x, moveEvent.clientY - start.y) < DRAG_THRESHOLD) return;
      dragging = true;
      node.classList.add('is-dragging');
    }
    const under = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)?.closest('.grid-box');
    if (!under || under === node || !ctx.grid.contains(under)) return;
    const nodes = [...ctx.grid.children];
    if (nodes.indexOf(node) < nodes.indexOf(under)) under.after(node);
    else under.before(node);
  };
  const finish = () => {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', finish);
    document.removeEventListener('pointercancel', finish);
    if (!dragging) {
      select(ctx, id, 'box');
      return;
    }
    node.classList.remove('is-dragging');
    reorder(
      ctx,
      [...ctx.grid.children].map((child) => child.dataset.el)
    );
    select(ctx, id, 'box');
  };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', finish);
  document.addEventListener('pointercancel', finish);
}

// Double-click the heading or the points to type in place. Each line of the points is one point.
// Typing does not redraw the canvas (that would drop the cursor); the panel's fields are updated when editing ends.
function startInlineEdit(ctx, event) {
  const partEl = event.target.closest?.('[data-part]');
  const box = event.target.closest?.('.grid-box');
  if (!partEl || !box || !ctx.grid.contains(box)) return;
  const id = box.dataset.el;
  const part = partEl.dataset.part;
  select(ctx, id, part);
  if (partEl.classList.contains('grid-empty')) return;
  const isHeading = part === 'heading';
  partEl.contentEditable = 'true';
  partEl.focus();
  const range = document.createRange();
  range.selectNodeContents(partEl);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  partEl.addEventListener('input', () => {
    if (isHeading) editInline(ctx, id, { title: typedText(partEl) }, 'title');
    else editInline(ctx, id, { items: typedLines(partEl) }, 'items');
  });
  partEl.addEventListener('keydown', (keyEvent) => {
    if (keyEvent.key === 'Escape' || (keyEvent.key === 'Enter' && isHeading)) {
      keyEvent.preventDefault();
      partEl.blur();
    }
  });
  partEl.addEventListener('blur', () => {
    partEl.contentEditable = 'false';
    syncPanelFields(ctx, id);
  });
}

// The characters as typed. innerText would return the text after the heading's uppercase style is applied.
function typedText(el) {
  return el.textContent.replace(/\s+/g, ' ').trim();
}

// One point per list item (or per typed line); empty lines are dropped.
function typedLines(el) {
  return Array.from(el.childNodes)
    .map((node) => (node.nodeName === 'BR' ? '' : node.textContent.trim()))
    .filter(Boolean)
    .join('\n');
}

// Changes text without redrawing the canvas, so the cursor stays where it is.
function editInline(ctx, id, patch, key) {
  checkpoint(ctx, `inline:${id}:${key}`);
  ctx.state.boxes = ctx.state.boxes.map((box) => (box.id === id ? { ...box, ...patch } : box));
  markDirty(ctx);
}

// After inline editing, the heading and points fields in the panel show the new text.
function syncPanelFields(ctx, id) {
  const box = findBox(ctx, id);
  if (!box || ctx.state.selected !== id) return;
  const title = ctx.props.querySelector('[data-role="title"]');
  const items = ctx.props.querySelector('[data-role="items"]');
  if (title) title.value = box.title;
  if (items) items.value = box.items;
}

// Saving ----------------------------------------------------------------------

// Text settings with numbers where the server expects numbers.
function savedStyle(style) {
  return {
    ...style,
    size: Number(style.size) || 0,
    width: Number(style.width) || 0,
    offsetX: clampOffset(style.offsetX),
    offsetY: clampOffset(style.offsetY),
  };
}

// Builds the grid settings and boxes in the shape the server reads, then hands them to the admin to save.
function saveNow(ctx) {
  const { settings, boxes } = ctx.state;
  const gridInfo = {
    ...settings,
    columns: Number(settings.columns),
    headingSize: Number(settings.headingSize),
    contentSize: Number(settings.contentSize),
    radius: Number(settings.radius),
  };
  const gridBoxes = boxes.map((box) => ({
    id: box.id,
    title: box.title,
    layout: box.layout,
    style: { ...savedStyle(box.style), radius: Number(box.style.radius) },
    contentStyle: savedStyle(box.contentStyle),
    items: box.items,
    clear: box.clear,
    opacity: box.background.opacity,
    posX: box.background.posX,
    posY: box.background.posY,
    zoom: box.background.zoom,
  }));
  return ctx.onSave(gridInfo, gridBoxes);
}

// Entry point -----------------------------------------------------------------

// profile: the saved profile. fonts: [id, label] pairs for the font menu. onSave(gridInfo, gridBoxes) saves the grid.
// onUpload(boxId, file, settings) adds a picture to a saved box.
export function gridEditorCard({ profile, fonts, onSave, onUpload }) {
  hasUnsaved = false;
  const ctx = {
    fonts,
    styles: profile.textStyles || [],
    customFonts: profile.customFonts || [],
    savedIds: new Set((profile.gridBoxes || []).map((box) => box.id)),
    onSave,
    onUpload,
    state: startState(profile),
    history: { past: [], future: [], lastKey: null, lastAt: 0 },
    grid: null,
    status: h('span', { class: 'le-status muted' }, 'Saved'),
    count: h('span', { class: 'muted le-hint' }),
    canvas: h('div', { class: 'le-canvas gc-canvas', tabindex: '0', role: 'group', 'aria-label': 'Grid info canvas' }),
    props: h('div', { class: 'le-props' }),
  };
  ctx.undoButton = h('button', { type: 'button', title: 'Undo (Ctrl+Z)', onclick: () => undo(ctx) }, 'Undo');
  ctx.redoButton = h('button', { type: 'button', title: 'Redo (Ctrl+Y)', onclick: () => redo(ctx) }, 'Redo');
  ctx.moveUp = h('button', { type: 'button', onclick: () => moveBox(ctx, -1) }, 'Move up');
  ctx.moveDown = h('button', { type: 'button', onclick: () => moveBox(ctx, 1) }, 'Move down');
  ctx.deleteButton = h('button', { type: 'button', class: 'danger small', onclick: () => deleteBox(ctx) }, 'Delete box');

  ctx.canvas.addEventListener('pointerdown', (event) => startPointer(ctx, event));
  ctx.canvas.addEventListener('dblclick', (event) => startInlineEdit(ctx, event));
  ctx.canvas.addEventListener('keydown', (event) => {
    const modifier = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (modifier && key === 'z' && !event.shiftKey) {
      event.preventDefault();
      undo(ctx);
    } else if (modifier && (key === 'y' || (key === 'z' && event.shiftKey))) {
      event.preventDefault();
      redo(ctx);
    }
  });

  redraw(ctx);
  renderPanel(ctx);

  return h(
    'section',
    { class: 'card le-card gc-card' },
    h(
      'div',
      { class: 'le-head' },
      h('h2', {}, 'Grid info canvas'),
      h(
        'div',
        { class: 'le-head-actions' },
        ctx.status,
        h('button', { type: 'button', class: 'primary', onclick: () => saveNow(ctx) }, 'Save grid info')
      )
    ),
    h(
      'div',
      { class: 'le-toolbar' },
      ctx.undoButton,
      ctx.redoButton,
      h('button', { type: 'button', onclick: () => addBox(ctx) }, 'Add box'),
      ctx.moveUp,
      ctx.moveDown,
      ctx.deleteButton,
      h('button', { type: 'button', onclick: () => select(ctx, 'grid') }, 'Grid settings')
    ),
    h(
      'div',
      { class: 'le-hint-row' },
      h('p', { class: 'muted le-hint' }, 'Drag the heading or the points inside a box. Double-click to type. Click the box background for the box settings.'),
      ctx.count
    ),
    h('div', { class: 'le-body' }, h('div', { class: 'le-stage' }, ctx.canvas), ctx.props)
  );
}
