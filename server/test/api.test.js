'use strict';
// Pruebas funcionales de la API REST: node --test server/test/   (npm run test:api)
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const jwt = require('jsonwebtoken');
const { createApp } = require('../app');
const { Database } = require('../db');

const SECRET = 'secreto-de-pruebas-con-longitud-suficiente-para-produccion';
let server, base, dbDir, db;

const ACCOUNTS = {
  admin: { email: 'admin@vetcare.com', password: 'VetCare2026!' },
  vet: { email: 'vet@vetcare.pe', password: 'Vet2026!' },
  client: { email: 'maria@email.com', password: 'Cliente2026!' }
};

async function call(method, url, { token, body } = {}) {
  const response = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}
const login = async role => (await call('POST', '/auth/login', { body: ACCOUNTS[role] })).body.token;
const futureDate = days => { const d = new Date(); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

test('producción exige un secreto JWT fuerte', () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousSecret = process.env.JWT_SECRET;
  process.env.NODE_ENV = 'production';
  delete process.env.JWT_SECRET;
  try {
    assert.throws(() => createApp({ dbFile: path.join(os.tmpdir(), 'vetcare-unused-db.json') }), /JWT_SECRET es obligatorio/);
    assert.throws(() => createApp({ jwtSecret: 'corto', dbFile: path.join(os.tmpdir(), 'vetcare-unused-db.json') }), /JWT_SECRET es obligatorio/);
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});

test('una base JSON corrupta se rechaza sin sobrescribir su contenido', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vetcare-corrupt-'));
  const file = path.join(directory, 'db.json');
  const corrupted = '{"users": [';
  fs.writeFileSync(file, corrupted);
  try {
    assert.throws(() => new Database(file), /JSON inválido y no se modificará/);
    assert.equal(fs.readFileSync(file, 'utf8'), corrupted);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('migra una base anterior sin reemplazar sus datos', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vetcare-migration-'));
  const file = path.join(directory, 'db.json');
  const legacy = { users: [{ id: 'keep-user' }], pets: [], appointments: [], records: [], extension: { keep: true } };
  fs.writeFileSync(file, JSON.stringify(legacy));
  try {
    const database = new Database(file);
    assert.equal(database.data.users[0].id, 'keep-user');
    assert.deepEqual(database.data.extension, { keep: true });
    assert.equal(database.data.siteContent.published.hero.title, 'Cuidado experto para cada etapa de su vida');
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(saved.users[0].id, 'keep-user');
    assert.ok(saved.siteContent);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('CORS solo habilita orígenes configurados', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vetcare-cors-'));
  const { app } = createApp({
    dbFile: path.join(directory, 'db.json'),
    siteMediaDir: path.join(directory, 'site-media'),
    jwtSecret: SECRET,
    corsOrigins: 'https://vetcare.example'
  });
  const server = await new Promise(resolve => {
    const listeningServer = app.listen(0, () => resolve(listeningServer));
  });
  try {
    const url = `http://localhost:${server.address().port}/api/health`;
    const rejected = await fetch(url, { headers: { Origin: 'https://untrusted.example' } });
    const accepted = await fetch(url, { headers: { Origin: 'https://vetcare.example' } });
    assert.equal(rejected.headers.get('access-control-allow-origin'), null);
    assert.equal(accepted.headers.get('access-control-allow-origin'), 'https://vetcare.example');
  } finally {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test.before(async () => {
  dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vetcare-'));
  const instance = createApp({ dbFile: path.join(dbDir, 'db.json'), siteMediaDir: path.join(dbDir, 'site-media'), petMediaDir: path.join(dbDir, 'pet-media'), jwtSecret: SECRET, jwtExpires: '1h' });
  db = instance.db;
  const { app } = instance;
  await new Promise(resolve => { server = app.listen(0, resolve); });
  base = `http://localhost:${server.address().port}/api`;
});
test.after(() => { server.close(); fs.rmSync(dbDir, { recursive: true, force: true }); });

test.describe('Autenticación con JWT', () => {
  test('login válido devuelve un JWT firmado con rol y expiración', async () => {
    const { status, body } = await call('POST', '/auth/login', { body: ACCOUNTS.admin });
    assert.equal(status, 200);
    const payload = jwt.verify(body.token, SECRET);
    assert.equal(payload.role, 'Administrador');
    assert.ok(payload.exp > payload.iat);
    assert.equal(body.user.passwordHash, undefined, 'nunca se expone el hash');
  });
  test('las tres cuentas de demostración inician sesión con el rol esperado', async () => {
    const expectedRoles = { admin: 'Administrador', vet: 'Veterinario', client: 'Cliente' };
    for (const [account, credentials] of Object.entries(ACCOUNTS)) {
      const { status, body } = await call('POST', '/auth/login', { body: credentials });
      assert.equal(status, 200, `la cuenta ${account} debe poder iniciar sesión`);
      assert.equal(body.user.role, expectedRoles[account]);
    }
  });
  test('credenciales incorrectas → 401', async () => {
    const { status, body } = await call('POST', '/auth/login', { body: { email: 'admin@vetcare.com', password: 'x' } });
    assert.equal(status, 401);
    assert.equal(body.code, 'INVALID_CREDENTIALS');
  });
  test('sin token → 401 NO_TOKEN', async () => {
    const { status, body } = await call('GET', '/pets');
    assert.equal(status, 401);
    assert.equal(body.code, 'NO_TOKEN');
  });
  test('token manipulado → 401 TOKEN_INVALID', async () => {
    const token = await login('admin');
    const { status, body } = await call('GET', '/pets', { token: token.slice(0, -3) + 'abc' });
    assert.equal(status, 401);
    assert.equal(body.code, 'TOKEN_INVALID');
  });
  test('token vencido → 401 TOKEN_EXPIRED', async () => {
    const expired = jwt.sign({ sub: 'user-admin', role: 'Administrador' }, SECRET, { expiresIn: -10 });
    const { status, body } = await call('GET', '/pets', { token: expired });
    assert.equal(status, 401);
    assert.equal(body.code, 'TOKEN_EXPIRED');
  });
  test('registro crea una cuenta Cliente y devuelve JWT; correo duplicado → 409', async () => {
    const data = { fullName: 'Nuevo Cliente', email: 'nuevo@email.com', phone: '999 000 111', password: 'Clave12345' };
    const first = await call('POST', '/auth/register', { body: data });
    assert.equal(first.status, 201);
    assert.equal(first.body.user.role, 'Cliente');
    assert.equal((await call('POST', '/auth/register', { body: data })).status, 409);
  });
  test('registro con datos inválidos → 400', async () => {
    const { status } = await call('POST', '/auth/register', { body: { fullName: 'x', email: 'no', phone: '1', password: '123' } });
    assert.equal(status, 400);
  });
});

test.describe('Autorización por rol', () => {
  test('solo el administrador accede a /users', async () => {
    assert.equal((await call('GET', '/users', { token: await login('admin') })).status, 200);
    assert.equal((await call('GET', '/users', { token: await login('vet') })).status, 403);
    assert.equal((await call('GET', '/users', { token: await login('client') })).status, 403);
  });
  test('el cliente solo ve sus mascotas; el personal ve todas', async () => {
    const client = await call('GET', '/pets', { token: await login('client') });
    assert.deepEqual(client.body.map(pet => pet.name), ['Luna']);
    assert.equal((await call('GET', '/pets', { token: await login('vet') })).body.length, 3);
  });
  test('el cliente no puede ver la mascota de otra persona (404)', async () => {
    assert.equal((await call('GET', '/pets/pet-milo', { token: await login('client') })).status, 404);
  });
  test('el veterinario no elimina mascotas y el cliente no puede eliminar una ajena', async () => {
    assert.equal((await call('DELETE', '/pets/pet-rocky', { token: await login('vet') })).status, 403);
    assert.equal((await call('DELETE', '/pets/pet-milo', { token: await login('client') })).status, 404);
    assert.equal((await call('GET', '/pets/pet-milo', { token: await login('admin') })).status, 200);
  });
  test('el cliente no puede registrar historial médico', async () => {
    const body = { petId: 'pet-luna', date: futureDate(-1), reason: 'Control', diagnosis: 'Sano', treatment: 'Ninguno', veterinarian: 'Dra. Cruz' };
    assert.equal((await call('POST', '/records', { token: await login('client'), body })).status, 403);
  });
  test('el cliente solo puede cancelar citas, no confirmarlas', async () => {
    const token = await login('client');
    assert.equal((await call('PUT', '/appointments/appt-1', { token, body: { status: 'Atendida' } })).status, 403);
  });
});

test.describe('CRUD de mascotas (GET, POST, PUT, DELETE)', () => {
  let petId;
  test('POST crea la mascota y emite el DNI digital consecutivo', async () => {
    const token = await login('admin');
    const { status, body } = await call('POST', '/pets', { token, body: { name: 'Toby', species: 'Perro', breed: '', age: 2, sex: 'Macho', ownerName: 'Carlos Pérez', ownerPhone: '987 111 222', ownerEmail: 'carlos@email.com' } });
    assert.equal(status, 201);
    assert.match(body.digitalId.code, /^VC-\d{4}-000004$/);
    assert.equal(body.photoUrl, null);
    assert.equal(body.photoMimeType, null);
    const persisted = await call('GET', `/pets/${body.id}`, { token });
    assert.equal(persisted.body.photoUrl, null);
    assert.equal(persisted.body.photoMimeType, null);
    petId = body.id;
  });
  test('PUT actualiza datos y conserva el DNI', async () => {
    const token = await login('admin');
    const before = (await call('GET', `/pets/${petId}`, { token })).body;
    const { status, body } = await call('PUT', `/pets/${petId}`, { token, body: { name: 'Toby Jr', species: 'Perro', breed: 'Criollo', age: 3, sex: 'Macho', ownerName: 'Carlos Pérez', ownerPhone: '987 111 222', ownerEmail: 'carlos@email.com' } });
    assert.equal(status, 200);
    assert.equal(body.name, 'Toby Jr');
    assert.equal(body.digitalId.code, before.digitalId.code);
  });
  test('las fotografías se guardan y solo se descargan con autorización sobre la mascota', async () => {
    const token = await login('admin');
    const image = Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x01]);
    const upload = await fetch(`${base}/pets/${petId}/photo`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/jpeg' },
      body: image
    });
    assert.equal(upload.status, 200);
    const pet = await upload.json();
    assert.equal(pet.photoMimeType, 'image/jpeg');
    assert.equal(pet.photoUrl, `/api/pets/${petId}/photo`);

    const download = await fetch(`${base}/pets/${petId}/photo`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(download.status, 200);
    assert.equal(download.headers.get('content-type'), 'image/jpeg');
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), image);
    const replacementImage = Buffer.from([0xff, 0xd8, 0xff, 0x02, 0x03]);
    const replacement = await fetch(`${base}/pets/${petId}/photo`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/jpeg' },
      body: replacementImage
    });
    assert.equal(replacement.status, 200);
    assert.equal((await replacement.json()).photoUrl, pet.photoUrl);
    const unchangedPhotoUpdate = await call('PUT', `/pets/${petId}`, {
      token,
      body: { name: 'Toby Jr', species: 'Perro', breed: 'Criollo', age: 3, sex: 'Macho', ownerName: 'Carlos Pérez', ownerPhone: '987 111 222', ownerEmail: 'carlos@email.com' }
    });
    assert.equal(unchangedPhotoUpdate.status, 200);
    assert.equal(unchangedPhotoUpdate.body.photoUrl, pet.photoUrl);
    assert.equal(unchangedPhotoUpdate.body.photoMimeType, pet.photoMimeType);
    const replacedDownload = await fetch(`${base}/pets/${petId}/photo`, { headers: { Authorization: `Bearer ${token}` } });
    assert.deepEqual(Buffer.from(await replacedDownload.arrayBuffer()), replacementImage);
    assert.equal((await fetch(`${base}/pets/${petId}/photo`, { headers: { Authorization: `Bearer ${await login('client')}` } })).status, 404);
    const forbiddenUpload = await fetch(`${base}/pets/${petId}/photo`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${await login('client')}`, 'Content-Type': 'image/jpeg' },
      body: image
    });
    assert.equal(forbiddenUpload.status, 404);
  });
  test('rechaza una imagen cuyo contenido no coincide con su MIME', async () => {
    const token = await login('admin');
    const response = await fetch(`${base}/pets/${petId}/photo`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/png' },
      body: Buffer.from('not a PNG')
    });
    assert.equal(response.status, 400);
    const download = await fetch(`${base}/pets/${petId}/photo`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(download.status, 200);
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), Buffer.from([0xff, 0xd8, 0xff, 0x02, 0x03]));
  });
  test('un fallo al persistir conserva la fotografía original al reemplazarla o eliminarla', async () => {
    const token = await login('admin');
    const originalSave = db.save;
    db.save = () => { throw new Error('fallo de persistencia simulado'); };
    try {
      const replacement = await fetch(`${base}/pets/${petId}/photo`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/jpeg' },
        body: Buffer.from([0xff, 0xd8, 0xff, 0x12, 0x34])
      });
      assert.equal(replacement.status, 500);
      const deletion = await fetch(`${base}/pets/${petId}/photo`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.equal(deletion.status, 500);
    } finally {
      db.save = originalSave;
    }

    const download = await fetch(`${base}/pets/${petId}/photo`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(download.status, 200);
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), Buffer.from([0xff, 0xd8, 0xff, 0x02, 0x03]));
  });
  test('la foto se elimina solo después de autorizar y conserva el registro de la mascota', async () => {
    const clientToken = await login('client');
    const forbidden = await fetch(`${base}/pets/${petId}/photo`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${clientToken}` }
    });
    assert.equal(forbidden.status, 404);
    assert.equal(fs.existsSync(path.join(dbDir, 'pet-media', `${petId}.jpg`)), true);

    const token = await login('admin');
    const response = await fetch(`${base}/pets/${petId}/photo`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(response.status, 200);
    const pet = await response.json();
    assert.equal(pet.photoUrl, null);
    assert.equal(pet.photoMimeType, null);
    assert.equal(fs.existsSync(path.join(dbDir, 'pet-media', `${petId}.jpg`)), false);
    assert.equal((await fetch(`${base}/pets/${petId}/photo`, { headers: { Authorization: `Bearer ${token}` } })).status, 404);
  });
  test('POST con datos inválidos → 400', async () => {
    const { status } = await call('POST', '/pets', { token: await login('admin'), body: { name: '', species: 'Dragón', age: 99, sex: 'X' } });
    assert.equal(status, 400);
  });
  test('un cliente registra una mascota y queda asociada a su cuenta', async () => {
    const { body } = await call('POST', '/pets', { token: await login('client'), body: { name: 'Kira', species: 'Gato', breed: '', age: 1, sex: 'Hembra', ownerName: 'HACK', ownerPhone: '1', ownerEmail: 'hack@x.com' } });
    assert.equal(body.owner.email, 'maria@email.com');
  });
  test('DELETE (administrador) elimina la mascota y sus datos asociados', async () => {
    const token = await login('admin');
    assert.equal((await call('DELETE', `/pets/${petId}`, { token })).status, 204);
    assert.equal((await call('GET', `/pets/${petId}`, { token })).status, 404);
    assert.equal(fs.existsSync(path.join(dbDir, 'pet-media', `${petId}.jpg`)), false);
  });
});

test.describe('CRUD de usuarios (administrador)', () => {
  let userId;
  test('POST crea un veterinario que puede iniciar sesión', async () => {
    const token = await login('admin');
    const { status, body } = await call('POST', '/users', { token, body: { fullName: 'Dr. Luis Paredes', email: 'luis@vetcare.pe', phone: '900 111 222', role: 'Veterinario', password: 'Vet12345!' } });
    assert.equal(status, 201);
    userId = body.id;
    const session = await call('POST', '/auth/login', { body: { email: 'luis@vetcare.pe', password: 'Vet12345!' } });
    assert.equal(session.body.user.role, 'Veterinario');
  });
  test('PUT cambia el rol', async () => {
    const token = await login('admin');
    const { body } = await call('PUT', `/users/${userId}`, { token, body: { fullName: 'Dr. Luis Paredes', email: 'luis@vetcare.pe', phone: '900 111 222', role: 'Administrador' } });
    assert.equal(body.role, 'Administrador');
  });
  test('el administrador no puede eliminarse ni quitarse el rol a sí mismo', async () => {
    const token = await login('admin');
    assert.equal((await call('DELETE', '/users/user-admin', { token })).status, 400);
    const demote = await call('PUT', '/users/user-admin', { token, body: { fullName: 'Administrador VetCare', email: 'admin@vetcare.com', phone: '', role: 'Cliente' } });
    assert.equal(demote.status, 400);
  });
  test('DELETE elimina al usuario', async () => {
    const token = await login('admin');
    assert.equal((await call('DELETE', `/users/${userId}`, { token })).status, 204);
    assert.equal((await call('GET', `/users/${userId}`, { token })).status, 404);
  });
});

test.describe('Citas e historial', () => {
  test('reservar, detectar horario ocupado y cancelar', async () => {
    const token = await login('client');
    const date = futureDate(5);
    const body = { petId: 'pet-luna', date, time: '09:00', reason: 'Vacuna anual', service: 'Vacunación' };
    const created = await call('POST', '/appointments', { token, body });
    assert.equal(created.status, 201);
    assert.equal((await call('POST', '/appointments', { token, body })).status, 409);
    const availability = await call('GET', `/appointments/availability?date=${date}`, { token });
    assert.deepEqual(availability.body.taken, ['09:00']);
    const cancelled = await call('PUT', `/appointments/${created.body.id}`, { token, body: { status: 'Cancelada' } });
    assert.equal(cancelled.body.status, 'Cancelada');
    assert.equal((await call('POST', '/appointments', { token, body })).status, 201, 'el horario cancelado queda libre');
  });
  test('no se puede reservar en el pasado ni para una mascota ajena', async () => {
    const token = await login('client');
    assert.equal((await call('POST', '/appointments', { token, body: { petId: 'pet-luna', date: futureDate(-1), time: '10:00', reason: 'Control', service: 'Consulta general' } })).status, 400);
    assert.equal((await call('POST', '/appointments', { token, body: { petId: 'pet-milo', date: futureDate(3), time: '10:00', reason: 'Control', service: 'Consulta general' } })).status, 400);
  });
  test('rechaza fechas imposibles y horarios fuera de la agenda', async () => {
    const token = await login('client');
    const invalidDate = await call('POST', '/appointments', { token, body: { petId: 'pet-luna', date: '9999-02-31', time: '09:00', service: 'Consulta general' } });
    const invalidTime = await call('POST', '/appointments', { token, body: { petId: 'pet-luna', date: futureDate(5), time: '08:00', service: 'Consulta general' } });
    const invalidAvailability = await call('GET', '/appointments/availability?date=9999-02-31', { token });
    assert.equal(invalidDate.status, 400);
    assert.equal(invalidTime.status, 400);
    assert.equal(invalidAvailability.status, 400);
  });
  test('el veterinario registra una atención y el cliente la consulta', async () => {
    const vet = await login('vet');
    const record = { petId: 'pet-luna', date: futureDate(0), reason: 'Control anual', diagnosis: 'Buen estado', treatment: 'Ninguno', veterinarian: 'Dra. Valeria Cruz' };
    assert.equal((await call('POST', '/records', { token: vet, body: record })).status, 201);
    const mine = await call('GET', '/records?petId=pet-luna', { token: await login('client') });
    assert.ok(mine.body.some(item => item.reason === 'Control anual'));
  });
  test('rechaza fechas imposibles en registros médicos', async () => {
    const token = await login('vet');
    const body = { petId: 'pet-luna', date: '2020-02-31', reason: 'Control', diagnosis: 'Buen estado', treatment: 'Ninguno', veterinarian: 'Dra. Cruz' };
    assert.equal((await call('POST', '/records', { token, body })).status, 400);
  });
  test('el cliente no ve el historial de mascotas ajenas', async () => {
    const { body } = await call('GET', '/records?petId=pet-milo', { token: await login('client') });
    assert.deepEqual(body, []);
  });
});

test.describe('Personalización de la página web', () => {
  test('el público solo recibe lo publicado y el administrador controla los borradores', async () => {
    const adminToken = await login('admin');
    const clientToken = await login('client');
    const initial = await call('GET', '/site-content');
    assert.equal(initial.status, 200);
    assert.equal(initial.body.specialists.length, 0);
    assert.equal(initial.body.gallery.length, 0);
    assert.equal(initial.body.testimonials, undefined);
    assert.equal((await call('GET', '/site-content/manage', { token: clientToken })).status, 403);
    assert.equal((await call('GET', '/site-content/preview', { token: clientToken })).status, 403);

    const draft = { ...initial.body, hero: { ...initial.body.hero, title: 'Contenido en borrador' }, testimonials: ['No guardar'] };
    const saved = await call('PUT', '/site-content/draft', { token: adminToken, body: draft });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.draft.hero.title, 'Contenido en borrador');
    assert.equal(saved.body.draft.testimonials, undefined);
    assert.equal((await call('GET', '/site-content')).body.hero.title, initial.body.hero.title);
    assert.equal((await call('GET', '/site-content/preview', { token: adminToken })).body.hero.title, 'Contenido en borrador');
    assert.equal((await call('PUT', '/site-content/draft', { token: clientToken, body: draft })).status, 403);

    const published = await call('POST', '/site-content/publish', { token: adminToken });
    assert.equal(published.status, 200);
    assert.equal(published.body.published.hero.title, 'Contenido en borrador');
    assert.ok(published.body.publishedAt);
    assert.equal((await call('GET', '/site-content')).body.hero.title, 'Contenido en borrador');
    assert.equal((await call('POST', '/site-content/publish', { token: clientToken })).status, 403);
  });

  test('rechaza URLs de imagen activas y medios que no coinciden con su MIME', async () => {
    const adminToken = await login('admin');
    const content = (await call('GET', '/site-content')).body;
    content.hero.image = 'javascript:alert(1)';
    assert.equal((await call('PUT', '/site-content/draft', { token: adminToken, body: content })).status, 400);

    const invalidUpload = await fetch(`${base}/site-content/media`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'image/png' },
      body: Buffer.from('not an image')
    });
    assert.equal(invalidUpload.status, 400);
  });

  test('solo el administrador sube imágenes y el archivo queda disponible', async () => {
    const adminToken = await login('admin');
    const clientToken = await login('client');
    const image = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'assets', 'images', 'logo-vetcare.png'));
    const forbidden = await fetch(`${base}/site-content/media`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${clientToken}`, 'Content-Type': 'image/png' },
      body: image
    });
    assert.equal(forbidden.status, 403);

    const upload = await fetch(`${base}/site-content/media`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'image/png' },
      body: image
    });
    assert.equal(upload.status, 201);
    const result = await upload.json();
    const downloaded = await fetch(`${new URL(base).origin}${result.url}`);
    assert.equal(downloaded.status, 200);
    assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()), image);
  });
});

test.describe('Perfil y contraseña', () => {
  test('PUT /auth/me actualiza datos, entrega un JWT nuevo y sincroniza las mascotas', async () => {
    const token = await login('client');
    const { status, body } = await call('PUT', '/auth/me', { token, body: { fullName: 'María T. Soto', email: 'maria.soto@email.com', phone: '955 123 456' } });
    assert.equal(status, 200);
    assert.equal(jwt.verify(body.token, SECRET).email, 'maria.soto@email.com');
    const pets = await call('GET', '/pets', { token: body.token });
    assert.ok(pets.body.length >= 1 && pets.body.every(pet => pet.owner.email === 'maria.soto@email.com'));
    const restored = await call('PUT', '/auth/me', {
      token: body.token,
      body: { fullName: 'María Torres', email: 'maria@email.com', phone: '987 654 321' }
    });
    assert.equal(restored.status, 200);
  });
  test('cambiar contraseña exige la actual', async () => {
    const token = await login('vet');
    assert.equal((await call('PUT', '/auth/password', { token, body: { currentPassword: 'mala', newPassword: 'Nueva12345' } })).status, 400);
    assert.equal((await call('PUT', '/auth/password', { token, body: { currentPassword: 'Vet2026!', newPassword: 'Nueva12345' } })).status, 204);
    const updatedSession = await call('POST', '/auth/login', { body: { email: 'vet@vetcare.pe', password: 'Nueva12345' } });
    assert.equal(updatedSession.status, 200);
    assert.equal((await call('PUT', '/auth/password', {
      token: updatedSession.body.token,
      body: { currentPassword: 'Nueva12345', newPassword: 'Vet2026!' }
    })).status, 204);
  });
});

test('el cliente archiva su mascota conservando citas, historial y DNI', async () => {
  const clientToken = await login('client');
  const created = await call('POST', '/pets', {
    token: clientToken,
    body: { name: 'Kira Clínica', species: 'Gato', breed: 'Mestiza', age: 2, sex: 'Hembra' }
  });
  assert.equal(created.status, 201);
  const pet = created.body;
  const appointment = await call('POST', '/appointments', {
    token: clientToken,
    body: { petId: pet.id, date: futureDate(15), time: '09:00', reason: 'Control preventivo', service: 'Consulta general' }
  });
  assert.equal(appointment.status, 201);
  const record = await call('POST', '/records', {
    token: await login('vet'),
    body: { petId: pet.id, date: futureDate(0), reason: 'Control preventivo', diagnosis: 'Paciente estable', treatment: 'Continuar controles', veterinarian: 'Dra. Valeria Cruz' }
  });
  assert.equal(record.status, 201);

  const deleted = await call('DELETE', `/pets/${pet.id}`, { token: clientToken });
  assert.equal(deleted.status, 200);
  assert.ok(deleted.body.deletedAt);
  assert.equal(deleted.body.digitalId.code, pet.digitalId.code);
  assert.equal((await call('GET', '/pets', { token: clientToken })).body.some(item => item.id === pet.id), false);
  const archived = await call('GET', '/pets?includeDeleted=true', { token: clientToken });
  assert.equal(archived.body.find(item => item.id === pet.id).digitalId.code, pet.digitalId.code);
  assert.equal((await call('GET', `/appointments?petId=${pet.id}`, { token: clientToken })).body.some(item => item.id === appointment.body.id), true);
  assert.equal((await call('GET', `/records?petId=${pet.id}`, { token: clientToken })).body.some(item => item.id === record.body.id), true);
  assert.equal((await call('POST', '/appointments', {
    token: clientToken,
    body: { petId: pet.id, date: futureDate(16), time: '09:30', reason: 'Nuevo control', service: 'Consulta general' }
  })).status, 400);
});

test('ruta de API inexistente → 404 JSON', async () => {
  const { status, body } = await call('GET', '/no-existe', { token: await login('admin') });
  assert.equal(status, 404);
  assert.equal(body.code, 'NOT_FOUND');
});
