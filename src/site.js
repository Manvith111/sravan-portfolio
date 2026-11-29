'use strict';

const { sortOrder } = require('./records');
const { DEFAULT_TITLE_FONT, DEFAULT_TITLE_SIZE, DEFAULT_COLUMNS, DEFAULT_TITLE_BOX } = require('./validation');
const { DEFAULT_TEXT_STYLES, DEFAULT_GRID_INFO, legacyGridBoxes } = require('./styles');

// Items saved before title boxes existed get the default box.
function withTitleBox(item) {
  return { ...item, titleBox: { ...DEFAULT_TITLE_BOX, ...item.titleBox } };
}

// Shape returned to visitors and to the admin panel. Password hashes and the JWT secret never leave the server.
// Profiles saved before hero labels and photo shape existed get these defaults.
const PROFILE_DEFAULTS = {
  skills: ['DaVinci Resolve', 'Storytelling', 'Shortform video editing', 'Longform video editing', 'SFX / sound design', 'Grading'],
  moreInfo: 'Video editor\nMotion graphic designer\nAI video generator\n2 years of experience',
  tools: ['DaVinci Resolve'],
  services: ['Shortform video editing', 'Longform video editing', 'SFX / sound design', 'Grading', 'Podcast editing'],
  photoShape: 'square',
  titleFont: DEFAULT_TITLE_FONT,
  titleSize: DEFAULT_TITLE_SIZE,
  textStyles: DEFAULT_TEXT_STYLES,
  gridInfo: DEFAULT_GRID_INFO,
  customFonts: [],
};

// Boxes saved before the Grid info page existed are shown from the old fields until the admin saves them.
function withGridBoxes(profile) {
  return { ...profile, gridBoxes: profile.gridBoxes ?? legacyGridBoxes(profile) };
}

function buildSitePayload(state) {
  return {
    profile: withGridBoxes({ ...PROFILE_DEFAULTS, ...state.profile }),
    testimonials: buildTestimonials(state),
    contacts: sortOrder(state.contacts),
    categories: sortOrder(state.categories).map((category) => {
      const withColumns = { ...category, columns: category.columns ?? DEFAULT_COLUMNS };
      return category.kind === 'experience'
        ? { ...withColumns, experiences: sortOrder(state.experiences.filter((e) => e.categoryId === category.id)) }
        : { ...withColumns, items: sortOrder(state.items.filter((i) => i.categoryId === category.id)).map(withTitleBox) };
    }),
  };
}

// Only feedback the admin has chosen to feature, without email addresses.
function buildTestimonials(state) {
  return [...state.messages]
    .filter((message) => message.featured === true)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((message) => ({ id: message.id, name: message.name || 'Client', message: message.message, createdAt: message.createdAt }));
}

function buildAdminPayload(state) {
  return {
    ...buildSitePayload(state),
    messages: [...state.messages].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

// Every local upload URL the site currently references, so unused files can be removed.
function referencedUploads(state) {
  const urls = new Set([state.profile.photo]);
  for (const box of state.profile.gridBoxes || []) urls.add(box.background?.url);
  for (const font of state.profile.customFonts || []) urls.add(font.url);
  for (const entry of state.experiences || []) urls.add(entry.background?.url);
  for (const item of state.items) {
    urls.add(item.file);
    urls.add(item.poster);
  }
  return urls;
}

module.exports = { buildSitePayload, buildAdminPayload, referencedUploads };
