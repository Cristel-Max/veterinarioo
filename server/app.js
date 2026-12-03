'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { Database, localDate } = require('./db');
const { ROLES, STAFF, HttpError, text, EMAIL, PHONE, require_, authenticate, authorize } = require('./http');
const { validateSiteContent, isMediaFilename } = require('./site-content');

const SPECIES = ['Perro', 'Gato', 'Ave', 'Otro'];
const SEXES = ['Hembra', 'Macho'];
const SERVICES = ['Consulta general', 'Vacunación', 'Desparasitación', 'Baño y cuidado'];
const STATUSES = ['Pendiente', 'Confirmada', 'Atendida', 'Cancelada'];
const APPOINTMENT_TIMES = new Set(['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '15:00', '15:30', '16:00', '16:30', '17:00']);
const DEVELOPMENT_JWT_SECRET = 'vetcare-dev-secret-cambia-esto';
const lower = value => String(value).toLocaleLowerCase('es');
const newId = prefix => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const localTime = date => `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function createApp({ dbFile, siteMediaDir, petMediaDir, jwtSecret, jwtExpires, corsOrigins } = {}) {
  const configuredSecret = jwtSecret ?? process.env.JWT_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction && (!configuredSecret || configuredSecret.length < 32)) {
    throw new Error('En producción, JWT_SECRET es obligatorio y debe tener al menos 32 caracteres.');
  }
  const secret = configuredSecret || DEVELOPMENT_JWT_SECRET;
  const expiresIn = jwtExpires || process.env.JWT_EXPIRES || '2h';
  const db = new Database(dbFile || process.env.DB_FILE || path.join(__dirname, 'data', 'db.json'));
  const app = express();
  const api = express.Router();
  const auth = authenticate(db, secret);
  const mediaDirectory = siteMediaDir || process.env.SITE_MEDIA_DIR || path.join(__dirname, 'data', 'site-media');
  const petMediaDirectory = petMediaDir || process.env.PET_MEDIA_DIR || path.join(__dirname, 'data', 'pet-media');
  const petImageExtensions = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };
  const configuredOrigins = corsOrigins ?? process.env.CORS_ORIGINS ??
    (isProduction ? '' : 'http://localhost:4200,http://127.0.0.1:4200');
  const allowedOrigins = new Set(configuredOrigins.split(',').map(origin => origin.trim()).filter(Boolean));

  const publicUser = ({ passwordHash, ...user }) => user;
  const signToken = user => jwt.sign({ sub: user.id, role: user.role, name: user.fullName, email: user.email }, secret, { expiresIn });
  const session = user => ({ token: signToken(user), user: publicUser(user) });
  const isStaff = user => STAFF.includes(user.role);
  const ownedPets = user => isStaff(user) ? db.data.pets : db.data.pets.filter(pet => lower(pet.owner.email) === lower(user.email));
  const visiblePets = user => ownedPets(user).filter(pet => !pet.deletedAt);
  const findVisiblePet = (user, id) => ownedPets(user).find(pet => pet.id === id);
  const findActiveVisiblePet = (user, id) => visiblePets(user).find(pet => pet.id === id);
  const emailTaken = (email, exceptId) => db.data.users.some(user => user.id !== exceptId && lower(user.email) === lower(email));

  function syncOwner(previousEmail, user) {
    for (const pet of db.data.pets) {
      if (lower(pet.owner.email) === lower(previousEmail)) {
        pet.owner = { ...pet.owner, fullName: user.fullName, phone: user.phone, email: user.email };
      }
    }
  }

  function nextDigitalId() {
    let sequence = db.data.pets.reduce((max, pet) => {
      const match = /^VC-\d{4}-(\d{6})$/.exec(pet.digitalId?.code ?? '');
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0) + 1;
    const issuedAt = new Date().toISOString();
    const year = new Date(issuedAt).getFullYear();
    let code = `VC-${year}-${String(sequence).padStart(6, '0')}`;
    while (db.data.pets.some(pet => pet.digitalId?.code === code)) {
      sequence += 1;
      code = `VC-${year}-${String(sequence).padStart(6, '0')}`;
    }
    return { code, issuedAt };
  }

  app.use(cors({
    origin(origin, callback) {
      callback(null, !origin || allowedOrigins.has(origin));
    }
  }));
  app.use(express.json({ limit: '100kb' }));

  api.get('/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

  api.get('/site-content', (_req, res) => res.json(db.data.siteContent.published));
  api.get('/site-content/preview', auth, authorize('Administrador'), (_req, res) => res.json(db.data.siteContent.draft));
  api.get('/site-content/manage', auth, authorize('Administrador'), (_req, res) => res.json(db.data.siteContent));
  api.put('/site-content/draft', auth, authorize('Administrador'), (req, res) => {
    db.data.siteContent.draft = validateSiteContent(req.body);
    db.data.siteContent.draftUpdatedAt = new Date().toISOString();
    db.save();
    res.json(db.data.siteContent);
  });
  api.post('/site-content/publish', auth, authorize('Administrador'), (_req, res) => {
    db.data.siteContent.published = JSON.parse(JSON.stringify(db.data.siteContent.draft));
    db.data.siteContent.publishedAt = new Date().toISOString();
    db.save();
    res.json(db.data.siteContent);
  });
  api.post('/site-content/media', auth, authorize('Administrador'), express.raw({ type: ['image/png', 'image/jpeg', 'image/webp'], limit: '5mb' }), (req, res) => {
    const contentType = String(req.headers['content-type'] || '').split(';')[0].toLowerCase();
    const extensions = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };
    const extension = extensions[contentType];
    const buffer = req.body;
    require_(extension && Buffer.isBuffer(buffer) && buffer.length > 0, 'Selecciona una imagen PNG, JPG o WebP válida.');
    const isPng = contentType === 'image/png' && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const isJpeg = contentType === 'image/jpeg' && buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
    const isWebp = contentType === 'image/webp' && buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
    require_(isPng || isJpeg || isWebp, 'El contenido del archivo no coincide con su formato de imagen.');
    fs.mkdirSync(mediaDirectory, { recursive: true });
    const filename = `${crypto.randomUUID()}${extension}`;
    const destination = path.join(mediaDirectory, filename);
    const temporary = `${destination}.${process.pid}.tmp`;
    fs.writeFileSync(temporary, buffer, { flag: 'wx' });
    try {
      fs.renameSync(temporary, destination);
    } catch (error) {
      try {
        fs.unlinkSync(temporary);
      } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') throw cleanupError;
      }
      throw error;
    }
    res.status(201).json({ url: `/api/site-content/media/${filename}` });
  });
  api.get('/site-content/media/:filename', (req, res, next) => {
    if (!isMediaFilename(req.params.filename)) return next(new HttpError(404, 'Imagen no encontrada.', 'NOT_FOUND'));
    const file = path.join(mediaDirectory, req.params.filename);
    if (!fs.existsSync(file)) return next(new HttpError(404, 'Imagen no encontrada.', 'NOT_FOUND'));
    return res.sendFile(file, { headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } }, error => {
      if (error) next(error);
    });
  });

  // ---------- Autenticación ----------
  api.post('/auth/login', (req, res) => {
    const email = text(req.body.email);
    const user = db.data.users.find(item => lower(item.email) === lower(email));
    if (!user || !bcrypt.compareSync(String(req.body.password ?? ''), user.passwordHash)) {
      throw new HttpError(401, 'El correo o la contraseña no coinciden.', 'INVALID_CREDENTIALS');
    }
    res.json(session(user));
  });

  api.post('/auth/register', (req, res) => {
    const fullName = text(req.body.fullName), email = text(req.body.email), phone = text(req.body.phone), password = String(req.body.password ?? '');
    require_(fullName.length >= 3, 'Ingresa tu nombre completo.');
    require_(EMAIL.test(email), 'Ingresa un correo válido.');
    require_(PHONE.test(phone), 'Ingresa un teléfono válido.');
    require_(password.length >= 8, 'La contraseña debe tener al menos 8 caracteres.');
    if (emailTaken(email)) throw new HttpError(409, 'Ya existe una cuenta con ese correo.', 'EMAIL_TAKEN');
    const user = { id: newId('user'), fullName, email, phone, role: 'Cliente', passwordHash: bcrypt.hashSync(password, 10), createdAt: new Date().toISOString() };
    db.data.users.push(user);
    db.save();
    res.status(201).json(session(user));
  });

  api.get('/auth/me', auth, (req, res) => res.json(publicUser(req.user)));

  api.put('/auth/me', auth, (req, res) => {
    const fullName = text(req.body.fullName), email = text(req.body.email), phone = text(req.body.phone);
    require_(fullName.length >= 3, 'Ingresa tu nombre completo.');
    require_(EMAIL.test(email), 'Ingresa un correo válido.');
    require_(phone === '' || PHONE.test(phone), 'Ingresa un teléfono válido.');
    if (emailTaken(email, req.user.id)) throw new HttpError(409, 'Ya existe otra cuenta con ese correo.', 'EMAIL_TAKEN');
    const previousEmail = req.user.email;
    Object.assign(req.user, { fullName, email, phone });
    if (req.user.role === 'Cliente') syncOwner(previousEmail, req.user);
    db.save();
    res.json(session(req.user));
  });

  api.put('/auth/password', auth, (req, res) => {
    const current = String(req.body.currentPassword ?? ''), next = String(req.body.newPassword ?? '');
    if (!bcrypt.compareSync(current, req.user.passwordHash)) throw new HttpError(400, 'La contraseña actual no es correcta.', 'WRONG_PASSWORD');
    require_(next.length >= 8, 'La nueva contraseña debe tener al menos 8 caracteres.');
    req.user.passwordHash = bcrypt.hashSync(next, 10);
    db.save();
    res.status(204).end();
  });

  // ---------- Usuarios (solo administrador) ----------
  const users = express.Router();
  users.use(auth, authorize('Administrador'));

  function readUserBody(body, { creating }) {
    const data = { fullName: text(body.fullName), email: text(body.email), phone: text(body.phone), role: text(body.role) };
    require_(data.fullName.length >= 3, 'Ingresa el nombre completo.');
    require_(EMAIL.test(data.email), 'Ingresa un correo válido.');
    require_(data.phone === '' || PHONE.test(data.phone), 'Ingresa un teléfono válido.');
    require_(ROLES.includes(data.role), 'Elige un rol válido.');
    const password = String(body.password ?? '');
    require_(creating ? password.length >= 8 : password === '' || password.length >= 8, 'La contraseña debe tener al menos 8 caracteres.');
    return { ...data, password };
  }

  users.get('/', (_req, res) => res.json(db.data.users.map(publicUser).sort((a, b) => a.fullName.localeCompare(b.fullName))));
  users.get('/:id', (req, res) => {
    const user = db.data.users.find(item => item.id === req.params.id);
    if (!user) throw new HttpError(404, 'Usuario no encontrado.');
    res.json(publicUser(user));
  });
  users.post('/', (req, res) => {
    const data = readUserBody(req.body, { creating: true });
    if (emailTaken(data.email)) throw new HttpError(409, 'Ya existe una cuenta con ese correo.', 'EMAIL_TAKEN');
    const { password, ...fields } = data;
    const user = { id: newId('user'), ...fields, passwordHash: bcrypt.hashSync(password, 10), createdAt: new Date().toISOString() };
    db.data.users.push(user);
    db.save();
    res.status(201).json(publicUser(user));
  });
  users.put('/:id', (req, res) => {
    const user = db.data.users.find(item => item.id === req.params.id);
    if (!user) throw new HttpError(404, 'Usuario no encontrado.');
    const { password, ...fields } = readUserBody(req.body, { creating: false });
    if (emailTaken(fields.email, user.id)) throw new HttpError(409, 'Ya existe otra cuenta con ese correo.', 'EMAIL_TAKEN');
    if (user.id === req.user.id && fields.role !== 'Administrador') throw new HttpError(400, 'No puedes quitarte el rol de administrador.', 'SELF_DEMOTION');
    const previousEmail = user.email;
    Object.assign(user, fields);
    if (password) user.passwordHash = bcrypt.hashSync(password, 10);
    if (user.role === 'Cliente') syncOwner(previousEmail, user);
    db.save();
    res.json(publicUser(user));
  });
  users.delete('/:id', (req, res) => {
    if (req.params.id === req.user.id) throw new HttpError(400, 'No puedes eliminar tu propia cuenta.', 'SELF_DELETE');
    const index = db.data.users.findIndex(item => item.id === req.params.id);
    if (index < 0) throw new HttpError(404, 'Usuario no encontrado.');
    db.data.users.splice(index, 1);
    db.save();
    res.status(204).end();
  });
  api.use('/users', users);

  // ---------- Mascotas ----------
  const pets = express.Router();
  pets.use(auth);

  function readPetBody(body, user, existing) {
    const pet = { name: text(body.name), species: text(body.species), breed: text(body.breed), age: Number(body.age), sex: text(body.sex) };
    require_(pet.name.length >= 2, 'Ingresa el nombre de la mascota.');
    require_(SPECIES.includes(pet.species), 'Elige una especie válida.');
    require_(SEXES.includes(pet.sex), 'Elige el sexo de la mascota.');
    require_(Number.isFinite(pet.age) && pet.age >= 0 && pet.age <= 40, 'Ingresa una edad válida (0 a 40 años).');
    if (!isStaff(user)) return { pet, owner: existing ? existing.owner : { id: user.id, fullName: user.fullName, phone: user.phone, email: user.email } };
    const owner = { id: existing?.owner.id ?? newId('owner'), fullName: text(body.ownerName), phone: text(body.ownerPhone), email: text(body.ownerEmail) };
    require_(owner.fullName.length >= 3, 'Ingresa el nombre del dueño.');
    require_(PHONE.test(owner.phone), 'Ingresa un teléfono válido para el dueño.');
    require_(EMAIL.test(owner.email), 'Ingresa un correo válido para el dueño.');
    return { pet, owner };
  }

  pets.get('/', (req, res) => {
    const q = lower(text(req.query.q ?? ''));
    const source = req.query.includeDeleted === 'true' ? ownedPets(req.user) : visiblePets(req.user);
    const list = source.filter(pet => !q || lower(`${pet.name} ${pet.species} ${pet.breed} ${pet.owner.fullName} ${pet.digitalId.code}`).includes(q));
    res.json([...list].sort((a, b) => a.name.localeCompare(b.name)));
  });
  pets.get('/:id/photo', (req, res, next) => {
    const pet = findVisiblePet(req.user, req.params.id);
    const extension = petImageExtensions[pet?.photoMimeType];
    if (!pet || !extension || !pet.photoUrl) throw new HttpError(404, 'Fotografía no encontrada.', 'NOT_FOUND');
    const file = path.join(petMediaDirectory, `${pet.id}${extension}`);
    if (!fs.existsSync(file)) throw new HttpError(404, 'Fotografía no encontrada.', 'NOT_FOUND');
    return res.sendFile(file, {
      headers: {
        'Content-Type': pet.photoMimeType,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff'
      }
    }, error => {
      if (error) next(error);
    });
  });
  pets.get('/:id', (req, res) => {
    const pet = findVisiblePet(req.user, req.params.id);
    if (!pet) throw new HttpError(404, 'Mascota no encontrada.');
    res.json(pet);
  });
  pets.post('/', (req, res) => {
    const { pet, owner } = readPetBody(req.body, req.user);
    const created = { id: newId('pet'), ...pet, owner, digitalId: nextDigitalId(), createdAt: new Date().toISOString(), photoUrl: null, photoMimeType: null };
    db.data.pets.push(created);
    db.save();
    res.status(201).json(created);
  });
  pets.put('/:id', (req, res) => {
    const existing = findActiveVisiblePet(req.user, req.params.id);
    if (!existing) throw new HttpError(404, 'Mascota no encontrada.');
    const { pet, owner } = readPetBody(req.body, req.user, existing);
    Object.assign(existing, pet, { owner });
    db.save();
    res.json(existing);
  });
  pets.put('/:id/photo', express.raw({ type: Object.keys(petImageExtensions), limit: '5mb' }), (req, res) => {
    const existing = findActiveVisiblePet(req.user, req.params.id);
    if (!existing) throw new HttpError(404, 'Mascota no encontrada.', 'NOT_FOUND');
    const contentType = String(req.headers['content-type'] || '').split(';')[0].toLowerCase();
    const extension = petImageExtensions[contentType];
    const buffer = req.body;
    require_(extension && Buffer.isBuffer(buffer) && buffer.length > 0, 'Selecciona una imagen PNG, JPG o WebP válida.');
    const hasValidSignature = contentType === 'image/png'
      ? buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : contentType === 'image/jpeg'
        ? buffer.length >= 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255
        : buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
    require_(hasValidSignature, 'El contenido del archivo no coincide con su formato de imagen.');

    fs.mkdirSync(petMediaDirectory, { recursive: true });
    const destination = path.join(petMediaDirectory, `${existing.id}${extension}`);
    const temporary = `${destination}.${process.pid}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(temporary, buffer, { flag: 'wx' });
    const previousMimeType = existing.photoMimeType;
    const previousPhotoUrl = existing.photoUrl;
    const previousExtension = petImageExtensions[previousMimeType];
    const previousFile = previousExtension ? path.join(petMediaDirectory, `${existing.id}${previousExtension}`) : null;
    const backups = [];
    try {
      for (const file of new Set([previousFile, destination].filter(Boolean))) {
        if (!fs.existsSync(file)) continue;
        const backup = `${file}.${process.pid}.${crypto.randomUUID()}.bak`;
        fs.renameSync(file, backup);
        backups.push({ file, backup });
      }
      fs.renameSync(temporary, destination);
      existing.photoMimeType = contentType;
      existing.photoUrl = `/api/pets/${encodeURIComponent(existing.id)}/photo`;
      db.save();
    } catch (error) {
      existing.photoMimeType = previousMimeType;
      existing.photoUrl = previousPhotoUrl;
      if (fs.existsSync(destination)) fs.unlinkSync(destination);
      for (const { file, backup } of backups.reverse()) {
        if (fs.existsSync(backup)) fs.renameSync(backup, file);
      }
      if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
      throw error;
    }

    for (const { backup } of backups) {
      try {
        fs.unlinkSync(backup);
      } catch (error) {
        if (error.code !== 'ENOENT') console.error('No se pudo limpiar la fotografía anterior de la mascota.', error);
      }
    }
    res.json(existing);
  });
  pets.delete('/:id/photo', (req, res) => {
    const existing = findActiveVisiblePet(req.user, req.params.id);
    if (!existing) throw new HttpError(404, 'Mascota no encontrada.', 'NOT_FOUND');
    const previousMimeType = existing.photoMimeType;
    const previousPhotoUrl = existing.photoUrl;
    const extension = petImageExtensions[previousMimeType];
    const photoFile = extension ? path.join(petMediaDirectory, `${existing.id}${extension}`) : null;
    let backup = null;
    if (photoFile && fs.existsSync(photoFile)) {
      backup = `${photoFile}.${process.pid}.${crypto.randomUUID()}.bak`;
      fs.renameSync(photoFile, backup);
    }

    existing.photoMimeType = null;
    existing.photoUrl = null;
    try {
      db.save();
    } catch (error) {
      existing.photoMimeType = previousMimeType;
      existing.photoUrl = previousPhotoUrl;
      if (backup && fs.existsSync(backup)) fs.renameSync(backup, photoFile);
      throw error;
    }

    if (backup) {
      try {
        fs.unlinkSync(backup);
      } catch (error) {
        if (error.code !== 'ENOENT') console.error('No se pudo limpiar el respaldo de la fotografía eliminada.', error);
      }
    }
    res.json(existing);
  });
  pets.delete('/:id', authorize('Administrador', 'Cliente'), (req, res) => {
    const existing = findActiveVisiblePet(req.user, req.params.id);
    if (!existing) throw new HttpError(404, 'Mascota no encontrada.');
    const hasClinicalHistory = db.data.appointments.some(item => item.petId === existing.id) ||
      db.data.records.some(item => item.petId === existing.id);
    if (req.user.role === 'Cliente' || hasClinicalHistory) {
      existing.deletedAt = new Date().toISOString();
      db.save();
      return res.json(existing);
    }

    const photoExtension = petImageExtensions[existing.photoMimeType];
    db.data.pets = db.data.pets.filter(pet => pet.id !== req.params.id);
    db.data.appointments = db.data.appointments.filter(item => item.petId !== req.params.id);
    db.data.records = db.data.records.filter(item => item.petId !== req.params.id);
    db.save();
    if (photoExtension) {
      try {
        fs.unlinkSync(path.join(petMediaDirectory, `${existing.id}${photoExtension}`));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    res.status(204).end();
  });
  api.use('/pets', pets);

  // ---------- Citas ----------
  const appointments = express.Router();
  appointments.use(auth);
  const visibleAppointments = user => {
    const ids = new Set(ownedPets(user).map(pet => pet.id));
    return db.data.appointments.filter(item => ids.has(item.petId));
  };

  appointments.get('/availability', (req, res) => {
    const date = text(req.query.date);
    require_(isCalendarDate(date), 'Indica una fecha real válida (AAAA-MM-DD).');
    const taken = db.data.appointments.filter(item => item.date === date && item.status !== 'Cancelada').map(item => item.time);
    res.json({ date, taken });
  });
  appointments.get('/', (req, res) => {
    const { petId, date, status } = req.query;
    const list = visibleAppointments(req.user).filter(item => (!petId || item.petId === petId) && (!date || item.date === date) && (!status || item.status === status));
    res.json([...list].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)));
  });
  appointments.get('/:id', (req, res) => {
    const item = visibleAppointments(req.user).find(entry => entry.id === req.params.id);
    if (!item) throw new HttpError(404, 'Cita no encontrada.');
    res.json(item);
  });
  appointments.post('/', (req, res) => {
    const body = { petId: text(req.body.petId), date: text(req.body.date), time: text(req.body.time), reason: text(req.body.reason), service: text(req.body.service), serviceOption: text(req.body.serviceOption) };
    if (!findActiveVisiblePet(req.user, body.petId)) throw new HttpError(400, 'No puedes reservar una cita para una mascota que no pertenece a tu cuenta o está eliminada.', 'PET_NOT_ALLOWED');
    require_(isCalendarDate(body.date) && APPOINTMENT_TIMES.has(body.time), 'Elige una fecha válida y un horario disponible.');
    require_(SERVICES.includes(body.service), 'Elige un servicio válido.');
    if (!body.reason) body.reason = body.service;
    const now = new Date();
    if (body.date < localDate(now) || (body.date === localDate(now) && body.time <= localTime(now))) {
      throw new HttpError(400, 'Elige una fecha y hora futuras para la cita.', 'PAST_DATE');
    }
    if (db.data.appointments.some(item => item.date === body.date && item.time === body.time && item.status !== 'Cancelada')) {
      throw new HttpError(409, 'Ese horario ya está reservado. Elige otro.', 'SLOT_TAKEN');
    }
    const appointment = { id: newId('appointment'), ...body, serviceOption: body.serviceOption || undefined, status: 'Confirmada', createdAt: now.toISOString() };
    db.data.appointments.push(appointment);
    db.save();
    res.status(201).json(appointment);
  });
  appointments.put('/:id', (req, res) => {
    const item = visibleAppointments(req.user).find(entry => entry.id === req.params.id);
    if (!item) throw new HttpError(404, 'Cita no encontrada.');
    const status = text(req.body.status);
    require_(STATUSES.includes(status), 'Estado de cita no válido.');
    if (!isStaff(req.user) && status !== 'Cancelada') throw new HttpError(403, 'Solo puedes cancelar tus citas.', 'FORBIDDEN');
    item.status = status;
    db.save();
    res.json(item);
  });
  appointments.delete('/:id', authorize('Administrador'), (req, res) => {
    const index = db.data.appointments.findIndex(item => item.id === req.params.id);
    if (index < 0) throw new HttpError(404, 'Cita no encontrada.');
    db.data.appointments.splice(index, 1);
    db.save();
    res.status(204).end();
  });
  api.use('/appointments', appointments);

  // ---------- Historial médico ----------
  const records = express.Router();
  records.use(auth);

  function readRecordBody(body) {
    const data = { petId: text(body.petId), date: text(body.date), reason: text(body.reason), diagnosis: text(body.diagnosis), treatment: text(body.treatment), veterinarian: text(body.veterinarian) };
    require_(db.data.pets.some(pet => pet.id === data.petId && !pet.deletedAt), 'Elige una mascota activa.');
    require_(isCalendarDate(data.date) && data.date <= localDate(new Date()), 'Indica una fecha real y no futura para la atención.');
    require_(data.reason.length >= 3 && data.diagnosis.length >= 3 && data.treatment.length >= 3, 'Completa motivo, diagnóstico y tratamiento.');
    require_(data.veterinarian.length >= 3, 'Indica el veterinario responsable.');
    return data;
  }

  records.get('/', (req, res) => {
    const ids = new Set(ownedPets(req.user).map(pet => pet.id));
    const list = db.data.records.filter(item => ids.has(item.petId) && (!req.query.petId || item.petId === req.query.petId));
    res.json([...list].sort((a, b) => b.date.localeCompare(a.date)));
  });
  records.post('/', authorize(...STAFF), (req, res) => {
    const data = readRecordBody(req.body);
    const record = { id: newId('record'), ...data };
    db.data.records.push(record);
    const matching = db.data.appointments.find(item => item.petId === data.petId && item.date === data.date && item.status === 'Confirmada');
    if (matching) matching.status = 'Atendida';
    db.save();
    res.status(201).json(record);
  });
  records.put('/:id', authorize(...STAFF), (req, res) => {
    const record = db.data.records.find(item => item.id === req.params.id);
    if (!record) throw new HttpError(404, 'Registro no encontrado.');
    Object.assign(record, readRecordBody(req.body));
    db.save();
    res.json(record);
  });
  records.delete('/:id', authorize('Administrador'), (req, res) => {
    const index = db.data.records.findIndex(item => item.id === req.params.id);
    if (index < 0) throw new HttpError(404, 'Registro no encontrado.');
    db.data.records.splice(index, 1);
    db.save();
    res.status(204).end();
  });
  api.use('/records', records);

  api.use((_req, _res, next) => next(new HttpError(404, 'Recurso no encontrado.', 'NOT_FOUND')));
  app.use('/api', api);

  // Sirve la aplicación Angular compilada (npm run serve:prod).
  const dist = path.join(__dirname, '..', 'dist', 'vetcare');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((error, _req, res, _next) => {
    if (error.type === 'entity.parse.failed') error = new HttpError(400, 'El cuerpo de la petición no es un JSON válido.', 'BAD_JSON');
    const status = error instanceof HttpError ? error.status : (error.status || 500);
    if (status >= 500) console.error(error);
    res.status(status).json({ message: status >= 500 ? 'Error interno del servidor.' : error.message, code: error.code });
  });

  return { app, db };
}

module.exports = { createApp };
