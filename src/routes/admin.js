'use strict';

const path = require('path');
const express = require('express');
const {
  SESSION_COOKIE,
  signSession,
  sessionCookieOptions,
  createRateLimiter,
  createRequireAdmin,
  bcrypt,
} = require('../auth');
const { buildAdminPayload } = require('../site');
const {
  DEFAULT_TEXT_STYLES,
  DEFAULT_GRID_INFO,
  MAX_CUSTOM_FONTS,
  parseTextStyles,
  parseGridInfo,
  parseGridBoxes,
  parseFocus,
  parsePhotoHover,
  legacyGridBoxes,
} = require('../styles');
const { slugify, uniqueSlug } = require('../records');
const {
  validateContact,
  validateCategory,
  cleanText,
  requireText,
  parseTitleFont,
  parseTitleSize,
  parseHeroLayout,
} = require('../validation');
const { httpError } = require('../errors');
const { mediaTypeOf, createFontUploader } = require('../uploads');
const { isUploadName, newUploadName } = require('../storage');
const {
  newId,
  parseDirection,
  addRecord,
  updateRecord,
  deleteRecord,
  moveRecordAt,
  removeUnusedUploads,
} = require('./helpers');
const { createAdminContentRouter } = require('./admin-content');

// Accepts a comma-separated string or an array; keeps up to five non-empty labels.
function parseHeroLabels(value) {
  const parts = Array.isArray(value) ? value : String(value ?? '').split(',');
  return parts.map((label) => cleanText(String(label), 40)).filter(Boolean).slice(0, 5);
}

// Skills and tools: comma-separated, up to twelve entries.
function parseSkills(value) {
  const parts = Array.isArray(value) ? value : String(value ?? '').split(',');
  return parts.map((skill) => cleanText(String(skill), 60)).filter(Boolean).slice(0, 12);
}

// Every stored image address in the profile's grid boxes and fonts (used to tidy up files no longer in use).
function profileUploadUrls(profile) {
  const boxes = Array.isArray(profile?.gridBoxes) ? profile.gridBoxes : [];
  const fonts = Array.isArray(profile?.customFonts) ? profile.customFonts : [];
  return [...boxes.map((box) => box.background?.url), ...fonts.map((font) => font.url)].filter(Boolean);
}

// Image addresses that were in use before and are no longer, so their files can be removed.
function urlsRemoved(before, after) {
  const kept = new Set(profileUploadUrls(after));
  return profileUploadUrls(before).filter((url) => !kept.has(url));
}

// Tools and services: one entry per line, up to twelve entries.
function parseLines(value, max) {
  const text = Array.isArray(value) ? value.join('\n') : String(value ?? '');
  return text.split(/\r?\n/).map((line) => cleanText(line, 60)).filter(Boolean).slice(0, max);
}

// Empty is allowed; anything else must be a real http(s) link.
function parseOptionalUrl(value) {
  const url = cleanText(value, 300);
  if (url && !/^https?:\/\/\S+$/i.test(url)) throw httpError(400, 'Link must start with http:// or https://');
  return url;
}

function parsePhotoShape(value) {
  if (value !== 'square' && value !== 'circle') throw httpError(400, 'Photo shape must be square or circle');
  return value;
}

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 8;

function createAdminRouter({ store, storage, upload }) {
  const router = express.Router();
  const requireAdmin = createRequireAdmin(store);
  const loginLimit = createRateLimiter({
    windowMs: LOGIN_WINDOW_MS,
    max: LOGIN_MAX_ATTEMPTS,
    message: 'Too many sign-in attempts. Try again in 15 minutes.',
  });

  router.post('/login', loginLimit, async (req, res) => {
    const body = req.body || {};
    const username = cleanText(body.username, 60);
    const password = typeof body.password === 'string' ? body.password : '';
    const state = store.read();
    if (!state.admin) {
      throw httpError(503, 'Admin account not set up. Run: npm run set-admin -- <username> <password>');
    }
    const passwordMatches = await bcrypt.compare(password, state.admin.passwordHash);
    if (username !== state.admin.username || !passwordMatches) {
      throw httpError(401, 'Wrong username or password');
    }
    const token = signSession(state.meta.jwtSecret, state.admin.username);
    res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
    res.json({ ok: true, username: state.admin.username });
  });

  router.post('/logout', (req, res) => {
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  router.use(requireAdmin);

  router.get('/me', (req, res) => {
    res.json({ username: req.adminUser, directUploads: storage.directUploads });
  });

  router.get('/site', (req, res) => {
    res.json(buildAdminPayload(store.read()));
  });

  // Profile -----------------------------------------------------------------

  // Grid boxes, grid settings and text styles. Images and fonts are uploaded separately (see below).
  router.put('/profile', async (req, res) => {
    const body = req.body || {};
    const before = store.read().profile;
    const state = await store.update((current) => {
      const textStyles = body.textStyles === undefined ? current.profile.textStyles ?? DEFAULT_TEXT_STYLES : parseTextStyles(body.textStyles, current.profile.customFonts || []);
      const gridBoxes = current.profile.gridBoxes ?? legacyGridBoxes(current.profile);
      return {
      ...current,
      profile: {
        ...current.profile,
        textStyles,
        gridInfo: parseGridInfo(body.gridInfo ?? current.profile.gridInfo ?? {}, textStyles),
        gridBoxes: body.gridBoxes === undefined ? gridBoxes : parseGridBoxes(body.gridBoxes, gridBoxes, current.profile.customFonts || []),
        name: requireText(body.name, 'Name', 60),
        title: cleanText(body.title, 80),
        tagline: cleanText(body.tagline, 120),
        bio: cleanText(body.bio, 1000),
        heroLabels: body.heroLabels === undefined ? current.profile.heroLabels : parseHeroLabels(body.heroLabels),
        skills: body.skills === undefined ? current.profile.skills ?? [] : parseSkills(body.skills),
        moreInfo: body.moreInfo === undefined ? current.profile.moreInfo || '' : cleanText(body.moreInfo, 1000),
        tools: body.tools === undefined ? current.profile.tools ?? [] : parseLines(body.tools, 12),
        services: body.services === undefined ? current.profile.services ?? [] : parseLines(body.services, 12),
        photoShape: body.photoShape === undefined ? current.profile.photoShape : parsePhotoShape(body.photoShape),
        photoHover: body.photoHover === undefined ? current.profile.photoHover ?? 'none' : parsePhotoHover(body.photoHover),
        photoFocus: body.photoFocus === undefined ? current.profile.photoFocus ?? parseFocus({}) : parseFocus(body.photoFocus, current.profile.photoFocus),
        titleFont: body.titleFont === undefined ? current.profile.titleFont : parseTitleFont(body.titleFont),
        titleSize: body.titleSize === undefined ? current.profile.titleSize : parseTitleSize(body.titleSize),
        createdByName: body.createdByName === undefined ? current.profile.createdByName || '' : cleanText(body.createdByName, 60),
        createdByUrl: body.createdByUrl === undefined ? current.profile.createdByUrl || '' : parseOptionalUrl(body.createdByUrl),
        layout: body.layout === undefined ? current.profile.layout ?? null : parseHeroLayout(body.layout),
      },
      };
    });
    await removeUnusedUploads(store, storage, urlsRemoved(before, state.profile));
    res.json(state.profile);
  });

  // Points the profile at a stored photo and removes the previous one.
  async function usePhoto(name) {
    const url = `/uploads/${name}`;
    const previous = store.read().profile.photo;
    await store.update((state) => ({ ...state, profile: { ...state.profile, photo: url } }));
    await removeUnusedUploads(store, storage, [previous]);
    return url;
  }

  // Small photos that pass through this server (local development, or under the Vercel body limit).
  router.post('/profile/photo', upload.single('photo'), async (req, res) => {
    if (!req.file) throw httpError(400, 'Choose a photo');
    const name = await storage.keepUpload(req.file);
    try {
      res.json({ photo: await usePhoto(name) });
    } catch (error) {
      await removeUnusedUploads(store, storage, [`/uploads/${name}`]);
      throw error;
    }
  });

  // Picture for one grid box. The address is set here, never taken from the request body.
  router.post('/profile/grid-box-background', upload.single('image'), async (req, res) => {
    const boxId = String(req.body?.box || '');
    if (!req.file) throw httpError(400, 'Choose an image');
    if (!String(req.file.mimetype || '').startsWith('image/')) throw httpError(400, 'Background must be an image');
    if (!store.read().profile.gridBoxes?.some((box) => box.id === boxId)) throw httpError(400, 'Save the box first, then add its picture');
    const name = await storage.keepUpload(req.file);
    const url = `/uploads/${name}`;
    let previous = '';
    try {
      await store.update((state) => ({
        ...state,
        profile: {
          ...state.profile,
          gridBoxes: (state.profile.gridBoxes || []).map((box) => {
            if (box.id !== boxId) return box;
            previous = box.background?.url || '';
            return { ...box, background: { url, ...parseFocus(req.body, box.background) } };
          }),
        },
      }));
      await removeUnusedUploads(store, storage, [previous]);
      res.json({ box: boxId, url });
    } catch (error) {
      await removeUnusedUploads(store, storage, [url]);
      throw error;
    }
  });

  // Custom fonts: upload a font file with a name; remove it later. Text styles using a removed font fall back to Inter.
  router.post('/profile/fonts', createFontUploader(storage).single('font'), async (req, res) => {
    if (!req.file) throw httpError(400, 'Choose a font file');
    const existing = store.read().profile.customFonts || [];
    if (existing.length >= MAX_CUSTOM_FONTS) throw httpError(400, `Up to ${MAX_CUSTOM_FONTS} custom fonts`);
    const name = await storage.keepUpload(req.file);
    const typedName = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 40) : '';
    const font = { id: newId().slice(0, 12), name: typedName || path.parse(req.file.originalname).name.slice(0, 40), url: `/uploads/${name}` };
    try {
      await store.update((state) => ({
        ...state,
        profile: { ...state.profile, customFonts: [...(state.profile.customFonts || []), font] },
      }));
      res.status(201).json(font);
    } catch (error) {
      await removeUnusedUploads(store, storage, [font.url]);
      throw error;
    }
  });

  router.delete('/profile/fonts/:id', async (req, res) => {
    const removed = (store.read().profile.customFonts || []).find((font) => font.id === req.params.id);
    if (!removed) throw httpError(404, 'Not found');
    await store.update((state) => {
      const key = `custom:${removed.id}`;
      const textStyles = (state.profile.textStyles || []).map((style) => (style.font === key ? { ...style, font: 'inter' } : style));
      return {
        ...state,
        profile: {
          ...state.profile,
          customFonts: (state.profile.customFonts || []).filter((font) => font.id !== req.params.id),
          textStyles,
        },
      };
    });
    await removeUnusedUploads(store, storage, [removed.url]);
    res.json({ ok: true });
  });

  // Large photos: the browser has already sent the file to storage (see /uploads/token).
  router.post('/profile/photo/uploaded', async (req, res) => {
    const name = req.body?.file;
    if (!isUploadName(name) || mediaTypeOf(name) !== 'image' || !(await storage.uploadExists(name))) {
      throw httpError(400, 'Choose a stored photo');
    }
    try {
      res.json({ photo: await usePhoto(name) });
    } catch (error) {
      await removeUnusedUploads(store, storage, [`/uploads/${name}`]);
      throw error;
    }
  });

  // Browser uploads: the server names the file and returns a one-time address, so the file goes straight to storage.
  // Same rules as the server upload: only the main "file" field may carry video.
  router.post('/uploads/start', async (req, res) => {
    if (!storage.directUploads) throw httpError(404, 'Direct uploads are not used on this server');
    const filename = String(req.body?.filename ?? '');
    const type = mediaTypeOf(filename);
    if (!type || (type === 'video' && req.body?.field !== 'file')) throw httpError(400, 'Unsupported file type');
    const name = newUploadName(path.extname(filename).toLowerCase());
    const target = await storage.createDirectUpload(name);
    res.json({ name, url: target.url });
  });

  // Contacts ----------------------------------------------------------------

  router.post('/contacts', async (req, res) => {
    const fields = validateContact(req.body || {});
    const created = await addRecord(store, 'contacts', (state, order) => ({ id: newId(), ...fields, order }));
    res.status(201).json(created);
  });

  router.put('/contacts/:id', async (req, res) => {
    const updated = await updateRecord(store, 'contacts', req.params.id, (state, current) =>
      validateContact({ ...current, ...(req.body || {}) })
    );
    res.json(updated);
  });

  router.delete('/contacts/:id', async (req, res) => {
    await deleteRecord(store, 'contacts', req.params.id);
    res.json({ ok: true });
  });

  router.post('/contacts/:id/move', async (req, res) => {
    await moveRecordAt(store, 'contacts', req.params.id, parseDirection(req.body?.direction), () => 'all');
    res.json({ ok: true });
  });

  // Categories --------------------------------------------------------------

  router.post('/categories', async (req, res) => {
    const body = req.body || {};
    const fields = validateCategory(body, body);
    const created = await addRecord(store, 'categories', (state, order) => ({
      id: newId(),
      ...fields,
      slug: uniqueSlug(slugify(fields.name), state.categories, null),
      order,
    }));
    res.status(201).json(created);
  });

  router.put('/categories/:id', async (req, res) => {
    const body = req.body || {};
    const updated = await updateRecord(store, 'categories', req.params.id, (state, current) => {
      const fields = validateCategory({}, {
        kind: current.kind,
        effect: body.effect ?? current.effect,
        name: body.name ?? current.name,
        description: body.description ?? current.description,
        columns: body.columns ?? current.columns,
        align: body.align ?? current.align,
      });
      return { ...fields, slug: uniqueSlug(slugify(fields.name), state.categories, current.id) };
    });
    res.json(updated);
  });

  router.delete('/categories/:id', async (req, res) => {
    const categoryId = req.params.id;
    const orphanedUploads = [];
    await store.update((state) => {
      const category = state.categories.find((c) => c.id === categoryId);
      if (!category) throw httpError(404, 'Not found');
      for (const item of state.items.filter((i) => i.categoryId === categoryId)) {
        orphanedUploads.push(item.file, item.poster);
      }
      return {
        ...state,
        categories: state.categories.filter((c) => c.id !== categoryId),
        items: state.items.filter((item) => item.categoryId !== categoryId),
        experiences: state.experiences.filter((entry) => entry.categoryId !== categoryId),
      };
    });
    await removeUnusedUploads(store, storage, orphanedUploads);
    res.json({ ok: true });
  });

  router.post('/categories/:id/move', async (req, res) => {
    await moveRecordAt(store, 'categories', req.params.id, parseDirection(req.body?.direction), () => 'all');
    res.json({ ok: true });
  });

  // Messages ----------------------------------------------------------------

  // Choose which feedback appears on the public site. Emails are never published.
  router.put('/messages/:id/feature', async (req, res) => {
    const featured = req.body?.featured === true;
    const updated = await updateRecord(store, 'messages', req.params.id, () => ({ featured }));
    res.json(updated);
  });

  router.delete('/messages/:id', async (req, res) => {
    await deleteRecord(store, 'messages', req.params.id);
    res.json({ ok: true });
  });

  router.use(createAdminContentRouter({ store, storage, upload }));

  return router;
}

module.exports = { createAdminRouter };
