// Custom dropdowns for the admin panel, styled like the website: rounded, dark, orange accents.
// Each native <select> stays in the form (hidden), so its value, FormData and 'change' listeners keep working.
// The list is attached to <body> and positioned on screen, so panels that scroll never clip it.

const CHEVRON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';

const entries = new Map(); // native select -> entry
let openEntry = null;

function refreshLabel(entry) {
  const option = entry.select.selectedOptions[0] || entry.select.options[0];
  entry.label.textContent = option ? option.textContent : '';
}

function renderList(entry) {
  const { select, list } = entry;
  const options = Array.from(select.options).map((option, index) => {
    const item = document.createElement('li');
    item.className = 'dd-option';
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', String(option.selected));
    item.dataset.index = String(index);
    item.textContent = option.textContent;
    item.addEventListener('click', () => choose(entry, index));
    item.addEventListener('mousemove', () => setActive(entry, index));
    return item;
  });
  list.replaceChildren(...options);
  setActive(entry, Math.max(0, select.selectedIndex));
}

function setActive(entry, index) {
  entry.active = index;
  Array.from(entry.list.children).forEach((item, i) => item.classList.toggle('is-active', i === index));
  entry.list.children[index]?.scrollIntoView({ block: 'nearest' });
}

function place(entry) {
  const rect = entry.button.getBoundingClientRect();
  const { list } = entry;
  list.style.left = `${rect.left}px`;
  list.style.width = `${rect.width}px`;
  list.style.maxHeight = '280px';
  const height = Math.min(list.scrollHeight, 280);
  const below = window.innerHeight - rect.bottom - 8;
  const flip = below < height && rect.top > height;
  list.style.top = flip ? `${rect.top - height - 6}px` : `${rect.bottom + 6}px`;
}

function open(entry) {
  if (openEntry && openEntry !== entry) close(openEntry);
  renderList(entry);
  entry.list.hidden = false;
  place(entry);
  entry.button.setAttribute('aria-expanded', 'true');
  openEntry = entry;
}

function close(entry) {
  entry.list.hidden = true;
  entry.button.setAttribute('aria-expanded', 'false');
  if (openEntry === entry) openEntry = null;
}

function choose(entry, index) {
  const { select } = entry;
  if (select.selectedIndex !== index) {
    select.selectedIndex = index;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }
  refreshLabel(entry);
  close(entry);
  entry.button.focus();
}

function onButtonKey(entry, event) {
  const isOpen = entry.button.getAttribute('aria-expanded') === 'true';
  const count = entry.select.options.length;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (!isOpen) return open(entry);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    setActive(entry, (entry.active + step + count) % count);
  } else if (event.key === 'Enter' || event.key === ' ') {
    if (!isOpen) return;
    event.preventDefault();
    choose(entry, entry.active);
  } else if (event.key === 'Escape' && isOpen) {
    event.preventDefault();
    close(entry);
  } else if (event.key === 'Tab' && isOpen) {
    close(entry);
  }
}

function enhance(select) {
  if (select.dataset.dd === '1') return;
  select.dataset.dd = '1';
  select.classList.add('dd-native');

  const wrapper = document.createElement('div');
  wrapper.className = 'dd';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'dd-btn';
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-expanded', 'false');
  const label = document.createElement('span');
  label.className = 'dd-label';
  const arrow = document.createElement('span');
  arrow.className = 'dd-arrow';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.innerHTML = CHEVRON;
  button.append(label, arrow);
  const list = document.createElement('ul');
  list.className = 'dd-list';
  list.setAttribute('role', 'listbox');
  list.hidden = true;
  wrapper.append(button);
  select.before(wrapper);
  document.body.append(list);

  const entry = { select, wrapper, button, label, list, active: 0 };
  entries.set(select, entry);
  refreshLabel(entry);

  button.addEventListener('click', () => (button.getAttribute('aria-expanded') === 'true' ? close(entry) : open(entry)));
  button.addEventListener('keydown', (event) => onButtonKey(entry, event));
  // The native select can be changed or rebuilt by the page: keep the visible label in step.
  select.addEventListener('change', () => refreshLabel(entry));
  new MutationObserver(() => {
    refreshLabel(entry);
    if (openEntry === entry) renderList(entry);
  }).observe(select, { childList: true, subtree: true, characterData: true });
}

function sweep() {
  document.querySelectorAll('select:not([data-dd])').forEach(enhance);
  // Remove the custom parts of selects that were taken out of the page.
  for (const [select, entry] of entries) {
    if (select.isConnected) continue;
    if (openEntry === entry) openEntry = null;
    entry.wrapper.remove();
    entry.list.remove();
    entries.delete(select);
  }
}

export function enhanceSelects() {
  sweep();
  new MutationObserver(sweep).observe(document.body, { childList: true, subtree: true });

  document.addEventListener('pointerdown', (event) => {
    if (!openEntry) return;
    if (openEntry.wrapper.contains(event.target) || openEntry.list.contains(event.target)) return;
    close(openEntry);
  });
  // Close on any scroll outside the list, and on resize, so the list never floats in the wrong place.
  const closeOnMove = (event) => {
    if (openEntry && !openEntry.list.contains(event.target)) close(openEntry);
  };
  window.addEventListener('scroll', closeOnMove, true);
  window.addEventListener('resize', () => openEntry && close(openEntry));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && openEntry) close(openEntry);
  });
}
