// Text size levels 1 (smallest) to 20 (largest), in pixels. 0 means "use the style size".
export const SIZE_LEVEL_PX = [0, ...Array.from({ length: 20 }, (_, i) => Math.round(12 + i * 2.6))];

// Sizes are chosen as 0, 2, 4 … 40. Each step of two is one of the 20 pixel sizes above; 0 keeps the text style's size.
export function sizePx(value) {
  const step = Math.round(Number(value) / 2);
  return step > 0 && step < SIZE_LEVEL_PX.length ? `${SIZE_LEVEL_PX[step]}px` : '';
}

// Position, zoom and opacity for pictures on the visitor page. The admin preview uses the same method.
// Focus values: posX and posY (0 to 100 percent, the anchor for zoom), zoom (100 to 300 percent), opacity (0 to 100).

function num(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

// Background picture in a box or card: covers the frame, then zooms from the focus point.
export function pictureFocusStyle(focus = {}) {
  const x = num(focus.posX, 0, 100, 50);
  const y = num(focus.posY, 0, 100, 50);
  const zoom = num(focus.zoom, 100, 300, 100);
  const opacity = num(focus.opacity, 0, 100, 40);
  return {
    backgroundSize: 'cover',
    backgroundPosition: `${x}% ${y}%`,
    transformOrigin: `${x}% ${y}%`,
    transform: `scale(${zoom / 100})`,
    opacity: String(opacity / 100),
  };
}

// Picture element (an image): fills the frame, positioned and zoomed the same way.
export function focusStyle(focus = {}) {
  const x = num(focus.posX, 0, 100, 50);
  const y = num(focus.posY, 0, 100, 50);
  const zoom = num(focus.zoom, 100, 300, 100);
  return {
    objectFit: 'cover',
    objectPosition: `${x}% ${y}%`,
    transformOrigin: `${x}% ${y}%`,
    transform: `scale(${zoom / 100})`,
  };
}
