'use strict';
const defaultContent = require('../src/assets/site-content-default.json');
const { EMAIL, PHONE, HttpError } = require('./http');

const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
const clone = value => JSON.parse(JSON.stringify(value));

function invalid(field) {
  throw new HttpError(400, `Revisa el campo "${field}".`, 'VALIDATION');
}

function readText(value, field, maxLength = 1000, required = false) {
  if (typeof value !== 'string') invalid(field);
  const result = value.trim();
  if (result.length > maxLength || (required && !result)) invalid(field);
  return result;
}

function readImage(value, field) {
  const result = readText(value, field, 2048);
  if (!result) return result;
  if (result.includes('..') || result.includes('\\')) invalid(field);
  if (/^\/?(?:assets\/)[a-zA-Z0-9._/-]+\.(?:png|jpe?g|webp)$/i.test(result)) return result;
  if (/^\/api\/site-content\/media\/[0-9a-f-]+\.(?:png|jpe?g|webp)$/i.test(result)) return result;
  try {
    const url = new URL(result);
    if (url.protocol === 'https:') return result;
  } catch {}
  invalid(field);
}

function readLink(value, field) {
  const result = readText(value, field, 2048);
  if (!result) return result;
  try {
    const url = new URL(result);
    if (url.protocol === 'https:') return result;
  } catch {}
  invalid(field);
}

function readList(value, field, maxItems, maxLength = 500) {
  if (!Array.isArray(value) || value.length > maxItems) invalid(field);
  return value.map((item, index) => readText(item, `${field}[${index}]`, maxLength));
}

function validateSiteContent(value) {
  if (!isObject(value)) invalid('contenido');
  const { logo, hero, about, services, specialists, gallery, contact, socialLinks, footer } = value;
  if (!isObject(logo) || !isObject(hero) || !isObject(about) || !isObject(contact) ||
      !isObject(socialLinks) || !isObject(footer)) invalid('estructura');
  if (!Array.isArray(services) || services.length > 30) invalid('servicios');
  if (!Array.isArray(specialists) || specialists.length > 50) invalid('especialistas');
  if (!Array.isArray(gallery) || gallery.length > 100) invalid('galería');

  const serviceSlugs = new Set();
  const normalizedServices = services.map((service, index) => {
    const field = `servicios[${index}]`;
    if (!isObject(service)) invalid(field);
    const slug = readText(service.slug, `${field}.slug`, 80, true);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || serviceSlugs.has(slug)) invalid(`${field}.slug`);
    serviceSlugs.add(slug);
    if (!Array.isArray(service.includes) || !Array.isArray(service.choices)) invalid(field);
    return {
      slug,
      title: readText(service.title, `${field}.title`, 120, true),
      description: readText(service.description, `${field}.description`, 500),
      image: readImage(service.image, `${field}.image`),
      imageAlt: readText(service.imageAlt, `${field}.imageAlt`, 250),
      purpose: readText(service.purpose, `${field}.purpose`, 1000),
      includes: readList(service.includes, `${field}.includes`, 20, 200),
      duration: readText(service.duration, `${field}.duration`, 100),
      choices: readList(service.choices, `${field}.choices`, 20, 100)
    };
  });

  const normalizedSpecialists = specialists.map((specialist, index) => {
    const field = `especialistas[${index}]`;
    if (!isObject(specialist)) invalid(field);
    return {
      name: readText(specialist.name, `${field}.name`, 120, true),
      role: readText(specialist.role, `${field}.role`, 120, true),
      bio: readText(specialist.bio, `${field}.bio`, 1000),
      image: readImage(specialist.image, `${field}.image`),
      imageAlt: readText(specialist.imageAlt, `${field}.imageAlt`, 250)
    };
  });

  const normalizedGallery = gallery.map((entry, index) => {
    const field = `galería[${index}]`;
    if (!isObject(entry)) invalid(field);
    return {
      image: readImage(entry.image, `${field}.image`),
      imageAlt: readText(entry.imageAlt, `${field}.imageAlt`, 250),
      caption: readText(entry.caption, `${field}.caption`, 250)
    };
  });

  const contactEmail = readText(contact.email, 'contacto.email', 254);
  const contactPhone = readText(contact.phone, 'contacto.phone', 40);
  if ((contactEmail && !EMAIL.test(contactEmail)) || (contactPhone && !PHONE.test(contactPhone))) invalid('contacto');

  return {
    logo: {
      src: readImage(logo.src, 'logo.src'),
      alt: readText(logo.alt, 'logo.alt', 250)
    },
    hero: {
      kicker: readText(hero.kicker, 'portada.kicker', 150),
      title: readText(hero.title, 'portada.title', 200, true),
      description: readText(hero.description, 'portada.description', 1000),
      primaryCta: readText(hero.primaryCta, 'portada.primaryCta', 100),
      secondaryCta: readText(hero.secondaryCta, 'portada.secondaryCta', 100),
      image: readImage(hero.image, 'portada.image'),
      imageAlt: readText(hero.imageAlt, 'portada.imageAlt', 250)
    },
    trustPoints: readList(value.trustPoints, 'beneficios', 8, 120),
    about: {
      kicker: readText(about.kicker, 'nosotros.kicker', 150),
      title: readText(about.title, 'nosotros.title', 200),
      description: readText(about.description, 'nosotros.description', 1500),
      mission: readText(about.mission, 'nosotros.mission', 700),
      vision: readText(about.vision, 'nosotros.vision', 700),
      values: readText(about.values, 'nosotros.values', 700)
    },
    services: normalizedServices,
    specialists: normalizedSpecialists,
    gallery: normalizedGallery,
    contact: {
      title: readText(contact.title, 'contacto.title', 150),
      description: readText(contact.description, 'contacto.description', 1000),
      address: readText(contact.address, 'contacto.address', 500),
      phone: contactPhone,
      email: contactEmail,
      openingHours: readText(contact.openingHours, 'contacto.openingHours', 500)
    },
    socialLinks: {
      facebook: readLink(socialLinks.facebook, 'redes.facebook'),
      instagram: readLink(socialLinks.instagram, 'redes.instagram'),
      whatsapp: readLink(socialLinks.whatsapp, 'redes.whatsapp'),
      tiktok: readLink(socialLinks.tiktok, 'redes.tiktok')
    },
    footer: {
      description: readText(footer.description, 'pie.description', 1000),
      copyright: readText(footer.copyright, 'pie.copyright', 250)
    }
  };
}

function createInitialSiteContentState() {
  const published = validateSiteContent(clone(defaultContent));
  return {
    draft: clone(published),
    published,
    draftUpdatedAt: null,
    publishedAt: null
  };
}

function validateSiteContentState(value) {
  if (!isObject(value)) invalid('estado del contenido');
  const dateValue = (date, field) => {
    if (date === null) return null;
    const result = readText(date, field, 40, true);
    if (Number.isNaN(Date.parse(result))) invalid(field);
    return result;
  };
  return {
    draft: validateSiteContent(value.draft),
    published: validateSiteContent(value.published),
    draftUpdatedAt: dateValue(value.draftUpdatedAt, 'fecha del borrador'),
    publishedAt: dateValue(value.publishedAt, 'fecha de publicación')
  };
}

function isMediaFilename(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:png|jpe?g|webp)$/i.test(value);
}

module.exports = { createInitialSiteContentState, validateSiteContent, validateSiteContentState, isMediaFilename };
