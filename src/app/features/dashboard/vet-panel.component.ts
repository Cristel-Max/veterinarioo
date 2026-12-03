import { Component, OnInit } from '@angular/core';
import { ApiError } from '../../services/api-error';
import { AppointmentsService } from '../../services/appointments.service';
import { AuthService } from '../../services/auth.service';
import { PetsService } from '../../services/pets.service';
import { AgendaCardComponent } from '../../shared/agenda-card.component';
import { SharedModule } from '../../shared/shared.module';
import { DashboardBase } from './dashboard-base';

@Component({
  selector: 'vc-vet-panel',
  standalone: true,
  imports: [SharedModule, AgendaCardComponent],
  template: `
  <section class="welcome-row">
    <div>
      <div class="eyebrow">PÁGINA PRINCIPAL · VETERINARIA</div>
      <h1>Hola, {{ auth.currentUser?.fullName }} <span class="wave">✦</span></h1>
      <p class="muted">Tu agenda de atención y los pacientes que requieren seguimiento.</p>
    </div>
    <a class="btn btn-primary-soft" routerLink="/app/historial">＋ Registrar atención</a>
  </section>
  <div class="alert alert-warning py-2" *ngIf="errorMessage" role="alert">{{ errorMessage }}</div>
  <section class="stats-grid">
    <article class="stat-card">
      <div class="stat-icon peach">▦</div>
      <div><span class="stat-label">Citas de hoy</span><strong>{{ todayAppointments.length }}</strong><small>{{ pendingToday }} por confirmar</small></div>
    </article>
    <article class="stat-card">
      <div class="stat-icon mint">◔</div>
      <div><span class="stat-label">Por confirmar</span><strong>{{ pendingAppointments.length }}</strong><small>En toda la agenda</small></div>
    </article>
    <article class="stat-card">
      <div class="stat-icon lilac">◷</div>
      <div><span class="stat-label">Próximas citas</span><strong>{{ upcomingAppointments.length }}</strong><small>En los próximos 7 días</small></div>
    </article>
  </section>
  <div class="dashboard-grid">
    <vc-agenda-card heading="Agenda próxima" [appointments]="upcomingAppointments" [pets]="pets" [canConfirm]="true" (confirm)="confirm($event)"></vc-agenda-card>
    <section class="content-card quick-card">
      <div class="card-heading"><div><h2>Accesos rápidos</h2><p>Tareas frecuentes de consulta</p></div></div>
      <a class="quick-link" routerLink="/app/historial">
        <span class="quick-icon peach">▤</span>
        <span><strong>Registrar atención</strong><small>Guarda diagnóstico y tratamiento</small></span><b>→</b>
      </a>
      <a class="quick-link" routerLink="/app/mascotas">
        <span class="quick-icon mint">♧</span>
        <span><strong>Ver pacientes</strong><small>{{ pets.length }} mascotas en la clínica</small></span><b>→</b>
      </a>
      <a class="quick-link" routerLink="/app/citas">
        <span class="quick-icon lilac">▦</span>
        <span><strong>Agenda de citas</strong><small>Confirma o reprograma atenciones</small></span><b>→</b>
      </a>
      <div class="tip-box"><span>✦</span><div><strong>Consejo del día</strong><p>Registra la atención el mismo día para mantener el historial al día.</p></div></div>
    </section>
  </div>`
})
export class VetPanelComponent extends DashboardBase implements OnInit {
  constructor(petsApi: PetsService, appointmentsApi: AppointmentsService, auth: AuthService) {
    super(petsApi, appointmentsApi, auth);
  }

  ngOnInit(): void {
    this.load();
  }
}
