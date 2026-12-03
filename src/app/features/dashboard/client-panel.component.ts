import { Component, OnInit } from '@angular/core';
import { ApiError } from '../../services/api-error';
import { AppointmentsService } from '../../services/appointments.service';
import { AuthService } from '../../services/auth.service';
import { PetsService } from '../../services/pets.service';
import { AgendaCardComponent } from '../../shared/agenda-card.component';
import { SharedModule } from '../../shared/shared.module';
import { DashboardBase } from './dashboard-base';

@Component({
  selector: 'vc-client-panel',
  standalone: true,
  imports: [SharedModule, AgendaCardComponent],
  template: `
  <section class="welcome-row">
    <div>
      <div class="eyebrow">PÁGINA PRINCIPAL</div>
      <h1>Hola, {{ auth.currentUser?.fullName }} <span class="wave">✦</span></h1>
      <p class="muted">Desde aquí puedes gestionar a tus mascotas y sus citas.</p>
    </div>
    <a class="btn btn-primary-soft" routerLink="/app/citas">＋ Reservar cita</a>
  </section>
  <div class="alert alert-warning py-2" *ngIf="errorMessage" role="alert">{{ errorMessage }}</div>
  <div class="client-welcome-card" *ngIf="!loading && pets.length === 0">
    <span class="client-welcome-icon">🐾</span>
    <div>
      <strong>Empieza registrando a tu mascota</strong>
      <p>Luego podrás reservar una cita y consultar su historial médico.</p>
    </div>
    <a class="btn btn-primary-soft" routerLink="/app/mascotas">Registrar mascota</a>
  </div>
  <section class="stats-grid">
    <article class="stat-card">
      <div class="stat-icon mint">♧</div>
      <div><span class="stat-label">Mis mascotas</span><strong>{{ pets.length }}</strong><small>Mascotas de tu cuenta</small></div>
    </article>
    <article class="stat-card">
      <div class="stat-icon peach">▦</div>
      <div><span class="stat-label">Mis citas de hoy</span><strong>{{ todayAppointments.length }}</strong><small>{{ pendingToday }} por confirmar</small></div>
    </article>
    <article class="stat-card">
      <div class="stat-icon lilac">◷</div>
      <div><span class="stat-label">Próximas citas</span><strong>{{ upcomingAppointments.length }}</strong><small>En los próximos 7 días</small></div>
    </article>
  </section>
  <div class="dashboard-grid">
    <vc-agenda-card heading="Mis próximas citas" [appointments]="upcomingAppointments" [pets]="pets"></vc-agenda-card>
    <section class="content-card quick-card">
      <div class="card-heading"><div><h2>Mis mascotas</h2><p>Abre la ficha y el DNI digital de cada una</p></div></div>
      <a class="quick-link" *ngFor="let pet of pets | slice:0:4" [routerLink]="['/app/mascotas', pet.id]">
        <vc-pet-photo class="client-pet-photo" [pet]="pet" [thumbnail]="true"></vc-pet-photo>
        <span><strong>{{ pet.name }}</strong><small>{{ pet.digitalId.code }}</small></span><b>→</b>
      </a>
      <a class="quick-link" routerLink="/app/mascotas">
        <span class="quick-icon peach">＋</span>
        <span><strong>Agregar mascota</strong><small>Vincúlala a tu cuenta</small></span><b>→</b>
      </a>
      <div class="tip-box"><span>✦</span><div><strong>Consejo del día</strong><p>Mantén al día las vacunas y controles de tu mascota.</p></div></div>
    </section>
  </div>`
})
export class ClientPanelComponent extends DashboardBase implements OnInit {
  constructor(petsApi: PetsService, appointmentsApi: AppointmentsService, auth: AuthService) {
    super(petsApi, appointmentsApi, auth);
  }

  ngOnInit(): void {
    this.load();
  }
}
