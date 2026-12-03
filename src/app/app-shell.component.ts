import { Component, HostListener } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from './services/auth.service';

@Component({ selector: 'vc-app-shell', template: `
  <div class="app-shell">
    <aside class="sidebar">
      <a class="brand" routerLink="/app" aria-label="VetCare, página principal">
        <img class="brand-logo" src="assets/images/logo-vetcare.png" alt="">
      </a>
      <div class="side-label">MENÚ PRINCIPAL</div>
        <nav class="side-nav" aria-label="Navegación principal">
          <a routerLink="/app" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
            <span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7M5 9v11h14V9M9 20v-6h6v6"/></svg></span>
            Página principal
          </a>
          <a routerLink="/app/mascotas" routerLinkActive="active">
            <span class="nav-icon" aria-hidden="true"><svg class="filled-icon" viewBox="0 0 24 24"><ellipse cx="12" cy="15.5" rx="5.5" ry="4"/><ellipse cx="5.5" cy="9" rx="2.1" ry="3"/><ellipse cx="10" cy="5.7" rx="2.1" ry="3"/><ellipse cx="15" cy="5.7" rx="2.1" ry="3"/><ellipse cx="19" cy="9" rx="2.1" ry="3"/></svg></span>{{ auth.isStaff ? 'Mascotas' : 'Mis mascotas' }}
          </a>
          <a routerLink="/app/citas" routerLinkActive="active">
            <span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M8 3v4m8-4v4M3.5 10h17m-12 4h.1m4.9 0h.1m-5.1 3h.1m4.9 0h.1"/></svg></span>{{ auth.isStaff ? 'Agenda de citas' : 'Mis citas' }}
          </a>
          <a routerLink="/app/historial" routerLinkActive="active">
            <span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 3.5h8l4 4V21H6zM14 3.5v5h5m-9 4h5m-5 4h5"/></svg></span>Historial médico
          </a>
          <a *appHasRole="['Administrador']" routerLink="/app/usuarios" routerLinkActive="active">
            <span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0m3-11a3 3 0 1 1 0 6m1 2a4 4 0 0 1 2 3"/></svg></span>Usuarios
          </a>
          <a routerLink="/app/perfil" routerLinkActive="active">
            <span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.8-.6a8 8 0 0 1-1.5.9l-.3 1.9h-2.8l-.3-1.9a8 8 0 0 1-1.5-.9l-1.8.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8L6.1 12l1.4-2.4 1.8.6a8 8 0 0 1 1.5-.9l.3-1.9h2.8l.3 1.9a8 8 0 0 1 1.5.9l1.8-.6 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 1.9Z"/></svg></span>Configurar mi perfil
          </a>
          <a *appHasRole="['Administrador']" routerLink="/app/personalizar-web" routerLinkActive="active">
            <span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m14 4 6 6M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Zm2-1 1 1"/></svg></span>Personalizar página web
          </a>
        </nav>
        <a class="sidebar-bottom" routerLink="/app/perfil" routerLinkActive="active" aria-label="Configurar mi perfil">
          <span class="clinic-avatar">{{ initials }}</span>
          <span class="sidebar-user-copy">
            <strong>{{ auth.currentUser?.fullName }}</strong>
            <small>{{ auth.currentUser?.role }}</small>
          </span>
          <span class="sidebar-profile-arrow" aria-hidden="true">›</span>
        </a>
    </aside>
    <main class="main-area">
      <header class="topbar">
        <a class="mobile-brand" routerLink="/app">
          <span class="brand-mark">+</span> VetCare
        </a>
        <nav class="history-controls" aria-label="Navegación del historial">
          <button type="button" aria-label="Ir a la página anterior" title="Página anterior" (click)="goBack()">←</button>
          <button type="button" aria-label="Ir a la página siguiente" title="Página siguiente" (click)="goForward()">→</button>
        </nav>
        <div class="topbar-spacer"></div>
        <span class="topbar-calendar" aria-hidden="true">▦</span>
        <div class="today-label">{{ todayLabel }}</div>
        <span class="notification-indicator" role="img" aria-label="Notificaciones">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></svg>
        </span>
        <div class="profile-menu-wrap">
          <button class="profile-chip" type="button" (click)="toggleMenu()" [attr.aria-expanded]="profileMenuOpen" aria-label="Abrir menú de cuenta">
            <span class="profile-avatar">{{ initials }}</span>
            <span class="profile-name">{{ auth.currentUser?.fullName }}</span>
            <span class="profile-chevron">⌄</span>
          </button>
          <div class="profile-dropdown" *ngIf="profileMenuOpen">
          <a
         class="profile-settings-link"
         routerLink="/app/perfil"
         (click)="profileMenuOpen = false">
         ⚙ Configurar mi perfil
         </a>
            <div class="profile-dropdown-user">
              <strong>{{ auth.currentUser?.fullName }}</strong>
              <small>{{ auth.currentUser?.role }}</small>
            </div>
            <button type="button" class="logout-button" (click)="logout()">
              <span>↪</span> Cerrar sesión
            </button>
          </div>
        </div>
      </header>
      <div class="page-container">
        <router-outlet></router-outlet>
      </div>
      <footer class="app-footer">VetCare · Gestión de atención veterinaria</footer>
    </main>
    <nav class="mobile-nav" aria-label="Navegación móvil">
      <a routerLink="/app" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }"><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7M5 9v11h14V9M9 20v-6h6v6"/></svg></span>Inicio</a>
      <a routerLink="/app/mascotas" routerLinkActive="active"><span aria-hidden="true"><svg class="filled-icon" viewBox="0 0 24 24"><ellipse cx="12" cy="15.5" rx="5.5" ry="4"/><ellipse cx="5.5" cy="9" rx="2.1" ry="3"/><ellipse cx="10" cy="5.7" rx="2.1" ry="3"/><ellipse cx="15" cy="5.7" rx="2.1" ry="3"/><ellipse cx="19" cy="9" rx="2.1" ry="3"/></svg></span>Mascotas</a>
      <a routerLink="/app/citas" routerLinkActive="active"><span aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M8 3v4m8-4v4M3.5 10h17m-12 4h.1m4.9 0h.1"/></svg></span>Citas</a>
      <a routerLink="/app/historial" routerLinkActive="active"><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 3.5h8l4 4V21H6zM14 3.5v5h5m-9 4h5m-5 4h5"/></svg></span>Historial</a>
      <a routerLink="/app/perfil" routerLinkActive="active"><span aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.8-.6a8 8 0 0 1-1.5.9l-.3 1.9h-2.8l-.3-1.9a8 8 0 0 1-1.5-.9l-1.8.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8L6.1 12l1.4-2.4 1.8.6a8 8 0 0 1 1.5-.9l.3-1.9h2.8l.3 1.9a8 8 0 0 1 1.5.9l1.8-.6 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 1.9Z"/></svg></span>Perfil</a>
      <a *appHasRole="['Administrador']" routerLink="/app/usuarios" routerLinkActive="active"><span aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0m3-11a3 3 0 1 1 0 6m1 2a4 4 0 0 1 2 3"/></svg></span>Usuarios</a>
      <a *appHasRole="['Administrador']" routerLink="/app/personalizar-web" routerLinkActive="active"><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m14 4 6 6M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Zm2-1 1 1"/></svg></span>Personalizar</a>
    </nav>
  </div>
` })
export class AppShellComponent {
  readonly todayLabel = new Intl.DateTimeFormat('es-PE', { 
    weekday: 'long', 
    day: 'numeric', 
    month: 'long', 
    year: 'numeric' 
  }).format(new Date());
  profileMenuOpen = false;
  constructor(readonly auth: AuthService, private readonly router: Router, private readonly location: Location) {}
  goBack(): void { this.location.back(); }
  goForward(): void { this.location.forward(); }
  get initials(): string {
    return (this.auth.currentUser?.fullName ?? 'VC').split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('');
  }
  toggleMenu(): void { this.profileMenuOpen = !this.profileMenuOpen; }
  @HostListener('document:click', ['$event'])
  closeOnOutsideClick(event: Event): void {
    if (this.profileMenuOpen && !(event.target as HTMLElement | null)?.closest('.profile-menu-wrap')) this.profileMenuOpen = false;
  }
  @HostListener('document:keydown.escape')
  closeOnEscape(): void { this.profileMenuOpen = false; }
  logout(): void {
    this.auth.logout();
    this.profileMenuOpen = false;
    void this.router.navigate(['/']);
  }
}
