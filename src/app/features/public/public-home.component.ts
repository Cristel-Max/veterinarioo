import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { SiteContent } from '../../models/site-content.models';
import { ApiError } from '../../services/api-error';
import { AuthService } from '../../services/auth.service';
import { SiteContentService } from '../../services/site-content.service';

@Component({
  selector: 'vc-public-home',
  template: `
    <ng-container *ngIf="content as site; else contentState">
      <header class="public-nav">
        <a class="public-brand" routerLink="/" aria-label="VetCare inicio">
          <img [src]="site.logo.src" [alt]="site.logo.alt">
        </a>
        <nav aria-label="Navegación principal">
          <a routerLink="/" fragment="inicio">Inicio</a>
          <a routerLink="/" fragment="servicios">Servicios</a>
          <a routerLink="/" fragment="nosotros">Nosotros</a>
          <a routerLink="/" fragment="contacto">Contacto</a>
        </nav>
        <div class="public-actions">
          <a routerLink="/acceso">Iniciar sesión</a>
          <a class="register-link" [routerLink]="['/acceso']" [queryParams]="{mode:'register'}">Registrarse</a>
        </div>
      </header>

      <main>
        <section class="public-hero" id="inicio">
          <div class="hero-copy">
            <span class="hero-kicker">{{ site.hero.kicker }}</span>
            <h1>{{ site.hero.title }}</h1>
            <p>{{ site.hero.description }}</p>
            <div class="hero-actions">
              <button class="hero-primary" type="button" (click)="reserve()"><span>▦</span>{{ site.hero.primaryCta }}</button>
              <a class="hero-secondary" routerLink="/" fragment="servicios">{{ site.hero.secondaryCta }} <span>›</span></a>
            </div>
          </div>
          <img class="hero-photo" [src]="site.hero.image" [alt]="site.hero.imageAlt">
        </section>

        <section class="trust-strip" *ngIf="site.trustPoints.length">
          <div *ngFor="let point of site.trustPoints; let i = index">
            <span class="trust-icon">{{ trustIcon(i) }}</span>
            <strong>{{ point }}</strong>
          </div>
        </section>

        <section class="public-services" id="servicios" *ngIf="site.services.length">
          <div class="section-title"><span>VETCARE · SERVICIOS</span><h2>Nuestros servicios</h2></div>
          <div class="service-cards">
            <a class="service-card" *ngFor="let item of site.services" [routerLink]="['/servicios', item.slug]">
              <img class="service-image" [src]="item.image" [alt]="item.imageAlt" loading="lazy">
              <div class="service-content"><h3>{{ item.title }}</h3><p>{{ item.description }}</p></div>
              <span class="card-arrow">&gt;</span>
            </a>
          </div>
        </section>

        <section class="about-section" id="nosotros">
          <div class="about-photo">
            <img [src]="site.hero.image" [alt]="site.hero.imageAlt">
            <span class="about-photo-label">{{ site.about.kicker }}</span>
          </div>
          <div class="about-content">
            <span class="about-kicker">{{ site.about.kicker }}</span>
            <h2>{{ site.about.title }}</h2>
            <p>{{ site.about.description }}</p>
            <div class="about-points">
              <article *ngIf="site.about.mission"><span>♡</span><div><h3>Nuestra misión</h3><p>{{ site.about.mission }}</p></div></article>
              <article *ngIf="site.about.vision"><span>✦</span><div><h3>Nuestra visión</h3><p>{{ site.about.vision }}</p></div></article>
              <article *ngIf="site.about.values"><span>✓</span><div><h3>Nuestros valores</h3><p>{{ site.about.values }}</p></div></article>
            </div>
          </div>
        </section>

        <section class="public-extra-section" *ngIf="site.specialists.length">
          <div class="section-title"><span>VETCARE · EQUIPO</span><h2>Nuestros especialistas</h2></div>
          <div class="public-people-grid">
            <article *ngFor="let person of site.specialists">
              <img [src]="person.image" [alt]="person.imageAlt" loading="lazy">
              <h3>{{ person.name }}</h3><strong>{{ person.role }}</strong><p *ngIf="person.bio">{{ person.bio }}</p>
            </article>
          </div>
        </section>

        <section class="public-extra-section" *ngIf="site.gallery.length">
          <div class="section-title"><span>VETCARE</span><h2>Galería</h2></div>
          <div class="public-gallery-grid">
            <figure *ngFor="let entry of site.gallery">
              <img [src]="entry.image" [alt]="entry.imageAlt" loading="lazy">
              <figcaption *ngIf="entry.caption">{{ entry.caption }}</figcaption>
            </figure>
          </div>
        </section>
      </main>

      <footer id="contacto" class="site-footer">
        <div class="footer-main">
          <div class="footer-about">
            <a class="footer-brand" routerLink="/" aria-label="VetCare, inicio"><img class="footer-brand-img" [src]="site.logo.src" [alt]="site.logo.alt"></a>
            <p>{{ site.footer.description }}</p>
            <a class="footer-cta" routerLink="/acceso">Reservar una cita <span>→</span></a>
          </div>
          <div class="footer-column">
            <h3>Explora</h3>
            <a routerLink="/" fragment="inicio">Inicio</a>
            <a routerLink="/" fragment="servicios">Servicios</a>
            <a routerLink="/" fragment="nosotros">Nosotros</a>
          </div>
          <div class="footer-column">
            <h3>Nuestros servicios</h3>
            <a *ngFor="let item of site.services" [routerLink]="['/servicios', item.slug]">{{ item.title }}</a>
          </div>
          <div class="footer-column footer-contact">
            <h3>{{ site.contact.title }}</h3>
            <p>{{ site.contact.description }}</p>
            <span *ngIf="site.contact.address">{{ site.contact.address }}</span>
            <a *ngIf="site.contact.phone" [href]="'tel:' + site.contact.phone">{{ site.contact.phone }}</a>
            <a *ngIf="site.contact.email" [href]="'mailto:' + site.contact.email">{{ site.contact.email }}</a>
            <span *ngIf="site.contact.openingHours">{{ site.contact.openingHours }}</span>
            <a *ngFor="let network of socialEntries(site)" [href]="network.url" target="_blank" rel="noopener noreferrer">{{ network.label }} <span>↗</span></a>
          </div>
        </div>
        <div class="footer-bottom"><span>{{ site.footer.copyright }}</span><a routerLink="/" fragment="inicio">Volver al inicio ↑</a></div>
      </footer>
    </ng-container>

    <ng-template #contentState>
      <main class="public-content-state" *ngIf="loading">Cargando la página de VetCare…</main>
      <main class="public-content-state public-content-error" *ngIf="!loading && errorMessage" role="alert">
        <h1>No se pudo cargar la página</h1>
        <p>{{ errorMessage }}</p>
        <button type="button" class="btn btn-primary-soft" (click)="loadContent()">Intentar de nuevo</button>
      </main>
    </ng-template>
  `,
  styleUrls: ['./public-home.component.css']
})
export class PublicHomeComponent implements OnInit {
  content: SiteContent | null = null;
  loading = true;
  errorMessage = '';

  constructor(
    readonly auth: AuthService,
    private readonly router: Router,
    private readonly contentApi: SiteContentService
  ) {}

  ngOnInit(): void {
    this.loadContent();
  }

  loadContent(): void {
    this.loading = true;
    this.errorMessage = '';
    this.contentApi.getPublished().subscribe({
      next: content => {
        this.content = content;
        this.loading = false;
      },
      error: (error: ApiError) => {
        this.errorMessage = error.message;
        this.loading = false;
      }
    });
  }

  reserve(): void {
    if (this.auth.isAuthenticated()) void this.router.navigate(['/app/citas']);
    else void this.router.navigate(['/acceso'], { queryParams: { returnUrl: '/app/citas' } });
  }

  trustIcon(index: number): string {
    return ['♧', '✹', '▦'][index % 3];
  }

  socialEntries(site: SiteContent): { label: string; url: string }[] {
    return [
      { label: 'Facebook', url: site.socialLinks.facebook },
      { label: 'Instagram', url: site.socialLinks.instagram },
      { label: 'WhatsApp', url: site.socialLinks.whatsapp },
      { label: 'TikTok', url: site.socialLinks.tiktok }
    ].filter(entry => !!entry.url);
  }
}
