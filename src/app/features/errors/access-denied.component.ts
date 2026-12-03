import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'vc-access-denied',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
  <main class="error-page">
    <div class="error-card">
      <span class="error-code">403</span>
      <h1>Acceso denegado</h1>
      <p>Tu rol ({{ auth.currentUser?.role }}) no tiene permiso para ver esta sección.</p>
      <a class="btn btn-primary-soft" routerLink="/app">Volver a mi panel</a>
    </div>
  </main>`
})
export class AccessDeniedComponent {
  constructor(readonly auth: AuthService) {}
}
