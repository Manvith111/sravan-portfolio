// The three boxes shown on the page: skills and tools, contact details, and more information.
// The visitor page and the admin canvas both build them here, so the editor shows exactly what visitors see.
import { h } from './dom.js';
import { pictureFocusStyle, sizePx } from './picture.js';
import { fontStack } from './fonts.js';
import { contactLogo } from './logos.js';

export const INFO_BOX_IDS = ['skills', 'contact', 'more'];
export const INFO_BOX_TITLES = {
  skills: 'Skills & tools',
  contact: 'Contact details',
  more: 'More information',
};

const SAFE_HREF = /^(https?:|mailto:|tel:)/i;

// How far a heading or the points can be moved inside their box, in percent of the box's size.
const OFFSET_LIMIT = 100;
export function clampOffset(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(OFFSET_LIMIT, Math.max(-OFFSET_LIMIT, number)) : 0;
}

// data: { skills: string[], more: string, contacts: [{ label, value, href, type }], links: boolean }
// links = false (admin canvas) shows contacts as plain text so clicking them does not leave the editor.
export function infoBoxElement(id, data) {
  const body = {
    skills: () =>
      h(
        'ul',
        { class: 'skills-list info-timeline' },
        ...((data.skills || []).length
          ? data.skills.map((skill) => h('li', {}, skill))
          : [h('li', { class: 'muted' }, 'Add skills and tools in the admin panel.')])
      ),
    contact: () => contactList(data),
    more: () => h('ul', { class: 'info-timeline' }, ...moreLines(data.more).map((line) => h('li', {}, line))),
  }[id]();

  return h(
    'div',
    { class: 'info-box', dataset: { el: id } },
    h('h2', { class: 'display info-box-title' }, INFO_BOX_TITLES[id]),
    body
  );
}

// One text element (the heading or the points) with its own settings on top of the grid's look.
// base: the grid's style for that element. st: { font, size, align, bold, italic, color, offsetX, offsetY }.
function textLook(base, st = {}, customFonts = []) {
  const look = { ...base, position: 'relative' };
  if (st.font) look.fontFamily = fontStack(st.font, customFonts);
  look.fontSize = sizePx(st.size) || look.fontSize;
  if (st.width) look.width = `${Math.min(100, Math.max(10, Number(st.width) || 0))}%`;
  if (st.bold) look.fontWeight = '700';
  if (st.italic) look.fontStyle = 'italic';
  if (st.color) look.color = st.color;
  const x = clampOffset(st.offsetX);
  const y = clampOffset(st.offsetY);
  if (x || y) {
    look.left = `${x}%`;
    look.top = `${y}%`;
  }
  return look;
}

// The grid settings with this box's own settings applied.
// The heading uses box.style. The points use box.contentStyle, or box.style without its positions when that is missing.
// Box-level settings (background, corner radius, text position inside the box) come from box.style too.
function boxLook(box, grid) {
  const st = box.style || {};
  const { offsetX, offsetY, ...sharedText } = st;
  const heading = textLook(grid.heading, st, grid.customFonts);
  const content = textLook(grid.content, box.contentStyle || sharedText, grid.customFonts);
  const boxStyle = {};
  if (st.background) boxStyle.backgroundColor = st.background;
  if (typeof st.radius === 'number' && st.radius >= 0) boxStyle.borderRadius = `${st.radius}px`;
  return { heading, content, box: boxStyle };
}

// A box in the Grid info grid: a heading and a bulleted list (or a hint when empty). The two are separate
// elements, each moved by its own offset inside the box.
// box: { id, title, items, layout, style, contentStyle, background: { url, opacity, posX, posY, zoom } }
// grid: the grid-wide look: heading and content text styles, bullet, box padding, customFonts.
// The picture sits behind the text at the box's opacity (0 to 100).
export function gridBoxElement(box, grid) {
  const { heading, content, box: boxStyle } = boxLook(box, grid);
  const url = typeof box.background?.url === 'string' && /^\/uploads\/[\w.-]+$/.test(box.background.url) ? box.background.url : '';
  const items = Array.isArray(box.items) ? box.items : [];
  const bullet = grid.bullet || 'dot';
  const list = h(
    bullet === 'number' ? 'ol' : 'ul',
    { class: `bullet-list bullet-${bullet}`, dataset: { part: 'points' }, style: content },
    ...items.map((item) => h('li', {}, item))
  );
  // Layout of this box: stacked, centred, split (heading beside the points) or overlay (text over the bottom of the picture).
  const layout = ['stack', 'center', 'split', 'overlay'].includes(box.layout) ? box.layout : 'stack';
  const split = { display: 'grid', gridTemplateColumns: 'minmax(0, 0.9fr) minmax(0, 1.1fr)', columnGap: '20px', alignItems: 'start' };
  const layoutStyle = layout === 'split' ? split : layout === 'overlay' ? { justifyContent: 'flex-end' } : {};
  return h(
    'div',
    { class: `info-box grid-box layout-${layout}${url ? ' has-bg' : ''}`, dataset: { el: box.id }, style: { ...grid.box, ...layoutStyle, ...boxStyle } },
    url ? h('div', { class: 'grid-bg', 'aria-hidden': 'true', style: { backgroundImage: `url("${url}")`, ...pictureFocusStyle(box.background) } }) : null,
    h('h2', { class: 'grid-heading', dataset: { part: 'heading' }, style: heading }, box.title),
    items.length ? list : h('p', { class: 'grid-empty', dataset: { part: 'points' }, style: content }, 'Add items in the admin panel.')
  );
}

// One timeline entry per line of the more-information text. Splits on newline characters and drops empty lines.
export function moreLines(text) {
  const newline = String.fromCharCode(10);
  return String(text || '')
    .split(newline)
    .map((line) => line.trim())
    .filter(Boolean);
}

// One row per contact: a small logo, then the value (number, address or handle).
function contactList(data) {
  const contacts = data.contacts || [];
  if (!contacts.length) return h('p', { class: 'muted' }, 'Contact details appear here once added in the admin panel.');
  return h(
    'div',
    { class: 'contact-list info-timeline' },
    ...contacts.map((contact) => {
      const href = typeof contact.href === 'string' && SAFE_HREF.test(contact.href) ? contact.href : undefined;
      const inner = [h('span', { class: 'contact-logo' }, contactLogo(contact.type, 18)), h('span', { class: 'contact-value' }, contact.value || '')];
      if (data.links && href) {
        return h('a', { class: 'contact-line', href, target: /^https?:/i.test(href) ? '_blank' : undefined, rel: 'noopener', title: contact.label || '' }, ...inner);
      }
      return h('div', { class: 'contact-line', title: contact.label || '' }, ...inner);
    })
  );
}
