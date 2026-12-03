import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { SiteContent, SiteService } from '../../models/site-content.models';
import { ApiError } from '../../services/api-error';
import { AuthService } from '../../services/auth.service';
import { SiteContentService } from '../../services/site-content.service';

@Component({
  selector: 'vc-service-detail',
  template: `
    <header class="public-nav">
      <a class="public-brand" routerLink="/">
        <img [src]="content?.logo?.src || 'assets/images/logo-vetcare.png'" [alt]="content?.logo?.alt || 'VetCare'">
      </a>
      <nav aria-label="Navegación principal">
        <a routerLink="/">Inicio</a>
        <a class="active" routerLink="/" fragment="servicios">Servicios</a>
        <a routerLink="/" fragment="nosotros">Nosotros</a>
        <a routerLink="/" fragment="contacto">Contacto</a>
      </nav>
      <div class="public-actions" *ngIf="!auth.isAuthenticated(); else signedIn">
        <a routerLink="/acceso">Iniciar sesión</a><a class="register-link" [routerLink]="['/acceso']" [queryParams]="{mode:'register'}">Registrarse</a>
      </div>
      <ng-template #signedIn>
        <a class="register-link" routerLink="/app">Ir a mi panel</a>
      </ng-template>
    </header>
    <main class="service-detail-page" *ngIf="service as item">
      <div class="service-breadcrumb">
        <a routerLink="/">Inicio</a>
        <span>></span>
        <a routerLink="/" fragment="servicios">Servicios</a>
        <span>></span>
        <strong>{{ item.title }}</strong>
      </div>
      <div class="service-heading">
        <span>SERVICIOS VETCARE</span>
        <h1>{{ item.title }}</h1>
        <p>{{ item.description }}</p>
      </div>
      <section class="detail-hero">
        <div class="detail-info">
          <div class="detail-icon">
            {{ item.title === 'Vacunación' ? '⚕' : item.title === 'Baño y cuidado' ? '♧' : item.title === 'Desparasitación' ? '⟲' : '✚' }}
          </div>
          <h2>¿Para qué sirve?</h2>
          <p>{{ item.purpose }}</p>
          <h3>¿Qué incluye?</h3>
          <ul>
            <li *ngFor="let point of item.includes">{{ point }}</li>
          </ul>
        </div>
        <img [src]="item.image" [alt]="item.imageAlt">
      </section>
      <section class="detail-options">
        <article>
          <span>Duración estimada</span>
          <strong>{{ item.duration }}</strong>
        </article>
        <article class="choice-card">
          <span>Elige una opción</span>
          <div class="choice-buttons">
            <button *ngFor="let choice of item.choices" [class.selected]="selectedChoice === choice" (click)="selectedChoice = choice">{{ choice }}</button>
          </div>
        </article>
        <article>
          <span>Precio</span>
          <strong>Consultar tarifa</strong>
          <small>La clínica confirma el costo antes de la atención.</small>
        </article>
        <button class="detail-cta" (click)="book()">{{ auth.isAuthenticated() ? 'Elegir fecha y hora' : 'Solicitar cita' }} 
          <span>→</span>
        </button>
      </section>
      <div class="detail-note">Puedes consultar la tarifa con la clínica antes de confirmar la cita
        <a routerLink="/" fragment="servicios">Volver a servicios</a>
      </div>
    </main>
    <main class="service-detail-page" *ngIf="!service && loading">Cargando información del servicio…</main>
    <main class="service-detail-page" *ngIf="!service && errorMessage" role="alert">{{ errorMessage }}</main>
    <footer class="public-footer">
      <span>{{ content?.footer?.description || 'VetCare · Cuidado veterinario cercano' }}</span>
      <a routerLink="/">Volver al inicio</a>
    </footer>
  `
})
export class ServiceDetailComponent implements OnInit {
  content?: SiteContent;
  service?: SiteService;
  selectedChoice = '';
  loading = true;
  errorMessage = '';
  constructor(
    private readonly route: ActivatedRoute, 
    private readonly router: Router, 
    readonly auth: AuthService,
    private readonly contentApi: SiteContentService
  ) {}
  ngOnInit(): void {
    this.contentApi.getPublished().subscribe({
      next: content => {
        this.content = content;
        this.route.paramMap.subscribe(params => {
          this.service = content.services.find(item => item.slug === params.get('slug'));
          if (!this.service) void this.router.navigateByUrl('/');
          this.selectedChoice = this.service?.choices[0] ?? '';
          this.loading = false;
        });
      },
      error: (error: ApiError) => {
        this.errorMessage = error.message;
        this.loading = false;
      }
    });
  }
  book(): void {
    if (!this.service) return;
    const queryParams = { 
      returnUrl: '/app/citas', 
      service: this.service.title, 
      option: this.selectedChoice 
    };
    if (this.auth.isAuthenticated()) void this.router.navigate(['/app/citas'], { 
      queryParams: { 
        service: queryParams.service, 
        option: queryParams.option 
      } 
    });
    else void this.router.navigate(['/acceso'], { queryParams });
  }
}
