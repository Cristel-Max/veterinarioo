export interface SiteImage {
  src: string;
  alt: string;
}

export interface SiteHero {
  kicker: string;
  title: string;
  description: string;
  primaryCta: string;
  secondaryCta: string;
  image: string;
  imageAlt: string;
}

export interface SiteAbout {
  kicker: string;
  title: string;
  description: string;
  mission: string;
  vision: string;
  values: string;
}

export interface SiteService {
  slug: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  purpose: string;
  includes: string[];
  duration: string;
  choices: string[];
}

export interface SiteSpecialist {
  name: string;
  role: string;
  bio: string;
  image: string;
  imageAlt: string;
}

export interface SiteGalleryItem {
  image: string;
  imageAlt: string;
  caption: string;
}

export interface SiteContact {
  title: string;
  description: string;
  address: string;
  phone: string;
  email: string;
  openingHours: string;
}

export interface SiteSocialLinks {
  facebook: string;
  instagram: string;
  whatsapp: string;
  tiktok: string;
}

export interface SiteFooter {
  description: string;
  copyright: string;
}

export interface SiteContent {
  logo: SiteImage;
  hero: SiteHero;
  trustPoints: string[];
  about: SiteAbout;
  services: SiteService[];
  specialists: SiteSpecialist[];
  gallery: SiteGalleryItem[];
  contact: SiteContact;
  socialLinks: SiteSocialLinks;
  footer: SiteFooter;
}

export interface SiteContentState {
  draft: SiteContent;
  published: SiteContent;
  draftUpdatedAt: string | null;
  publishedAt: string | null;
}
