'use strict';

// Typography and grid settings shared by the visitor page and the admin panel.
// Fonts are either built-in keys (see BUILTIN_FONTS) or "custom:<id>" for fonts uploaded in the Fonts tab.

const crypto = require('crypto');
const { httpError } = require('./errors');

const BUILTIN_FONTS = [
  ['anton', 'Anton (bold)'],
  ['bebas', 'Bebas Neue'],
  ['oswald', 'Oswald'],
  ['inter', 'Inter (clean sans)'],
  ['montserrat', 'Montserrat'],
  ['playfair', 'Playfair Display (serif)'],
  ['pacifico', 'Pacifico (script)'],
  ['courier', 'Courier Prime (typewriter)'],
];
const BUILTIN_FONT_KEYS = BUILTIN_FONTS.map(([key]) => key);
const ALIGNS = ['left', 'center', 'right'];
const TRANSFORMS = ['none', 'uppercase', 'capitalize'];
const WEIGHTS = [300, 400, 500, 600, 700];
const BULLETS = ['dot', 'square', 'dash', 'number', 'none'];
const GRID_MAX_BOXES = 12;
const MAX_TEXT_STYLES = 30;
const MAX_CUSTOM_FONTS = 12;

const DEFAULT_TEXT_STYLES = [
  { id: 'heading', name: 'Heading', font: 'anton', size: 32, weight: 400, align: 'left', transform: 'uppercase' },
  { id: 'body', name: 'Body text', font: 'inter', size: 16, weight: 400, align: 'left', transform: 'none' },
  { id: 'label', name: 'Label', font: 'courier', size: 14, weight: 700, align: 'left', transform: 'none' },
];

const HOVER_EFFECTS = ['none', 'border', 'lift', 'zoom', 'tilt'];
const PHOTO_HOVER_EFFECTS = ['none', 'zoom', 'glow', 'border', 'tilt'];
const MAX_BOX_RADIUS = 40;

const DEFAULT_GRID_INFO = {
  columns: 2,
  headingStyle: 'heading',
  contentStyle: 'body',
  headingAlign: 'left',
  contentAlign: 'left',
  bullet: 'dot',
  headingSize: 0, // 0 = use the text style's size; 2, 4 … 40 = size
  contentSize: 0,
  radius: 12,
  hover: 'border',
  verticalAlign: 'top',
};

const VERTICAL_POSITIONS = ['top', 'middle', 'bottom'];
// Layout of one grid box: stacked (heading above points), centred, split (heading beside points), overlay (text at the bottom).
const BOX_LAYOUTS = ['stack', 'center', 'split', 'overlay'];

function oneOf(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

// Text sizes are even numbers from 0 (the text style's size) to 40.
function clampSize(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(40, Math.max(0, Math.round(number / 2) * 2)) : 0;
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : fallback;
}

function cleanText(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

// A font key is valid when it is built in or refers to an uploaded font.
function isKnownFont(key, customFonts) {
  if (BUILTIN_FONT_KEYS.includes(key)) return true;
  return typeof key === 'string' && key.startsWith('custom:') && customFonts.some((f) => `custom:${f.id}` === key);
}

// Text styles: a named font, size, weight, alignment and case. Other sections point at one by id.
function parseTextStyles(input, customFonts = []) {
  if (!Array.isArray(input)) throw httpError(400, 'Text styles must be a list');
  if (input.length > MAX_TEXT_STYLES) throw httpError(400, `Up to ${MAX_TEXT_STYLES} text styles`);
  const seen = new Set();
  return input.map((entry) => {
    const name = cleanText(entry?.name, 40);
    if (!name) throw httpError(400, 'Every text style needs a name');
    let id = cleanText(entry.id, 40).replace(/[^a-z0-9-]/gi, '').toLowerCase();
    if (!id || seen.has(id)) id = crypto.randomUUID().slice(0, 8);
    seen.add(id);
    const font = isKnownFont(entry.font, customFonts) ? entry.font : 'inter';
    return {
      id,
      name,
      font,
      size: clampNumber(entry.size, 10, 120, 16),
      weight: WEIGHTS.includes(Number(entry.weight)) ? Number(entry.weight) : 400,
      align: oneOf(entry.align, ALIGNS, 'left'),
      transform: oneOf(entry.transform, TRANSFORMS, 'none'),
    };
  });
}

// Grid settings: how many boxes sit in a row, and which text style and alignment each part uses.
function parseGridInfo(input, styles) {
  const source = input && typeof input === 'object' ? input : {};
  const ids = styles.map((style) => style.id);
  return {
    columns: clampNumber(source.columns, 1, 4, DEFAULT_GRID_INFO.columns),
    headingStyle: ids.includes(source.headingStyle) ? source.headingStyle : DEFAULT_GRID_INFO.headingStyle,
    contentStyle: ids.includes(source.contentStyle) ? source.contentStyle : DEFAULT_GRID_INFO.contentStyle,
    headingAlign: oneOf(source.headingAlign, ALIGNS, DEFAULT_GRID_INFO.headingAlign),
    contentAlign: oneOf(source.contentAlign, ALIGNS, DEFAULT_GRID_INFO.contentAlign),
    bullet: oneOf(source.bullet, BULLETS, DEFAULT_GRID_INFO.bullet),
    headingSize: clampSize(source.headingSize),
    contentSize: clampSize(source.contentSize),
    verticalAlign: oneOf(source.verticalAlign, VERTICAL_POSITIONS, DEFAULT_GRID_INFO.verticalAlign),
    radius: clampNumber(source.radius, 0, MAX_BOX_RADIUS, DEFAULT_GRID_INFO.radius),
    hover: oneOf(source.hover, HOVER_EFFECTS, DEFAULT_GRID_INFO.hover),
  };
}

// Photo hover effect for the profile photo on the visitor page.
function parsePhotoHover(value) {
  return oneOf(value, PHOTO_HOVER_EFFECTS, 'none');
}

// Items may arrive as a list or as text with one item per line.
function itemsFrom(value) {
  const lines = Array.isArray(value) ? value : String(value ?? '').split(/\r?\n/);
  return lines.map((line) => cleanText(String(line), 160)).filter(Boolean).slice(0, 30);
}

// Per-box look: a font, size, bold, italic, alignment, text colour, background colour and corner radius.
// Empty or -1 values mean 'use the Grid info setting'.
const HEX = /^#[0-9a-f]{6}$/i;
function parseBoxStyle(source, customFonts = []) {
  const src = source && typeof source === 'object' ? source : {};
  return {
    font: src.font && isKnownFont(src.font, customFonts) ? src.font : '',
    size: clampSize(src.size),
    width: clampNumber(src.width, 0, 100, 0),
    bold: src.bold === true,
    italic: src.italic === true,
    align: ALIGNS.includes(src.align) ? src.align : '',
    vertical: VERTICAL_POSITIONS.includes(src.vertical) ? src.vertical : '',
    // Where the text block sits inside the box, as a percentage of the block's size (-40 to 40).
    offsetX: clampNumber(src.offsetX, -100, 100, 0),
    offsetY: clampNumber(src.offsetY, -100, 100, 0),
    color: typeof src.color === 'string' && HEX.test(src.color) ? src.color : '',
    background: typeof src.background === 'string' && HEX.test(src.background) ? src.background : '',
    radius: clampNumber(src.radius, -1, MAX_BOX_RADIUS, -1),
  };
}

// Where a picture sits in its frame: horizontal and vertical position (0 to 100 percent) and zoom (100 to 300 percent).
function parseFocus(source, previous = {}) {
  const src = source && typeof source === 'object' ? source : {};
  return {
    opacity: clampNumber(src.opacity ?? previous.opacity, 0, 100, 40),
    posX: clampNumber(src.posX ?? previous.posX, 0, 100, 50),
    posY: clampNumber(src.posY ?? previous.posY, 0, 100, 50),
    zoom: clampNumber(src.zoom ?? previous.zoom, 100, 300, 100),
  };
}

// Each grid box keeps its picture (url and settings) unless the entry asks to clear it.
function parseGridBoxes(input, current = [], customFonts = []) {
  if (!Array.isArray(input)) throw httpError(400, 'Grid boxes must be a list');
  if (input.length > GRID_MAX_BOXES) throw httpError(400, `Up to ${GRID_MAX_BOXES} boxes`);
  const before = new Map(current.map((box) => [box.id, box]));
  return input.map((entry) => {
    const title = cleanText(entry?.title, 60);
    if (!title) throw httpError(400, 'Every box needs a heading');
    const id = /^[a-z0-9-]{3,40}$/.test(entry.id || '') ? entry.id : crypto.randomUUID().slice(0, 10);
    const previous = before.get(id)?.background || {};
    const url = entry.clear === true ? '' : previous.url || '';
    const layout = oneOf(entry.layout, BOX_LAYOUTS, 'stack');
    const style = parseBoxStyle(entry.style, customFonts);
    // The points have their own text settings (font, size, position...). The heading keeps using style.
    const contentStyle = parseBoxStyle(entry.contentStyle, customFonts);
    return { id, title, layout, style, contentStyle, items: itemsFrom(entry.items), background: { url, ...parseFocus(entry, previous) } };
  });
}

// Grid boxes saved before the Grid info page existed: the old skills, tools, services and more-information fields.
function legacyGridBoxes(profile) {
  const lines = (text) => String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
  return [
    { id: 'skills', title: 'Skills', items: profile.skills || [], background: profile.boxBackgrounds?.skills || { url: '', opacity: 40 } },
    { id: 'tools', title: 'Tools used', items: profile.tools || [], background: profile.boxBackgrounds?.tools || { url: '', opacity: 40 } },
    { id: 'services', title: 'Services', items: profile.services || [], background: profile.boxBackgrounds?.services || { url: '', opacity: 40 } },
    { id: 'more', title: 'More information', items: lines(profile.moreInfo), background: profile.boxBackgrounds?.more || { url: '', opacity: 40 } },
  ];
}

// Uploaded fonts are added by the server only. A font record is { id, name, url }.
function fontNameFrom(value) {
  return cleanText(value, 40) || 'Custom font';
}

module.exports = {
  BUILTIN_FONTS,
  BUILTIN_FONT_KEYS,
  ALIGNS,
  TRANSFORMS,
  WEIGHTS,
  BULLETS,
  GRID_MAX_BOXES,
  MAX_CUSTOM_FONTS,
  DEFAULT_TEXT_STYLES,
  DEFAULT_GRID_INFO,
  parseTextStyles,
  parseGridInfo,
  parsePhotoHover,
  parseGridBoxes,
  parseBoxStyle,
  parseFocus,
  legacyGridBoxes,
  isKnownFont,
  fontNameFrom,
};
