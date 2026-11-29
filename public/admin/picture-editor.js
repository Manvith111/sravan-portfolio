// A picture editor for the admin panel. Choosing a file only shows it here: nothing is uploaded or saved
// until the Apply button is pressed. The preview matches how the picture shows on the visitor page:
// opacity, zoom (100 to 300 percent) and the focus point (where the zoom is anchored).
import { h } from '/js/dom.js';

export function pictureEditor({ url = '', focus = {}, frameClass = '', sample = {}, onApply, onRemove }) {
  const saved = {
    opacity: clamp(focus.opacity ?? 40, 0, 100),
    posX: clamp(focus.posX ?? 50, 0, 100),
    posY: clamp(focus.posY ?? 50, 0, 100),
    zoom: clamp(focus.zoom ?? 100, 100, 300),
  };
  let shown = { ...saved };
  let pendingFile = null;
  let pendingUrl = '';

  const picture = h('div', { class: 'pe-picture', 'aria-hidden': 'true' });
  const frame = h(
    'div',
    { class: `pe-frame ${frameClass}`.trim() },
    picture,
    h('div', { class: 'pe-text' }, h('strong', {}, sample.title || 'Heading'), h('p', {}, sample.text || 'Sample point'))
  );

  // The preview uses the same method as the visitor page: cover, then zoom anchored at the focus point.
  function paint() {
    const source = pendingUrl || url;
    picture.style.backgroundImage = source ? `url("${source}")` : 'none';
    picture.style.transformOrigin = `${shown.posX}% ${shown.posY}%`;
    picture.style.transform = `scale(${shown.zoom / 100})`;
    picture.style.opacity = String(shown.opacity / 100);
    picture.style.backgroundPosition = `${shown.posX}% ${shown.posY}%`;
  }

  const range = (label, key, min, max, step) => {
    const input = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(shown[key]) });
    const output = h('output', {}, formatValue(key, shown[key]));
    input.addEventListener('input', () => {
      shown[key] = Number(input.value);
      output.textContent = formatValue(key, shown[key]);
      paint();
    });
    return {
      input,
      element: h('label', { class: 'field pe-range' }, h('span', {}, label), input, output),
      reset: () => {
        input.value = String(shown[key]);
        output.textContent = formatValue(key, shown[key]);
      },
    };
  };

  const opacity = range('Opacity', 'opacity', 0, 100, 5);
  const zoom = range('Zoom', 'zoom', 100, 300, 5);
  const posX = range('Focus left / right', 'posX', 0, 100, 1);
  const posY = range('Focus top / bottom', 'posY', 0, 100, 1);
  const ranges = [opacity, zoom, posX, posY];

  const fileInput = h('input', {
    type: 'file',
    accept: 'image/*',
    onchange: () => {
      const file = fileInput.files[0];
      if (!file) return;
      pendingFile = file;
      if (pendingUrl) URL.revokeObjectURL(pendingUrl);
      pendingUrl = URL.createObjectURL(file);
      paint();
    },
  });

  function discard() {
    shown = { ...saved };
    pendingFile = null;
    if (pendingUrl) URL.revokeObjectURL(pendingUrl);
    pendingUrl = '';
    fileInput.value = '';
    ranges.forEach((r) => r.reset());
    paint();
  }

  const hasChanges = () => pendingFile !== null || JSON.stringify(shown) !== JSON.stringify(saved);

  const controls = h(
    'div',
    { class: 'pe-controls' },
    h('label', { class: 'field' }, h('span', {}, 'Choose image (preview only until you press Apply)'), fileInput),
    ...ranges.map((r) => r.element),
    h(
      'p',
      { class: 'pe-status muted' },
      url || pendingUrl ? (hasChanges() ? 'Preview: not saved yet' : 'Saved') : 'No picture yet'
    ),
    h(
      'div',
      { class: 'row-actions' },
      h(
        'button',
        {
          type: 'button',
          class: 'primary',
          onclick: () => {
            if (!hasChanges()) return;
            return onApply(pendingFile, { ...shown });
          },
        },
        'Apply'
      ),
      h('button', { type: 'button', class: 'ghost', onclick: discard }, 'Discard changes'),
      url && onRemove ? h('button', { type: 'button', class: 'ghost', onclick: () => onRemove() }, 'Remove picture') : null
    )
  );

  paint();
  return h('div', { class: 'pe-wrap' }, frame, controls);
}

function clamp(value, min, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : min;
}

function formatValue(key, value) {
  if (key === 'zoom') return `${value}%`;
  if (key === 'posX' || key === 'posY') return `${value}%`;
  return `${value}%`;
}
