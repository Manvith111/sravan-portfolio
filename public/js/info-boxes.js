// The three boxes shown on the page: skills and tools, contact details, and more information.
// The visitor page and the admin canvas both build them here, so the editor shows exactly what visitors see.
import { h } from './dom.js';
import { contactLogo } from './logos.js';

export const INFO_BOX_IDS = ['skills', 'contact', 'more'];
export const INFO_BOX_TITLES = {
  skills: 'Skills & tools',
  contact: 'Contact details',
  more: 'More information',
};

const SAFE_HREF = /^(https?:|mailto:|tel:)/i;

// data: { skills: string[], more: string, contacts: [{ label, value, href, type }], links: boolean }
// links = false (admin canvas) shows contacts as plain text so clicking them does not leave the editor.
export function infoBoxElement(id, data) {
  const body = {
    skills: () =>
      h(
        'ul',
        { class: 'skills-list timeline' },
        ...((data.skills || []).length
          ? data.skills.map((skill) => h('li', {}, skill))
          : [h('li', { class: 'muted' }, 'Add skills and tools in the admin panel.')])
      ),
    contact: () => contactList(data),
    more: () => h('ul', { class: 'timeline' }, ...moreLines(data.more).map((line) => h('li', {}, line))),
  }[id]();

  return h(
    'div',
    { class: 'info-box', dataset: { el: id } },
    h('h2', { class: 'display info-box-title' }, INFO_BOX_TITLES[id]),
    body
  );
}

// One timeline entry per line of the more-information text. Splits on newline characters and drops empty lines.
function moreLines(text) {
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
    { class: 'contact-list timeline' },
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
