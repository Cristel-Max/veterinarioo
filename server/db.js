'use strict';
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { createInitialSiteContentState, validateSiteContentState } = require('./site-content');

const localDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** Persistencia sencilla en un archivo JSON (suficiente para el curso; en producción sería una base de datos). */
class Database {
  constructor(file) {
    this.file = file;
    this.data = this.load();
  }

  load() {
    let contents;
    try {
      contents = fs.readFileSync(this.file, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw new Error(`No se pudo leer la base de datos "${this.file}": ${error.message}`);
      }

      const initial = this.seed();
      this.data = initial;
      this.save();
      return initial;
    }

    let data;
    try {
      data = JSON.parse(contents);
    } catch (error) {
      throw new Error(`La base de datos "${this.file}" contiene JSON inválido y no se modificará: ${error.message}`);
    }

    if (!data || typeof data !== 'object' || Array.isArray(data) ||
      !Array.isArray(data.users) || !Array.isArray(data.pets) ||
      !Array.isArray(data.appointments) || !Array.isArray(data.records)) {
      throw new Error(`La base de datos "${this.file}" no tiene una estructura válida y no se modificará.`);
    }

    if (data.siteContent === undefined) {
      data.siteContent = createInitialSiteContentState();
      this.data = data;
      this.save();
    } else {
      data.siteContent = validateSiteContentState(data.siteContent);
    }

    return data;
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const temporaryFile = `${this.file}.${process.pid}.tmp`;
    fs.writeFileSync(temporaryFile, JSON.stringify(this.data, null, 2));
    try {
      fs.renameSync(temporaryFile, this.file);
    } catch (error) {
      try {
        fs.unlinkSync(temporaryFile);
      } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') throw cleanupError;
      }
      throw error;
    }
  }

  seed() {
    const hash = password => bcrypt.hashSync(password, 10);
    const now = new Date().toISOString();
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    const afterTomorrow = new Date(); afterTomorrow.setDate(afterTomorrow.getDate() + 2);
    return {
      users: [
        { id: 'user-admin', fullName: 'Administrador VetCare', email: 'admin@vetcare.com', phone: '900 000 001', role: 'Administrador', passwordHash: hash('VetCare2026!'), createdAt: now },
        { id: 'user-vet', fullName: 'Dra. Valeria Cruz', email: 'vet@vetcare.pe', phone: '900 000 002', role: 'Veterinario', passwordHash: hash('Vet2026!'), createdAt: now },
        { id: 'user-maria', fullName: 'María Torres', email: 'maria@email.com', phone: '987 654 321', role: 'Cliente', passwordHash: hash('Cliente2026!'), createdAt: now }
      ],
      pets: [
        { id: 'pet-luna', name: 'Luna', species: 'Perro', breed: 'Mestiza', age: 3, sex: 'Hembra', owner: { id: 'user-maria', fullName: 'María Torres', phone: '987 654 321', email: 'maria@email.com' }, digitalId: { code: 'VC-2026-000001', issuedAt: '2026-10-20T10:00:00.000Z' }, createdAt: '2026-10-20T10:00:00.000Z' },
        { id: 'pet-milo', name: 'Milo', species: 'Gato', breed: 'Atigrado', age: 2, sex: 'Macho', owner: { id: 'owner-2', fullName: 'Jorge Rojas', phone: '956 321 789', email: 'jorge@email.com' }, digitalId: { code: 'VC-2026-000002', issuedAt: '2026-10-22T10:00:00.000Z' }, createdAt: '2026-10-22T10:00:00.000Z' },
        { id: 'pet-rocky', name: 'Rocky', species: 'Perro', breed: 'Labrador', age: 5, sex: 'Macho', owner: { id: 'owner-3', fullName: 'Paola Díaz', phone: '999 111 222', email: 'paola@email.com' }, digitalId: { code: 'VC-2026-000003', issuedAt: '2026-10-25T10:00:00.000Z' }, createdAt: '2026-10-25T10:00:00.000Z' }
      ],
      appointments: [
        { id: 'appt-1', petId: 'pet-luna', date: localDate(tomorrow), time: '10:00', reason: 'Control general', service: 'Consulta general', status: 'Confirmada', createdAt: now },
        { id: 'appt-2', petId: 'pet-milo', date: localDate(afterTomorrow), time: '11:30', reason: 'Vacunación', service: 'Vacunación', status: 'Pendiente', createdAt: now }
      ],
      records: [
        { id: 'record-1', petId: 'pet-luna', date: '2026-10-20', reason: 'Control general', diagnosis: 'Buen estado de salud. Peso adecuado.', treatment: 'Desparasitación preventiva.', veterinarian: 'Dra. Valeria Cruz' },
        { id: 'record-2', petId: 'pet-milo', date: '2026-10-22', reason: 'Irritación ocular', diagnosis: 'Conjuntivitis leve.', treatment: 'Gotas oftálmicas por 5 días.', veterinarian: 'Dr. Luis Paredes' },
        { id: 'record-3', petId: 'pet-luna', date: '2026-09-12', reason: 'Vacunación', diagnosis: 'Paciente estable.', treatment: 'Vacuna anual aplicada.', veterinarian: 'Dra. Valeria Cruz' }
      ],
      siteContent: createInitialSiteContentState()
    };
  }
}

module.exports = { Database, localDate };
