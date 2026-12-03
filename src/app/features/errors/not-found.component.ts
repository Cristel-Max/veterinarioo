import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'vc-not-found',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
  <main class="error-page">
    <div class="error-card">
      <span class="error-code">404</span>
      <h1>Esta página no existe</h1>
      <p>La dirección que buscas no está disponible o fue movida.</p>
      <a class="btn btn-primary-soft" [routerLink]="auth.isAuthenticated() ? '/app' : '/'">{{ auth.isAuthenticated() ? 'Volver a mi panel' : 'Ir al inicio' }}</a>
    </div>
  </main>`
})
export class NotFoundComponent {
  constructor(readonly auth: AuthService) {}
}
