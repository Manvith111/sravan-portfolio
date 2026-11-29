'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseTextStyles,
  parseGridInfo,
  parseGridBoxes,
  legacyGridBoxes,
  DEFAULT_TEXT_STYLES,
} = require('../src/styles');

test('text styles keep a valid font and clamp size and weight', () => {
  const [style] = parseTextStyles([{ name: 'Big', font: 'anton', size: 500, weight: 123, align: 'centre', transform: 'shout' }]);
  assert.equal(style.font, 'anton');
  assert.equal(style.size, 120);
  assert.equal(style.weight, 400);
  assert.equal(style.align, 'left');
  assert.equal(style.transform, 'none');
});

test('text styles fall back to Inter for unknown fonts and need a name', () => {
  const [style] = parseTextStyles([{ name: 'Plain', font: 'comic-sans' }]);
  assert.equal(style.font, 'inter');
  assert.throws(() => parseTextStyles([{ name: '   ', font: 'inter' }]), /needs a name/);
});

test('uploaded fonts are accepted only when they exist', () => {
  const custom = [{ id: 'abc123', name: 'Mine', url: '/uploads/x.woff2' }];
  assert.equal(parseTextStyles([{ name: 'A', font: 'custom:abc123' }], custom)[0].font, 'custom:abc123');
  assert.equal(parseTextStyles([{ name: 'A', font: 'custom:missing' }], custom)[0].font, 'inter');
});

test('text style ids are safe and unique', () => {
  const styles = parseTextStyles([
    { id: 'Heading!', name: 'One' },
    { id: 'heading', name: 'Two' },
  ]);
  assert.equal(styles[0].id, 'heading');
  assert.notEqual(styles[1].id, 'heading');
});

test('grid info only points at styles that exist', () => {
  const info = parseGridInfo({ columns: 9, headingStyle: 'gone', contentStyle: 'body', bullet: 'star', headingAlign: 'right' }, DEFAULT_TEXT_STYLES);
  assert.equal(info.columns, 4);
  assert.equal(info.headingStyle, 'heading');
  assert.equal(info.contentStyle, 'body');
  assert.equal(info.bullet, 'dot');
  assert.equal(info.headingAlign, 'right');
});

test('grid boxes keep their picture unless cleared, and items split by line', () => {
  const current = [{ id: 'box-one', title: 'Old', items: [], background: { url: '/uploads/a.jpg', opacity: 30 } }];
  const [kept] = parseGridBoxes([{ id: 'box-one', title: 'Skills', items: 'Grading\n\nStorytelling', opacity: 60 }], current);
  assert.equal(kept.background.url, '/uploads/a.jpg');
  assert.equal(kept.background.opacity, 60);
  assert.deepEqual(kept.items, ['Grading', 'Storytelling']);

  const [cleared] = parseGridBoxes([{ id: 'box-one', title: 'Skills', clear: true }], current);
  assert.equal(cleared.background.url, '');
});

test('grid boxes need a heading and a limited count', () => {
  assert.throws(() => parseGridBoxes([{ id: 'box-x', title: '' }]), /heading/);
  const many = Array.from({ length: 13 }, (_, i) => ({ id: `box-${i}`, title: `B${i}` }));
  assert.throws(() => parseGridBoxes(many), /Up to 12/);
});

test('old profile fields become the four default boxes', () => {
  const boxes = legacyGridBoxes({ skills: ['Grading'], tools: ['Resolve'], services: [], moreInfo: 'A\nB' });
  assert.deepEqual(boxes.map((box) => box.title), ['Skills', 'Tools used', 'Services', 'More information']);
  assert.deepEqual(boxes[3].items, ['A', 'B']);
});
