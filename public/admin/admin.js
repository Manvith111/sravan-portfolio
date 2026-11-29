import { h } from '/js/dom.js';
import { layoutEditorCard, hasUnsavedLayout } from '/admin/layout-editor.js';
import { gridEditorCard, hasUnsavedGrid } from '/admin/grid-editor.js';
import { enhanceSelects } from '/admin/dropdown.js';
import { BUILTIN_FONT_LABELS, customFontCss, fontStack, textStyleCss } from '/js/fonts.js';
import { pictureEditor } from '/admin/picture-editor.js';

const app = document.getElementById('app');
const state = { site: null, tab: 'profile', mediaCategoryId: null, experienceCategoryId: null, directUploads: false };

// Sidebar order and icons follow the reference design.
const TABS = [
  ['profile', 'Profile & photo', 'user-circle'],
  ['layout', 'Page layout', 'layout-grid'],
  ['media', 'Photos & videos', 'gallery'],
  ['gridinfo', 'Grid info', 'layout-grid'],
  ['categories', 'Categories', 'folder'],
  ['experience', 'Experience', 'briefcase'],
  ['contacts', 'Contacts', 'id-card'],
  ['messages', 'Feedback', 'message'],
  ['textstyles', 'Text styles', 'type'],
  ['fonts', 'Fonts', 'type'],
];

// Page heading shown above each section: optional eyebrow line, title and one-sentence description.
const PAGE_META = {
  profile: { eyebrow: 'Configuration / Hero & Identity', title: 'Profile & photo', desc: 'Configure visitor-facing header text, primary portrait framing, and video typography defaults.' },
  layout: { title: 'Page layout' },
  media: { title: 'Photos & videos' },
  categories: { title: 'Categories', desc: 'Manage portfolio sections, scroll interaction patterns, and timeline column structure.' },
  experience: { title: 'Experience', desc: 'Manage work history and chronological career milestones displayed on your public profile timeline.' },
  contacts: { eyebrow: 'Public display layer', title: 'Contacts', desc: 'Links and handles shown in the visitor Contact Details box.' },
  messages: { title: 'Feedback', desc: 'Read messages visitors sent. Choose which appear on the visitor page. Delete the rest. Emails are never shown on the site.' },
  fonts: { title: 'Fonts', desc: 'Upload your own fonts, then use them in Text styles, Grid info and Experience.' },
  gridinfo: { title: 'Grid info', desc: 'The boxes between the hero and Experience: how many, their text, alignment, bullets and background pictures.' },
  textstyles: { title: 'Text styles', desc: 'Named styles (font, size, weight, alignment, case) that any section of the site can use.' },
};

// Line icons (Lucide-style). Static strings only, so they are safe to insert as markup.
const ICONS = {
  'user-circle': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3"/><path d="M7 20.66V19a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v1.66"/>',
  'layout-grid': '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  gallery: '<rect x="2" y="6" width="15" height="14" rx="2"/><path d="M6 3h15a1 1 0 0 1 1 1v13"/><path d="m2 16 4-4 4 4 3-3 4 4"/><circle cx="7" cy="10" r="1.5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>',
  'id-card': '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M5.5 16a3.5 3.5 0 0 1 7 0"/><path d="M15 10h4M15 14h4"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="m9 10 2 2 4-4"/>',
  type: '<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>',
  'external-link': '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  'log-out': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
};

function icon(name) {
  const span = document.createElement('span');
  span.className = 'ico';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
  return span;
}

const EFFECTS = {
  media: [
    ['slide-row', 'Horizontal scroll row'],
    ['motion-track', 'Motion graphics scroll (pinned)'],
    ['depth-3d', '3D tilt on scroll'],
    ['grid', 'Grid view (YouTube style)'],
  ],
  experience: [['timeline', 'Timeline']],
};

const TITLE_FONTS = [
  ['anton', 'Anton (bold, default)'],
  ['courier', 'Courier Prime (typewriter)'],
  ['inter', 'Inter (clean sans)'],
];
const TITLE_SIZES = [
  ['small', 'Small'],
  ['medium', 'Medium'],
  ['large', 'Large'],
];
const COLUMN_CHOICES = [1, 2, 3, 4, 5, 6].map((n) => [String(n), `up to ${n} per row`]);
const TITLE_FONT_STACKS = {
  anton: "Anton, Impact, 'Arial Narrow', sans-serif",
  courier: "'Courier Prime', 'Courier New', monospace",
  inter: 'Inter, system-ui, sans-serif',
};
const TITLE_SIZE_PIXELS = { small: '16px', medium: '22px', large: '30px' };

const KIND_LABELS = { media: 'Photos & videos', experience: 'Experience' };

const CONTACT_TYPES = [
  ['whatsapp', 'WhatsApp'],
  ['instagram', 'Instagram'],
  ['email', 'Email'],
  ['phone', 'Phone'],
  ['linkedin', 'LinkedIn'],
  ['youtube', 'YouTube'],
  ['facebook', 'Facebook'],
  ['x', 'X'],
  ['website', 'Website'],
  ['other', 'Other link'],
];

// Network -------------------------------------------------------------------

function requestError(response, data) {
  const error = new Error(data.error || `Request failed (${response.status})`);
  error.status = response.status;
  return error;
}

async function api(path, { method = 'GET', body, form } = {}) {
  const init = { method, credentials: 'same-origin', headers: {} };
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  if (form) init.body = form;
  const response = await fetch(`/api/admin${path}`, init);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw requestError(response, data);
  return data;
}

function uploadWithProgress(path, formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/admin${path}`);
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    });
    xhr.addEventListener('load', () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        // Non-JSON responses (for example a proxy error page) keep the empty object; the status code decides.
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
        return;
      }
      const error = new Error(data.error || 'Upload failed');
      error.status = xhr.status;
      reject(error);
    });
    xhr.addEventListener('error', () => reject(new Error('Network error during upload')));
    xhr.send(formData);
  });
}

async function loadSite() {
  const [site, me] = await Promise.all([api('/site'), api('/me')]);
  state.site = site;
  state.directUploads = me.directUploads === true;
}

// On Supabase the server issues a one-time upload address for each file, and the browser sends the file
// straight there, so large videos skip the server's request size limit. Resolves to the stored name.
async function uploadDirect(file, field, onProgress) {
  const { name, url } = await api('/uploads/start', { method: 'POST', body: { filename: file.name, field } });
  await putWithProgress(url, file, onProgress);
  return name;
}

function putWithProgress(url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    });
    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }
      reject(new Error('Upload failed. Try again.'));
    });
    xhr.addEventListener('error', () => reject(new Error('Network error during upload')));
    xhr.send(file);
  });
}

// Feedback helpers ------------------------------------------------------------

function notify(message, isError = false) {
  const toast = h('div', { class: `toast${isError ? ' error' : ''}`, role: 'status' }, message);
  document.body.append(toast);
  setTimeout(() => toast.remove(), 3500);
}

function handleError(error) {
  if (error.status === 401) {
    loginView('Your session ended. Please sign in again.');
    return;
  }
  notify(error.message, true);
}

// Runs an action, reloads the site data and redraws. Errors become toasts.
async function saveWith(action, message) {
  try {
    await action();
    await loadSite();
    notify(message);
    renderShell();
  } catch (error) {
    handleError(error);
  }
}

function formObject(formData) {
  return Object.fromEntries(formData.entries());
}

// Form building blocks ----------------------------------------------------------

function field(label, name, value = '', options = {}) {
  const control = options.multiline
    ? h('textarea', { name, maxlength: options.max || 1000, placeholder: options.placeholder }, value)
    : h('input', {
        name,
        value,
        type: options.type || 'text',
        maxlength: options.max || 200,
        required: options.required,
        placeholder: options.placeholder,
      });
  return h('label', { class: 'field' }, h('span', {}, label), control);
}

// A text area that grows with its content, so every line shows without a scroll bar.
function autoField(label, name, value = '', max = 1000) {
  const area = h('textarea', { name, class: 'autogrow', maxlength: max }, value);
  const grow = () => {
    area.style.height = 'auto';
    area.style.height = `${area.scrollHeight + 2}px`;
  };
  area.addEventListener('input', grow);
  requestAnimationFrame(grow);
  return h('label', { class: 'field' }, h('span', {}, label), area);
}

// Skills as chips: each skill is its own box. Type a skill and press Enter or comma to add it; × removes it.
// A hidden field carries the comma-separated value, so the form saves it like before.
function skillsField(skills, max = 12) {
  const list = [...skills].slice(0, max);
  const hidden = h('input', { type: 'hidden', name: 'skills' });
  const chips = h('div', { class: 'chips' });
  const typing = h('input', { type: 'text', class: 'chip-input', placeholder: 'Type a skill, then press Enter', maxlength: 60 });
  const sync = () => {
    hidden.value = list.join(', ');
    chips.replaceChildren(
      ...list.map((skill, index) =>
        h(
          'span',
          { class: 'chip' },
          skill,
          h('button', { type: 'button', class: 'chip-x', 'aria-label': `Remove ${skill}`, onclick: () => { list.splice(index, 1); sync(); } }, '×')
        )
      )
    );
    typing.placeholder = list.length >= max ? `Up to ${max} skills` : 'Type a skill, then press Enter';
  };
  const add = () => {
    const parts = typing.value.split(',').map((part) => part.trim()).filter(Boolean);
    for (const part of parts) if (list.length < max && !list.includes(part)) list.push(part);
    typing.value = '';
    sync();
  };
  typing.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      add();
    } else if (event.key === 'Backspace' && !typing.value && list.length) {
      list.pop();
      sync();
    }
  });
  typing.addEventListener('blur', add);
  sync();
  return h(
    'div',
    { class: 'field-block' },
    h('span', { class: 'field-label' }, `Skills and tools you learned (comma separated, up to ${max})`),
    h('div', { class: 'chip-box', onclick: () => typing.focus() }, chips, typing),
    hidden
  );
}

function select(name, options, selected) {
  return h(
    'select',
    { name },
    options.map(([value, text]) => h('option', { value, selected: value === selected ? true : undefined }, text))
  );
}

function categoryPicker(categories, selectedId, onChange) {
  const picker = select('categoryPicker', categories.map((c) => [c.id, c.name]), selectedId);
  picker.addEventListener('change', () => onChange(picker.value));
  return h('label', { class: 'field' }, h('span', {}, 'Category'), picker);
}

function moveButtons(path, id, index, total) {
  return h(
    'span',
    { class: 'move' },
    h(
      'button',
      { type: 'button', class: 'ghost small', disabled: index === 0, 'aria-label': 'Move up', onclick: () => moveItem(path, id, 'up') },
      '↑'
    ),
    h(
      'button',
      { type: 'button', class: 'ghost small', disabled: index === total - 1, 'aria-label': 'Move down', onclick: () => moveItem(path, id, 'down') },
      '↓'
    )
  );
}

function deleteButton(path, id, label, warning = '') {
  return h(
    'button',
    {
      type: 'button',
      class: 'danger small',
      onclick: () => {
        if (!confirm(`Delete this ${label}?${warning}`)) return;
        saveWith(() => api(`/${path}/${id}`, { method: 'DELETE' }), `${label[0].toUpperCase()}${label.slice(1)} deleted`);
      },
    },
    'Delete'
  );
}

function moveItem(path, id, direction) {
  return saveWith(() => api(`/${path}/${id}/move`, { method: 'POST', body: { direction } }), 'Order updated');
}

function emptyText(text) {
  return h('p', { class: 'muted' }, text);
}

// Login and shell ------------------------------------------------------------

function loginView(message = '') {
  const errorLine = h('p', { class: 'error', role: 'alert' }, message);
  const form = h(
    'form',
    {
      class: 'login',
      onsubmit: async (event) => {
        event.preventDefault();
        const data = new FormData(form);
        try {
          await api('/login', {
            method: 'POST',
            body: { username: data.get('username'), password: data.get('password') },
          });
          await start();
        } catch (error) {
          errorLine.textContent = error.message;
        }
      },
    },
    h('h1', {}, 'Admin sign in'),
    h('label', { class: 'field' }, h('span', {}, 'Username'), h('input', { name: 'username', required: true, autocomplete: 'username' })),
    h('label', { class: 'field' }, h('span', {}, 'Password'), h('input', { name: 'password', type: 'password', required: true, autocomplete: 'current-password' })),
    h('button', { class: 'primary', type: 'submit' }, 'Sign in'),
    errorLine
  );
  app.replaceChildren(h('div', { class: 'login-wrap' }, form));
}

function renderShell() {
  const active = TABS.find(([id]) => id === state.tab) || TABS[0];
  const meta = PAGE_META[state.tab] || { title: active[1] };
  const nav = h(
    'nav',
    { class: 'side-nav', 'aria-label': 'Admin sections' },
    TABS.map(([id, label, iconName]) =>
      h(
        'button',
        {
          type: 'button',
          class: `side-item${state.tab === id ? ' active' : ''}`,
          onclick: () => {
            if ((hasUnsavedLayout() || hasUnsavedGrid()) && !confirm('This tab has changes that are not saved. Leave it without saving?')) return;
            state.tab = id;
            renderShell();
          },
        },
        icon(iconName),
        h('span', {}, label)
      )
    )
  );
  app.replaceChildren(
    h(
      'div',
      { class: 'admin-shell' },
      h(
        'aside',
        { class: 'side' },
        h('div', { class: 'side-brand' }, h('span', { class: 'side-logo', 'aria-hidden': 'true' }, icon('grid')), h('span', { class: 'side-name' }, 'SRAVAN')),
        nav,
        h(
          'div',
          { class: 'side-foot' },
          h('a', { class: 'side-link', href: '/', target: '_blank', rel: 'noopener' }, h('span', {}, 'View site'), icon('external-link')),
          h('button', { type: 'button', class: 'side-link side-signout', onclick: signOut }, icon('log-out'), h('span', {}, 'Sign out'))
        )
      ),
      h(
        'div',
        { class: 'admin-main' },
        h(
          'div',
          { class: 'page-head' },
          h(
            'div',
            { class: 'page-head-text' },
            meta.eyebrow ? h('p', { class: 'eyebrow' }, meta.eyebrow) : null,
            h('h1', { class: 'page-title' }, meta.title),
            meta.desc ? h('p', { class: 'page-desc' }, meta.desc) : null
          ),
          state.tab === 'profile'
            ? h('a', { class: 'btn-outline page-action', href: '/', target: '_blank', rel: 'noopener' }, icon('eye'), h('span', {}, 'Preview site'))
            : null
        ),
        h('main', { class: 'panel' }, renderTab())
      )
    )
  );
}

function renderTab() {
  switch (state.tab) {
    case 'layout':
      return layoutTab();
    case 'contacts':
      return contactsTab();
    case 'categories':
      return categoriesTab();
    case 'media':
      return mediaTab();
    case 'experience':
      return experienceTab();
    case 'fonts':
      return fontsTab();
    case 'gridinfo':
      return gridInfoTab();
    case 'textstyles':
      return textStylesTab();
    case 'messages':
      return messagesTab();
    default:
      return profileTab();
  }
}

async function signOut() {
  await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' });
  loginView('Signed out.');
}

// Profile ----------------------------------------------------------------

function profileTab() {
  const profile = state.site.profile;

  const details = h(
    'form',
    {
      class: 'card',
      onsubmit: (event) => {
        event.preventDefault();
        const data = new FormData(details);
        saveWith(
          () =>
            api('/profile', {
              method: 'PUT',
              body: {
                name: data.get('name'),
                title: data.get('title'),
                tagline: data.get('tagline'),
                bio: data.get('bio'),
                skills: data.get('skills'),
                moreInfo: data.get('moreInfo'),
                tools: data.get('tools'),
                services: data.get('services'),
                photoShape: data.get('photoShape'),
                photoHover: data.get('photoHover'),
                titleFont: data.get('titleFont'),
                titleSize: data.get('titleSize'),
                createdByName: data.get('createdByName'),
                createdByUrl: data.get('createdByUrl'),
              },
            }),
          'Profile saved'
        );
      },
    },
    h('h2', {}, 'Profile'),
    h('div', { class: 'grid-3' }, field('Name', 'name', profile.name, { required: true, max: 60 }), field('Title', 'title', profile.title, { max: 80 }), field('Tagline', 'tagline', profile.tagline, { max: 120 })),
    h(
      'div',
      { class: 'grid-2' },
      skillsField(profile.skills || []),
      autoField('More information (one point per line)', 'moreInfo', profile.moreInfo || '', 1000)
    ),
    h(
      'div',
      { class: 'grid-2' },
      autoField('Tools used (one per line, up to 12)', 'tools', (profile.tools || []).join('\n'), 800),
      autoField('Services (one per line, up to 12)', 'services', (profile.services || []).join('\n'), 800)
    ),
    h(
      'div',
      { class: 'grid-3' },
      h('label', { class: 'field' }, h('span', {}, 'Centre photo shape'), select('photoShape', [['square', 'Square'], ['circle', 'Circle']], profile.photoShape || 'square')),
      h('label', { class: 'field' }, h('span', {}, 'Photo hover effect'), select('photoHover', PHOTO_HOVER_OPTIONS, profile.photoHover || 'none')),
      h('label', { class: 'field' }, h('span', {}, 'Video title font'), select('titleFont', TITLE_FONTS, profile.titleFont || 'anton')),
      h('label', { class: 'field' }, h('span', {}, 'Video title size'), select('titleSize', TITLE_SIZES, profile.titleSize || 'medium'))
    ),
    autoField('Short bio', 'bio', profile.bio, 1000),
    h(
      'div',
      { class: 'grid-2' },
      field('Website created by (your name)', 'createdByName', profile.createdByName || '', { max: 60 }),
      field('Your link (optional, https://...)', 'createdByUrl', profile.createdByUrl || '', { max: 300 })
    ),
    h('div', { class: 'row-actions' }, h('button', { class: 'primary', type: 'submit' }, 'Save profile'))
  );

  // The centre photo: choose a file, see the preview, set zoom and focus, then press Apply.
  const photoForm = h(
    'section',
    { class: 'card' },
    h('h2', {}, 'Centre photo'),
    pictureEditor({
      url: profile.photo || '',
      focus: profile.photoFocus || {},
      frameClass: 'pe-photo',
      sample: { title: 'Centre photo', text: 'How it sits on the page' },
      onApply: (file, settings) => {
        if (!file) return saveWith(() => saveProfilePatch({ photoFocus: settings }), 'Photo settings saved');
        return saveWith(async () => {
          await savePhoto(file);
          await saveProfilePatch({ photoFocus: settings });
        }, 'Photo updated');
      },
    })
  );

  // Text on the left, the photo on the right.
  return h('div', { class: 'profile-grid' }, photoForm, details);
}

// Page layout: its own page, so the canvas has the full width of the working area.
function layoutTab() {
  const profile = state.site.profile;
  const layoutCard = layoutEditorCard({
    profile,
    contacts: state.site.contacts,
    onSave: (body) => saveWith(() => api('/profile', { method: 'PUT', body }), 'Page layout saved'),
  });
  return h('div', { class: 'panel-stack' }, layoutCard);
}

// Grid info, text styles and profile saves ----------------------------------

const ALIGN_OPTIONS = [
  ['left', 'Left'],
  ['center', 'Centre'],
  ['right', 'Right'],
];
const WEIGHT_OPTIONS = [
  ['300', 'Light'],
  ['400', 'Regular'],
  ['500', 'Medium'],
  ['600', 'Semi-bold'],
  ['700', 'Bold'],
];
const CASE_OPTIONS = [
  ['none', 'As typed'],
  ['uppercase', 'UPPERCASE'],
  ['capitalize', 'Capitalise Each Word'],
];
const PHOTO_HOVER_OPTIONS = [
  ['none', 'None'],
  ['zoom', 'Zoom in'],
  ['glow', 'Golden glow'],
  ['border', 'White border'],
  ['tilt', 'Cursor tilt (leans toward the pointer)'],
];

// Every profile field, so a save of one part keeps the rest as it is.
function profileBase(profile) {
  return {
    name: profile.name,
    title: profile.title,
    tagline: profile.tagline,
    bio: profile.bio,
    heroLabels: profile.heroLabels,
    skills: profile.skills || [],
    moreInfo: profile.moreInfo || '',
    tools: profile.tools || [],
    services: profile.services || [],
    photoShape: profile.photoShape,
    titleFont: profile.titleFont,
    titleSize: profile.titleSize,
    createdByName: profile.createdByName || '',
    createdByUrl: profile.createdByUrl || '',
  };
}

function saveProfilePatch(patch) {
  return api('/profile', { method: 'PUT', body: { ...profileBase(state.site.profile), ...patch } });
}

// Loads the uploaded fonts into the admin page so previews use them.
function applyAdminFonts() {
  let style = document.getElementById('adminCustomFonts');
  if (!style) {
    style = document.createElement('style');
    style.id = 'adminCustomFonts';
    document.head.append(style);
  }
  style.textContent = customFontCss(state.site.profile.customFonts || []);
}

// Built-in fonts first, then the uploaded ones.
function fontOptions() {
  const custom = (state.site.profile.customFonts || []).map((font) => [`custom:${font.id}`, `${font.name} (uploaded)`]);
  return [...BUILTIN_FONT_LABELS, ...custom];
}

function newClientId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function gridInfoTab() {
  applyAdminFonts();
  return gridEditorCard({
    profile: state.site.profile,
    fonts: fontOptions(),
    onSave: (gridInfo, gridBoxes) =>
      saveWith(async () => {
        const saved = await saveProfilePatch({ gridInfo, gridBoxes });
        // An older server does not keep text positions, widths or points settings, and sends back boxes without them.
        const keepsLayout = (saved.gridBoxes || []).every((box) => 'offsetX' in (box.style || {}) && 'width' in (box.style || {}) && box.contentStyle);
        if (!keepsLayout) throw new Error('The server is out of date and dropped the text positions. Restart the server, then save again.');
      }, 'Grid info saved'),
    onUpload: (boxId, file, settings) => {
      const data = new FormData();
      data.append('box', boxId);
      data.append('image', file);
      Object.entries(settings).forEach(([key, value]) => data.append(key, String(value)));
      return saveWith(() => api('/profile/grid-box-background', { method: 'POST', form: data }), 'Picture saved');
    },
  });
}

function textStylesTab() {
  applyAdminFonts();
  const profile = state.site.profile;
  const fonts = profile.customFonts || [];
  const rows = [];
  const list = h('div', { class: 'grid-box-editor' });

  function removeRow(row) {
    rows.splice(rows.indexOf(row), 1);
    row.element.remove();
  }

  function addRow(style) {
    const name = h('input', { value: style.name, maxlength: '40', placeholder: 'Style name' });
    const font = select('font', fontOptions(), style.font);
    const size = h('input', { type: 'number', min: '10', max: '120', value: String(style.size) });
    const weight = select('weight', WEIGHT_OPTIONS, String(style.weight));
    const align = select('align', ALIGN_OPTIONS, style.align);
    const transform = select('transform', CASE_OPTIONS, style.transform);
    const sample = h('p', { class: 'style-sample' }, 'Sample text 01 · The quick brown fox');
    const row = { id: style.id, name, font, size, weight, align, transform };
    const paint = () => {
      Object.assign(sample.style, textStyleCss({ font: font.value, size: Number(size.value) || 16, weight: Number(weight.value), align: align.value, transform: transform.value }, fonts));
    };
    [font, size, weight, align, transform].forEach((control) => control.addEventListener('input', paint));
    paint();
    row.element = h(
      'div',
      { class: 'card grid-box-card' },
      h(
        'div',
        { class: 'grid-3' },
        h('label', { class: 'field' }, h('span', {}, 'Name'), name),
        h('label', { class: 'field' }, h('span', {}, 'Font'), font),
        h('label', { class: 'field' }, h('span', {}, 'Size (px)'), size)
      ),
      h(
        'div',
        { class: 'grid-3' },
        h('label', { class: 'field' }, h('span', {}, 'Weight'), weight),
        h('label', { class: 'field' }, h('span', {}, 'Alignment'), align),
        h('label', { class: 'field' }, h('span', {}, 'Case'), transform)
      ),
      sample,
      h('div', { class: 'row-actions' }, h('button', { type: 'button', class: 'ghost', onclick: () => removeRow(row) }, 'Delete style'))
    );
    rows.push(row);
    list.append(row.element);
  }

  (profile.textStyles || []).forEach(addRow);

  return h(
    'form',
    {
      class: 'panel-stack',
      onsubmit: (event) => {
        event.preventDefault();
        const textStyles = rows.map((row) => ({
          id: row.id,
          name: row.name.value,
          font: row.font.value,
          size: Number(row.size.value),
          weight: Number(row.weight.value),
          align: row.align.value,
          transform: row.transform.value,
        }));
        saveWith(() => saveProfilePatch({ textStyles }), 'Text styles saved');
      },
    },
    h(
      'section',
      { class: 'card' },
      h('h2', {}, 'Text styles'),
      h('p', { class: 'muted' }, 'A text style is a font, size, weight, alignment and case. Grid info and Experience pick a style from this list. Add as many as you need (up to 30).'),
      list,
      h(
        'div',
        { class: 'row-actions' },
        h(
          'button',
          {
            type: 'button',
            onclick: () => addRow({ id: newClientId('style'), name: 'New style', font: 'inter', size: 16, weight: 400, align: 'left', transform: 'none' }),
          },
          'Add style'
        ),
        h('button', { type: 'submit', class: 'primary' }, 'Save text styles')
      )
    ),
  );
}

function fontsTab() {
  applyAdminFonts();
  const fonts = state.site.profile.customFonts || [];
  const nameInput = h('input', { maxlength: '40', placeholder: 'Name shown in the font menus' });
  const fileInput = h('input', { type: 'file', accept: '.woff2,.woff,.ttf,.otf' });
  const uploadForm = h(
    'form',
    {
      class: 'card',
      onsubmit: (event) => {
        event.preventDefault();
        const file = fileInput.files[0];
        if (!file) return notify('Choose a font file first', true);
        const data = new FormData();
        data.append('font', file);
        data.append('name', nameInput.value);
        return saveWith(() => api('/profile/fonts', { method: 'POST', form: data }), 'Font uploaded');
      },
    },
    h('h2', {}, 'Add a font'),
    h('p', { class: 'muted' }, 'Upload a .woff2, .woff, .ttf or .otf file (up to 5 MB). Then pick it in Text styles.'),
    h(
      'div',
      { class: 'grid-2' },
      h('label', { class: 'field' }, h('span', {}, 'Name'), nameInput),
      h('label', { class: 'field' }, h('span', {}, 'Font file'), fileInput)
    ),
    h('div', { class: 'row-actions' }, h('button', { type: 'submit', class: 'primary' }, 'Upload font'))
  );
  const customNodes = fonts.length
    ? fonts.map((font) =>
        h(
          'article',
          { class: 'card font-card' },
          h('p', { class: 'font-sample', style: { fontFamily: fontStack(`custom:${font.id}`, fonts) } }, `${font.name} · Sample 01 02 03`),
          h(
            'div',
            { class: 'row-actions' },
            h('button', { type: 'button', class: 'ghost small', onclick: () => saveWith(() => api(`/profile/fonts/${font.id}`, { method: 'DELETE' }), 'Font removed') }, 'Remove font')
          )
        )
      )
    : [emptyText('No uploaded fonts yet.')];
  const builtInNodes = BUILTIN_FONT_LABELS.map(([key, label]) =>
    h('article', { class: 'card font-card' }, h('p', { class: 'font-sample', style: { fontFamily: fontStack(key) } }, `${label} · Sample 01 02 03`))
  );
  return h(
    'div',
    { class: 'panel-stack' },
    uploadForm,
    h('section', { class: 'card' }, h('h2', {}, 'Your fonts'), h('div', { class: 'font-list' }, ...customNodes)),
    h('section', { class: 'card' }, h('h2', {}, 'Built-in fonts'), h('div', { class: 'font-list' }, ...builtInNodes))
  );
}

async function savePhoto(file) {
  if (state.directUploads) {
    const name = await uploadDirect(file, 'photo', () => {});
    return api('/profile/photo/uploaded', { method: 'POST', body: { file: name } });
  }
  const data = new FormData();
  data.append('photo', file);
  return api('/profile/photo', { method: 'POST', form: data });
}

// Contacts ----------------------------------------------------------------

function contactsTab() {
  const contacts = state.site.contacts;
  const addForm = h(
    'form',
    {
      class: 'card',
      onsubmit: (event) => {
        event.preventDefault();
        const body = formObject(new FormData(addForm));
        saveWith(() => api('/contacts', { method: 'POST', body }), 'Contact added');
      },
    },
    h('h2', {}, 'Add a contact'),
    h(
      'div',
      { class: 'grid-3' },
      h('label', { class: 'field' }, h('span', {}, 'Type'), select('type', CONTACT_TYPES, 'whatsapp')),
      field('Label (e.g. Personal, Work)', 'label', '', { max: 60 }),
      field('Number, handle, email or link', 'value', '', { required: true, max: 300 })
    ),
    field('Link (optional, for Website or Other)', 'url', '', { max: 500, placeholder: 'https://...' }),
    h('div', { class: 'row-actions' }, h('button', { class: 'primary', type: 'submit' }, 'Add contact'))
  );

  const rows = contacts.map((contact, index) => contactRow(contact, index, contacts.length));
  return h('div', { class: 'panel-stack' }, addForm, h('section', { class: 'list' }, rows.length ? rows : emptyText('No contacts yet.')));
}

function contactRow(contact, index, total) {
  const form = h(
    'form',
    {
      class: 'card row-form',
      onsubmit: (event) => {
        event.preventDefault();
        const body = formObject(new FormData(form));
        saveWith(() => api(`/contacts/${contact.id}`, { method: 'PUT', body }), 'Contact saved');
      },
    },
    h('label', { class: 'field' }, h('span', {}, 'Type'), select('type', CONTACT_TYPES, contact.type)),
    field('Label', 'label', contact.label, { max: 60 }),
    field('Value', 'value', contact.value, { max: 300 }),
    h(
      'div',
      { class: 'row-actions' },
      h('button', { type: 'submit', class: 'primary small' }, 'Save'),
      moveButtons('contacts', contact.id, index, total),
      deleteButton('contacts', contact.id, 'contact')
    )
  );
  return form;
}

// Categories ----------------------------------------------------------------

function categoriesTab() {
  const categories = state.site.categories.filter((c) => c.kind !== 'experience');
  const kindSelect = select('kind', [['media', KIND_LABELS.media]], 'media');
  const effectSelect = select('effect', EFFECTS.media, 'slide-row');
  kindSelect.addEventListener('change', () => {
    effectSelect.replaceChildren(...EFFECTS[kindSelect.value].map(([value, text]) => h('option', { value }, text)));
  });

  const addForm = h(
    'form',
    {
      class: 'card',
      onsubmit: (event) => {
        event.preventDefault();
        const body = formObject(new FormData(addForm));
        saveWith(() => api('/categories', { method: 'POST', body }), 'Category added');
      },
    },
    h('h2', {}, 'Add a category'),
    h(
      'div',
      { class: 'grid-3' },
      field('Name', 'name', '', { required: true, max: 60 }),
      h('label', { class: 'field' }, h('span', {}, 'Kind'), kindSelect),
      h('label', { class: 'field' }, h('span', {}, 'Scroll effect'), effectSelect)
    ),
    field('Description', 'description', '', { max: 300 }),
    columnsField(3),
    h('div', { class: 'row-actions' }, h('button', { class: 'primary', type: 'submit' }, 'Add category'))
  );

  const rows = categories.map((category, index) => categoryRow(category, index, categories.length));
  return h('div', { class: 'panel-stack' }, addForm, h('section', { class: 'list' }, rows));
}

// Only used by grid view; the public site reads it when the scroll effect is "Grid view".
function columnsField(columns) {
  return h(
    'label',
    { class: 'field' },
    h('span', {}, 'Items per row (grid view and timeline; phones always show one per row for the timeline)'),
    select('columns', COLUMN_CHOICES, String(columns))
  );
}

function categoryRow(category, index, total) {
  const effectSelect = select('effect', EFFECTS[category.kind], category.effect);
  const form = h(
    'form',
    {
      class: 'card',
      onsubmit: (event) => {
        event.preventDefault();
        const body = formObject(new FormData(form));
        saveWith(() => api(`/categories/${category.id}`, { method: 'PUT', body }), 'Category saved');
      },
    },
    h(
      'div',
      { class: 'grid-3' },
      field('Name', 'name', category.name, { required: true, max: 60 }),
      h('label', { class: 'field' }, h('span', {}, 'Kind'), h('input', { value: KIND_LABELS[category.kind], disabled: true })),
      h('label', { class: 'field' }, h('span', {}, 'Scroll effect'), effectSelect)
    ),
    field('Description', 'description', category.description, { max: 300 }),
    columnsField(category.columns || 3),
    h(
      'div',
      { class: 'row-actions' },
      h('button', { type: 'submit', class: 'primary small' }, 'Save'),
      moveButtons('categories', category.id, index, total),
      deleteButton('categories', category.id, 'category', ' Its photos, videos and experience entries will be deleted too.')
    )
  );
  return form;
}

// Photos & videos ------------------------------------------------------------

const ALIGN_CHOICES = [
  ['left', 'Left'],
  ['centre', 'Centre'],
  ['right', 'Right'],
];
const TEXT_SIZE_CHOICES = [
  ['small', 'Small'],
  ['medium', 'Medium'],
  ['large', 'Large'],
];
const BOX_SIZE_CHOICES = [
  ['compact', 'Compact'],
  ['normal', 'Normal'],
  ['large', 'Large'],
];
const COLOUR_MODE_CHOICES = [
  ['brand', 'White box, violet text (default)'],
  ['inverse', 'Violet box, white text'],
  ['auto', 'Match the poster colours (automatic)'],
  ['custom', 'Custom colours'],
];
const DEFAULT_BOX_FIELDS = {
  align: 'centre',
  font: 'anton',
  size: 'medium',
  boxSize: 'normal',
  bold: false,
  italic: false,
  outline: true,
  colorMode: 'brand',
  background: '#ffffff',
  text: '#6955ff',
};
const BRAND_COLOURS = { background: '#ffffff', text: '#6955ff' };
const INVERSE_COLOURS = { background: '#6955ff', text: '#ffffff' };

function mediaTab() {
  const media = state.site.categories.filter((c) => c.kind === 'media');
  if (!media.length) return emptyText('Add a photos & videos category first (Categories tab).');
  if (!media.some((c) => c.id === state.mediaCategoryId)) state.mediaCategoryId = media[0].id;
  const category = media.find((c) => c.id === state.mediaCategoryId);

  const items = category.items || [];
  return h(
    'div',
    { class: 'panel-stack' },
    categoryPicker(media, category.id, (id) => {
      state.mediaCategoryId = id;
      renderShell();
    }),
    uploadForm(category),
    h('section', { class: 'list' }, items.length ? items.map((item, index) => itemRow(item, index, items.length)) : emptyText('No photos or videos in this category yet.'))
  );
}

// Title box controls: one panel, used by both the upload form and each item row ---------

function titleBoxPanel(box) {
  const current = { ...DEFAULT_BOX_FIELDS, ...box };
  return h(
    'section',
    { class: 'box-panel' },
    h('h3', { class: 'box-panel-title' }, 'Title box'),
    h(
      'div',
      { class: 'box-grid' },
      h('label', { class: 'field' }, h('span', {}, 'Alignment'), select('align', ALIGN_CHOICES, current.align)),
      h('label', { class: 'field' }, h('span', {}, 'Font'), select('font', TITLE_FONTS, current.font)),
      h('label', { class: 'field' }, h('span', {}, 'Text size'), select('size', TEXT_SIZE_CHOICES, current.size)),
      h('label', { class: 'field' }, h('span', {}, 'Box size'), select('boxSize', BOX_SIZE_CHOICES, current.boxSize))
    ),
    h(
      'div',
      { class: 'box-flags' },
      h('label', {}, h('input', { type: 'checkbox', name: 'bold', checked: current.bold }), ' Bold'),
      h('label', {}, h('input', { type: 'checkbox', name: 'italic', checked: current.italic }), ' Italic'),
      h('label', {}, h('input', { type: 'checkbox', name: 'outline', checked: current.outline }), ' Outline')
    ),
    h(
      'div',
      { class: 'colour-row' },
      h('label', { class: 'field' }, h('span', {}, 'Colours'), select('colorMode', COLOUR_MODE_CHOICES, current.colorMode)),
      h('div', { class: 'auto-readout', hidden: current.colorMode !== 'auto' })
    ),
    h(
      'div',
      { class: 'custom-colours', hidden: current.colorMode !== 'custom' },
      h('label', { class: 'field' }, h('span', {}, 'Box colour'), h('input', { type: 'color', name: 'background', value: current.background })),
      h('label', { class: 'field' }, h('span', {}, 'Text colour'), h('input', { type: 'color', name: 'text', value: current.text }))
    )
  );
}

// Shows the colours the box gets in automatic mode, beside the colour choice.
function setReadout(readout, colours) {
  if (!readout) return;
  if (!colours) {
    readout.replaceChildren(h('span', { class: 'muted' }, 'Choose a photo or video to read its colours.'));
    return;
  }
  readout.replaceChildren(
    h('span', { class: 'swatch', style: { background: colours.background } }),
    h('span', {}, `Box ${colours.background}`),
    h('span', { class: 'swatch', style: { background: colours.text } }),
    h('span', {}, `Text ${colours.text}`)
  );
}

// Same rule as the visitor page: the box takes the average colour of the picture, with dark or white text for contrast.
function pictureColours(source) {
  const size = 24;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(source, 0, 0, size, size);
  const data = context.getImageData(0, 0, size, size).data;
  let r = 0;
  let g = 0;
  let b = 0;
  const pixels = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  const average = { r: r / pixels, g: g / pixels, b: b / pixels };
  const background = `#${[average.r, average.g, average.b].map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;
  const brightness = (0.299 * average.r + 0.587 * average.g + 0.114 * average.b) / 255;
  return { background, text: brightness > 0.6 ? '#111111' : '#ffffff' };
}

// Posters are kept small (at most 960px wide, JPEG) so the site loads quickly. Returns the original if it cannot be shrunk.
const MAX_POSTER_WIDTH = 960;

async function shrinkPicture(source) {
  try {
    const bitmap = await createImageBitmap(source);
    const scale = Math.min(1, MAX_POSTER_WIDTH / bitmap.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    return blob ? new File([blob], 'poster.jpg', { type: 'image/jpeg' }) : source;
  } catch {
    return source;
  }
}

async function shrinkItemPoster(item) {
  try {
    const response = await fetch(item.poster);
    if (!response.ok) throw new Error('The poster could not be read.');
    const data = new FormData();
    data.append('poster', await shrinkPicture(await response.blob()), 'poster.jpg');
    await api(`/items/${item.id}/poster`, { method: 'POST', form: data });
    notify('Poster made smaller');
    await loadSite();
    renderShell();
  } catch (error) {
    handleError(error);
  }
}

const colourCache = new Map();

async function readPictureColours(source) {
  try {
    if (source.type === 'video') {
      const video = document.createElement('video');
      video.muted = true;
      video.preload = 'auto';
      video.crossOrigin = 'anonymous';
      await new Promise((resolve, reject) => {
        video.addEventListener('loadeddata', resolve, { once: true });
        video.addEventListener('error', reject, { once: true });
        video.src = source.src;
      });
      return pictureColours(video);
    }
    const response = await fetch(source.src);
    if (!response.ok) return null;
    return pictureColours(await createImageBitmap(await response.blob()));
  } catch {
    return null;
  }
}

// Reads a picture's colours once per address, so typing in the title does not re-read the file.
function sampleSource(source) {
  const key = `${source.type}|${source.src}`;
  if (!colourCache.has(key)) colourCache.set(key, readPictureColours(source));
  return colourCache.get(key);
}

function isTicked(value) {
  return value === 'on' || value === 'true';
}

// Reads the box controls from a form (or FormData) into a titleBox object.
function titleBoxFromFormData(data) {
  return {
    align: data.get('align'),
    font: data.get('font'),
    size: data.get('size'),
    boxSize: data.get('boxSize'),
    bold: isTicked(data.get('bold')),
    italic: isTicked(data.get('italic')),
    outline: isTicked(data.get('outline')),
    colorMode: data.get('colorMode'),
    background: data.get('background'),
    text: data.get('text'),
    autoBackground: data.get('autoBackground') || '',
    autoText: data.get('autoText') || '',
  };
}

// Stores the automatic colours in the form data, so they are saved with the item and the site never has to read the picture.
async function attachAutoColours(data, preview) {
  const colours = await preview.resolveAutoColours();
  data.set('autoBackground', colours ? colours.background : '');
  data.set('autoText', colours ? colours.text : '');
  return data;
}

function readBoxValues(form) {
  const control = (name) => form.querySelector(`[name="${name}"]`);
  return {
    title: control('title')?.value || '',
    align: control('align')?.value,
    font: control('font')?.value,
    size: control('size')?.value,
    boxSize: control('boxSize')?.value,
    bold: Boolean(control('bold')?.checked),
    italic: Boolean(control('italic')?.checked),
    outline: Boolean(control('outline')?.checked),
    colorMode: control('colorMode')?.value,
    background: control('background')?.value,
    text: control('text')?.value,
  };
}

// Keeps the readout and the custom colour pickers in step with the colour choice, then updates the card preview.
function syncBoxForm(form, preview) {
  const values = readBoxValues(form);
  form.querySelector('.custom-colours').hidden = values.colorMode !== 'custom';
  form.querySelector('.auto-readout').hidden = values.colorMode !== 'auto';
  preview.setBox(values);
}

function isVideoFile(file) {
  return file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
}

// The card as visitors will see it: the poster or video, with the title box on top. Updates live as settings change.
// In automatic mode the box colours come from the poster, or from the first frame when there is no poster (as on the site).
function titlePreview(onColours = () => {}) {
  let media = null;
  let values = { ...DEFAULT_BOX_FIELDS, title: '' };
  let autoColours = null;
  let token = 0;
  const mediaSlot = h('div', { class: 'poster-card-media' });
  const titleLine = h('h3', { class: 'poster-title' }, 'Title appears here');
  const info = h('div', { class: 'poster-card-info' }, titleLine);
  const element = h('article', { class: 'poster-card' }, mediaSlot, info);

  function renderMedia() {
    if (!media) {
      mediaSlot.replaceChildren(h('p', { class: 'muted poster-empty' }, 'Choose a photo or video to see its card here.'));
      return;
    }
    mediaSlot.replaceChildren(
      media.type === 'video'
        ? h('video', {
            src: media.src,
            poster: media.poster || undefined,
            controls: true,
            muted: true,
            playsinline: true,
            preload: media.poster ? 'none' : 'metadata',
            class: 'poster-video',
          })
        : h('img', { src: media.src, alt: '', class: 'poster-video' })
    );
  }

  function currentColours() {
    if (values.colorMode === 'inverse') return INVERSE_COLOURS;
    if (values.colorMode === 'custom') return { background: values.background, text: values.text };
    if (values.colorMode === 'auto') return autoColours || BRAND_COLOURS;
    return BRAND_COLOURS;
  }

  function renderBox() {
    const colours = currentColours();
    titleLine.textContent = values.title || 'Title appears here';
    titleLine.style.fontFamily = TITLE_FONT_STACKS[values.font] || TITLE_FONT_STACKS.anton;
    titleLine.style.fontSize = TITLE_SIZE_PIXELS[values.size] || TITLE_SIZE_PIXELS.medium;
    titleLine.style.fontWeight = values.bold ? '700' : '400';
    titleLine.style.fontStyle = values.italic ? 'italic' : 'normal';
    titleLine.style.color = colours.text;
    info.className = `poster-card-info align-${values.align || 'centre'} box-${values.boxSize || 'normal'}`;
    info.style.background = colours.background;
    info.style.border = values.outline ? `2px solid ${colours.text}` : 'none';
  }

  async function refreshColours() {
    const current = ++token;
    if (values.colorMode !== 'auto') {
      renderBox();
      return;
    }
    if (!media) {
      autoColours = null;
      renderBox();
      onColours(null);
      return;
    }
    const source = media.poster ? { src: media.poster, type: 'image' } : { src: media.src, type: media.type };
    const result = await sampleSource(source);
    if (current !== token) return;
    autoColours = result;
    renderBox();
    onColours(result);
  }

  renderMedia();
  renderBox();
  return {
    element,
    // The colours the site should use, read now and saved with the item. Null unless the box is in automatic mode.
    async resolveAutoColours() {
      if (values.colorMode !== 'auto' || !media) return null;
      const source = media.poster ? { src: media.poster, type: 'image' } : { src: media.src, type: media.type };
      return sampleSource(source);
    },
    setMedia(next) {
      media = next;
      autoColours = null;
      renderMedia();
      refreshColours();
    },
    setBox(next) {
      values = { ...values, ...next };
      refreshColours();
    },
  };
}

// Lets the admin scrub a video and keep one frame as its poster. Shown only for a video with no poster file.
function framePicker(onChange) {
  const video = h('video', { class: 'poster-video', muted: true, playsinline: true, preload: 'auto' });
  const slider = h('input', { type: 'range', min: '0', max: '0', step: '0.1', value: '0', 'aria-label': 'Pick a moment in the video' });
  const status = h('p', { class: 'muted' });
  const captureButton = h('button', { type: 'button' }, 'Use this frame as poster');
  const removeButton = h('button', { type: 'button' }, 'Remove chosen frame');
  removeButton.hidden = true;
  const element = h(
    'div',
    { class: 'frame-picker' },
    h('p', { class: 'muted' }, 'No poster image chosen. Move the slider to a frame and keep it as the poster.'),
    video,
    h('label', { class: 'field' }, h('span', {}, 'Frame'), slider),
    h('div', { class: 'row-actions' }, captureButton, removeButton),
    status
  );
  element.hidden = true;
  let objectUrl = '';
  let captured = null;

  video.addEventListener('loadedmetadata', () => {
    slider.max = String(Number.isFinite(video.duration) ? video.duration : 0);
    slider.value = '0';
    video.currentTime = 0;
  });
  slider.addEventListener('input', () => {
    video.currentTime = Number(slider.value);
  });

  captureButton.addEventListener('click', () => {
    if (!video.videoWidth) {
      status.textContent = 'The video is still loading. Try again in a moment.';
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          status.textContent = 'Could not capture this frame. Try another moment.';
          return;
        }
        captured = new File([blob], 'poster.jpg', { type: 'image/jpeg' });
        removeButton.hidden = false;
        status.textContent = 'This frame is now the poster.';
        onChange();
      },
      'image/jpeg',
      0.92
    );
  });
  removeButton.addEventListener('click', () => {
    captured = null;
    removeButton.hidden = true;
    status.textContent = '';
    onChange();
  });

  return {
    element,
    chosenFrame: () => captured,
    setVisible: (visible) => {
      element.hidden = !visible;
    },
    load: (file) => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(file);
      video.src = objectUrl;
    },
    reset: () => {
      captured = null;
      removeButton.hidden = true;
      status.textContent = '';
    },
  };
}

function uploadForm(category) {
  const fileInput = h('input', { type: 'file', name: 'file', accept: 'image/*,video/*', required: true });
  const posterInput = h('input', { type: 'file', name: 'poster', accept: 'image/*' });
  let objectUrls = [];
  const freshUrl = (file) => {
    const url = URL.createObjectURL(file);
    objectUrls.push(url);
    return url;
  };

  const frame = framePicker(() => refreshMedia());
  const preview = titlePreview((colours) => setReadout(form.querySelector('.auto-readout'), colours));
  const form = h(
    'form',
    {
      class: 'card',
      onsubmit: (event) => {
        event.preventDefault();
        uploadItem(form, category.id, { chosenFrame: frame.chosenFrame, preview });
      },
      oninput: () => syncBoxForm(form, preview),
    },
    h('h2', {}, `Add to ${category.name}`),
    h('div', { class: 'grid-2' }, field('Title', 'title', '', { max: 120 }), field('Caption', 'caption', '', { max: 500 })),
    h(
      'div',
      { class: 'grid-2' },
      h('label', { class: 'field' }, h('span', {}, 'Photo or video (jpg, png, webp, gif, mp4, webm, mov)'), fileInput),
      h('label', { class: 'field' }, h('span', {}, 'Poster image for a video (optional)'), posterInput)
    ),
    titleBoxPanel(),
    frame.element,
    h('div', { class: 'progress-wrap', hidden: true }, h('div', { class: 'progress-bar' })),
    h('div', { class: 'row-actions upload-actions' }, h('button', { type: 'submit', class: 'primary' }, 'Upload'))
  );

  // Works out what the preview shows: the chosen poster, else the captured frame, else the video itself.
  function refreshMedia({ loadFrames = false } = {}) {
    objectUrls.forEach((url) => URL.revokeObjectURL(url));
    objectUrls = [];
    const main = fileInput.files[0];
    if (!main) {
      preview.setMedia(null);
      frame.setVisible(false);
      return;
    }
    const chosenPoster = posterInput.files[0]?.size ? posterInput.files[0] : null;
    const poster = chosenPoster || frame.chosenFrame();
    const type = isVideoFile(main) ? 'video' : 'image';
    preview.setMedia({ src: freshUrl(main), type, poster: poster ? freshUrl(poster) : null });
    const needsFrame = type === 'video' && !chosenPoster;
    frame.setVisible(needsFrame);
    if (needsFrame && loadFrames) frame.load(main);
  }

  fileInput.addEventListener('change', () => {
    frame.reset();
    refreshMedia({ loadFrames: true });
  });
  posterInput.addEventListener('change', () => refreshMedia());
  syncBoxForm(form, preview);
  return form;
}

async function uploadItem(form, categoryId, extras) {
  const data = new FormData(form);
  // Drop empty file inputs so the server does not receive blank file parts.
  if (!data.get('poster')?.size) data.delete('poster');
  // A frame picked from the video stands in when no poster file was chosen.
  const chosenFrame = extras.chosenFrame();
  if (!data.get('poster') && chosenFrame) data.set('poster', chosenFrame);
  if (data.get('poster')) data.set('poster', await shrinkPicture(data.get('poster')));
  if (!data.get('file')?.size) return notify('Choose a photo or video first', true);
  data.set('categoryId', categoryId);
  await attachAutoColours(data, extras.preview);
  // Send every box setting explicitly, so an unticked box (which a form leaves out) is saved as off.
  for (const [key, value] of Object.entries(titleBoxFromFormData(data))) data.set(key, String(value));

  const progressWrap = form.querySelector('.progress-wrap');
  const progressBar = form.querySelector('.progress-bar');
  const submit = form.querySelector('button[type="submit"]');
  progressWrap.hidden = false;
  progressBar.style.width = '0%';
  submit.disabled = true;

  const setProgress = (ratio) => {
    progressBar.style.width = `${Math.round(ratio * 100)}%`;
  };
  try {
    if (state.directUploads) {
      await uploadItemDirect(data, categoryId, setProgress);
    } else {
      await uploadWithProgress('/items', data, setProgress);
    }
    notify('Uploaded');
    await loadSite();
    renderShell();
  } catch (error) {
    submit.disabled = false;
    progressWrap.hidden = true;
    handleError(error);
  }
}

// Sends the main file and optional poster to storage, then records the item on the server.
async function uploadItemDirect(data, categoryId, onProgress) {
  const main = data.get('file');
  const fileName = await uploadDirect(main, 'file', onProgress);
  const poster = data.get('poster');
  const posterName = poster?.size ? await uploadDirect(poster, 'poster', () => {}) : '';
  await api('/items/uploaded', {
    method: 'POST',
    body: {
      categoryId,
      title: data.get('title') || '',
      caption: data.get('caption') || '',
      file: fileName,
      poster: posterName,
      originalName: main.name,
      titleBox: titleBoxFromFormData(data),
    },
  });
}

function itemRow(item, index, total) {
  let form;
  const preview = titlePreview((colours) => setReadout(form.querySelector('.auto-readout'), colours));
  form = h(
    'form',
    {
      class: 'item-form',
      onsubmit: async (event) => {
        event.preventDefault();
        const data = await attachAutoColours(new FormData(form), preview);
        const fields = formObject(data);
        const body = { title: fields.title, caption: fields.caption, titleBox: titleBoxFromFormData(data) };
        saveWith(() => api(`/items/${item.id}`, { method: 'PUT', body }), 'Saved');
      },
      oninput: () => syncBoxForm(form, preview),
    },
    h('div', { class: 'grid-2' }, field('Title', 'title', item.title, { max: 120 }), field('Caption', 'caption', item.caption, { max: 500 })),
    titleBoxPanel(item.titleBox),
    h(
      'div',
      { class: 'row-actions' },
      h('button', { type: 'submit', class: 'primary small' }, 'Save'),
      item.poster ? h('button', { type: 'button', class: 'small', onclick: () => shrinkItemPoster(item) }, 'Shrink poster') : null,
      moveButtons('items', item.id, index, total),
      deleteButton('items', item.id, 'item', ' The file will be removed from the server.')
    )
  );
  preview.setMedia({ src: item.file, type: item.mediaType === 'video' ? 'video' : 'image', poster: item.poster || null });
  syncBoxForm(form, preview);
  return h('div', { class: 'media-row' }, preview.element, form);
}

// Fonts ----------------------------------------------------------------------

const FONT_USES = [
  ['anton', 'Anton', 'Video card titles (default), section headings, the hero name, motion counter, timeline role titles and client-feedback names.'],
  ['courier', 'Courier Prime', 'Video-open title and timeline dates.'],
  ['inter', 'Inter', 'Body text, navigation and buttons (the site default).'],
];

// Experience ----------------------------------------------------------------

function experienceTab() {
  const experienceCategories = state.site.categories.filter((c) => c.kind === 'experience');
  if (!experienceCategories.length) {
    return emptyText('No experience category. Add one with Kind = Experience (Categories tab).');
  }
  if (!experienceCategories.some((c) => c.id === state.experienceCategoryId)) {
    state.experienceCategoryId = experienceCategories[0].id;
  }
  const category = experienceCategories.find((c) => c.id === state.experienceCategoryId);
  const entries = category.experiences || [];

  // Layout for this Experience page: cards per row and text alignment inside the cards.
  const layoutForm = h(
    'form',
    {
      class: 'card',
      onsubmit: (event) => {
        event.preventDefault();
        const body = formObject(new FormData(layoutForm));
        saveWith(() => api(`/categories/${category.id}`, { method: 'PUT', body }), 'Experience layout saved');
      },
    },
    h('h2', {}, 'Experience layout'),
    h('p', { class: 'muted' }, 'How the cards line up on the Experience page.'),
    h(
      'div',
      { class: 'grid-2' },
      h('label', { class: 'field' }, h('span', {}, 'Cards per row'), select('columns', COLUMN_CHOICES, String(category.columns || 3))),
      h('label', { class: 'field' }, h('span', {}, 'Text alignment in cards'), select('align', ALIGN_OPTIONS, category.align || 'center'))
    ),
    h('div', { class: 'row-actions' }, h('button', { class: 'primary', type: 'submit' }, 'Save layout'))
  );

  const addForm = h(
    'form',
    {
      class: 'card',
      onsubmit: (event) => {
        event.preventDefault();
        const body = { ...formObject(new FormData(addForm)), categoryId: category.id };
        saveWith(() => api('/experiences', { method: 'POST', body }), 'Experience added');
      },
    },
    h('h2', {}, 'Add an experience'),
    h('div', { class: 'grid-2' }, field('Role / title', 'role', '', { required: true, max: 120 }), field('Company / client', 'company', '', { max: 120 })),
    h('div', { class: 'grid-2' }, field('Period (e.g. 2022 – Present)', 'period', '', { max: 80 }), field('Location', 'location', '', { max: 80 })),
    field('What you did', 'description', '', { multiline: true, max: 1000 }),
    h('div', { class: 'row-actions' }, h('button', { class: 'primary', type: 'submit' }, 'Add experience'))
  );

  return h(
    'div',
    { class: 'panel-stack' },
    categoryPicker(experienceCategories, category.id, (id) => {
      state.experienceCategoryId = id;
      renderShell();
    }),
    layoutForm,
    addForm,
    h(
      'section',
      { class: 'list' },
      entries.length ? entries.map((entry, index) => experienceRow(entry, index, entries.length)) : emptyText('No experience entries yet. Entries show in the order listed here; use the arrows to reorder.')
    )
  );
}

function experienceRow(entry, index, total) {
  const form = h(
    'form',
    {
      class: 'exp-main',
      onsubmit: (event) => {
        event.preventDefault();
        const body = formObject(new FormData(form));
        saveWith(() => api(`/experiences/${entry.id}`, { method: 'PUT', body }), 'Experience saved');
      },
    },
    h('div', { class: 'grid-2' }, field('Role / title', 'role', entry.role, { required: true, max: 120 }), field('Company / client', 'company', entry.company, { max: 120 })),
    h('div', { class: 'grid-2' }, field('Period', 'period', entry.period, { max: 80 }), field('Location', 'location', entry.location, { max: 80 })),
    field('What you did', 'description', entry.description, { multiline: true, max: 1000 }),
    h(
      'div',
      { class: 'row-actions' },
      h('button', { type: 'submit', class: 'primary small' }, 'Save text'),
      moveButtons('experiences', entry.id, index, total),
      deleteButton('experiences', entry.id, 'experience entry')
    )
  );

  // Text on the left, the picture (preview, then Apply) on the right, in one card.
  const media = h(
    'div',
    { class: 'exp-side' },
    h('span', { class: 'field-label' }, 'Background picture'),
    pictureEditor({
      url: entry.background?.url || '',
      focus: entry.background || {},
      frameClass: 'pe-exp',
      sample: { title: entry.role || 'Role', text: entry.company || 'Company' },
      onApply: (file, settings) => {
        if (!file) return saveWith(() => api(`/experiences/${entry.id}`, { method: 'PUT', body: settings }), 'Picture settings saved');
        const data = new FormData();
        data.append('image', file);
        Object.entries(settings).forEach(([key, value]) => data.append(key, String(value)));
        return saveWith(() => api(`/experiences/${entry.id}/background`, { method: 'POST', form: data }), 'Picture saved');
      },
      onRemove: () => saveWith(() => api(`/experiences/${entry.id}`, { method: 'PUT', body: { clearBackground: true } }), 'Picture removed'),
    })
  );
  return h('div', { class: 'card exp-row split-card' }, form, media);
}

// Feedback ----------------------------------------------------------------

function featureButton(message) {
  const featured = message.featured === true;
  return h(
    'button',
    {
      type: 'button',
      class: featured ? 'primary small' : 'small',
      onclick: () => {
        saveWith(
          () => api(`/messages/${message.id}/feature`, { method: 'PUT', body: { featured: !featured } }),
          featured ? 'Removed from the site' : 'Now shown on the site'
        );
      },
    },
    featured ? 'Shown on site ✓' : 'Show on site'
  );
}

function messagesTab() {
  const messages = state.site.messages || [];
  if (!messages.length) return emptyText('No feedback yet.');
  return h(
    'section',
    { class: 'list inbox' },
    messages.map((message) =>
      h(
        'article',
        { class: 'card msg' },
        h(
          'div',
          { class: 'msg-head' },
          h('strong', {}, message.name || 'Anonymous'),
          message.email ? h('span', { class: 'muted' }, `· ${message.email}`) : null,
          h('span', { class: 'muted' }, `· ${new Date(message.createdAt).toLocaleString()}`)
        ),
        h('p', {}, message.message),
        h(
          'div',
          { class: 'row-actions' },
          featureButton(message),
          deleteButton('messages', message.id, 'message')
        )
      )
    )
  );
}

// Start ----------------------------------------------------------------

async function start() {
  try {
    await loadSite();
    renderShell();
  } catch (error) {
    if (error.status === 401) loginView();
    else notify(error.message, true);
  }
}

enhanceSelects();
start();
