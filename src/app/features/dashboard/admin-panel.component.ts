import { Component, OnInit } from '@angular/core';
import { forkJoin } from 'rxjs';
import { Appointment, AppointmentStatus, MedicalRecord, Pet } from '../../models/clinic.models';
import { ManagedUser } from '../../models/auth.models';
import { ApiError } from '../../services/api-error';
import { AppointmentsService } from '../../services/appointments.service';
import { AuthService } from '../../services/auth.service';
import { PetsService } from '../../services/pets.service';
import { RecordsService } from '../../services/records.service';
import { UsersService } from '../../services/users.service';
import { AgendaCardComponent } from '../../shared/agenda-card.component';
import { SharedModule } from '../../shared/shared.module';
import { DashboardBase } from './dashboard-base';

interface ChartStat {
  label: string;
  count: number;
  percentage: number;
  tone: string;
}

interface ActivityItem {
  id: string;
  title: string;
  detail: string;
  date: Date;
  tone: string;
  petId?: string;
}

@Component({
  selector: 'vc-admin-panel',
  standalone: true,
  imports: [SharedModule, AgendaCardComponent],
  styleUrls: ['./admin-panel.component.css'],
  template: `
  <section class="welcome-row">
    <div>
      <div class="eyebrow">PÁGINA PRINCIPAL · ADMINISTRACIÓN</div>
      <h1>Bienvenido, {{ auth.currentUser?.fullName }} <span class="wave">✦</span></h1>
      <p class="muted">Resumen de la clínica y control de usuarios, pacientes y citas.</p>
    </div>
    <a class="btn btn-primary-soft" routerLink="/app/citas">＋ Agendar cita</a>
  </section>
  <div class="alert alert-warning py-2" *ngIf="errorMessage" role="alert">{{ errorMessage }}</div>
  <section class="stats-grid admin-stats-grid" aria-label="Estadísticas generales">
    <article class="stat-card">
      <div class="stat-icon mint">♧</div>
      <div><span class="stat-label">Mascotas registradas</span><strong>{{ loading ? '—' : pets.length }}</strong><small>Pacientes en la clínica</small></div>
    </article>
    <article class="stat-card">
      <div class="stat-icon lilac">☺</div>
      <div><span class="stat-label">Usuarios del sistema</span><strong>{{ loading ? '—' : users.length }}</strong><small>Todos los roles</small></div>
    </article>
    <article class="stat-card">
      <div class="stat-icon peach">▦</div>
      <div><span class="stat-label">Citas de hoy</span><strong>{{ loading ? '—' : todayAppointments.length }}</strong><small>Sin contar las canceladas</small></div>
    </article>
    <article class="stat-card">
      <div class="stat-icon peach">◷</div>
      <div><span class="stat-label">Citas pendientes</span><strong>{{ loading ? '—' : pendingAppointments.length }}</strong><small>Por confirmar</small></div>
    </article>
    <article class="stat-card">
      <div class="stat-icon mint">↗</div>
      <div><span class="stat-label">Próximas citas</span><strong>{{ loading ? '—' : upcomingAppointments.length }}</strong><small>En los próximos 7 días</small></div>
    </article>
  </section>
  <section class="admin-insights-grid" aria-label="Gráficos y actividad de la clínica">
    <article class="content-card admin-chart-card">
      <div class="card-heading">
        <div><h2>Citas por estado</h2><p>Distribución de las citas registradas</p></div>
        <a routerLink="/app/citas" class="text-link">Ver agenda <span>→</span></a>
      </div>
      <div class="admin-chart" role="img" aria-label="Gráfico de citas agrupadas por estado">
        <div class="admin-chart-row" *ngFor="let item of appointmentStats">
          <div class="admin-chart-label"><span>{{ item.label }}</span><strong>{{ item.count }}</strong></div>
          <div class="admin-chart-track"><span [class]="'admin-chart-bar ' + item.tone" [style.width.%]="item.percentage"></span></div>
        </div>
      </div>
      <p class="admin-chart-footnote">{{ appointments.length }} citas en total</p>
    </article>
    <article class="content-card admin-chart-card">
      <div class="card-heading">
        <div><h2>Pacientes por especie</h2><p>Composición de las mascotas registradas</p></div>
        <a routerLink="/app/mascotas" class="text-link">Ver pacientes <span>→</span></a>
      </div>
      <div class="admin-chart" role="img" aria-label="Gráfico de mascotas agrupadas por especie">
        <div class="admin-chart-row" *ngFor="let item of speciesStats">
          <div class="admin-chart-label"><span>{{ item.label }}</span><strong>{{ item.count }}</strong></div>
          <div class="admin-chart-track"><span [class]="'admin-chart-bar ' + item.tone" [style.width.%]="item.percentage"></span></div>
        </div>
      </div>
      <p class="admin-chart-footnote">{{ pets.length }} pacientes registrados</p>
    </article>
    <article class="content-card admin-activity-card">
      <div class="card-heading">
        <div><h2>Resumen de actividad</h2><p>Registros recientes del sistema</p></div>
        <a routerLink="/app/historial" class="text-link">Historial <span>→</span></a>
      </div>
      <div class="admin-activity-list" *ngIf="recentActivity.length; else noActivity">
        <article class="admin-activity-item" *ngFor="let item of recentActivity; trackBy: trackActivity">
          <ng-container *ngIf="petFor(item.petId) as pet; else activityDot">
            <vc-pet-photo class="admin-activity-pet" [pet]="pet" [thumbnail]="true"></vc-pet-photo>
          </ng-container>
          <ng-template #activityDot><span [class]="'admin-activity-dot ' + item.tone" aria-hidden="true"></span></ng-template>
          <div><strong>{{ item.title }}</strong><span>{{ item.detail }}</span></div>
          <time>{{ item.date | date:'dd/MM/yyyy' }}</time>
        </article>
      </div>
      <ng-template #noActivity><div class="empty-state">{{ loading ? 'Cargando actividad…' : 'Aún no hay actividad para mostrar.' }}</div></ng-template>
    </article>
  </section>
  <div class="dashboard-grid">
    <vc-agenda-card heading="Agenda próxima" [appointments]="upcomingAppointments" [pets]="pets" [canConfirm]="true" (confirm)="confirm($event)"></vc-agenda-card>
    <section class="content-card quick-card">
      <div class="card-heading"><div><h2>Accesos rápidos</h2><p>Continúa con las tareas frecuentes</p></div></div>
      <a class="quick-link" routerLink="/app/usuarios">
        <span class="quick-icon lilac">☺</span>
        <span><strong>Gestionar usuarios</strong><small>Crea, edita o elimina cuentas y roles</small></span><b>→</b>
      </a>
      <a class="quick-link" routerLink="/app/mascotas">
        <span class="quick-icon mint">＋</span>
        <span><strong>Registrar mascota</strong><small>Agrega un nuevo paciente</small></span><b>→</b>
      </a>
      <a class="quick-link" routerLink="/app/historial">
        <span class="quick-icon peach">▤</span>
        <span><strong>Consultar historial</strong><small>Revisa atenciones anteriores</small></span><b>→</b>
      </a>
      <a class="quick-link" routerLink="/app/personalizar-web">
        <span class="quick-icon mint">✎</span>
        <span><strong>Personalizar página web</strong><small>Edita contenido, revisa y publica cambios</small></span><b>→</b>
      </a>
      <div class="tip-box"><span>✦</span><div><strong>Consejo del día</strong><p>Confirma las citas del día para reducir ausencias.</p></div></div>
    </section>
  </div>`
})
export class AdminPanelComponent extends DashboardBase implements OnInit {
  users: ManagedUser[] = [];
  records: MedicalRecord[] = [];

  constructor(
    petsApi: PetsService,
    appointmentsApi: AppointmentsService,
    auth: AuthService,
    private readonly usersApi: UsersService,
    private readonly recordsApi: RecordsService) {
    super(petsApi, appointmentsApi, auth);
  }

  get appointmentStats(): ChartStat[] {
    const statuses: { status: AppointmentStatus; label: string; tone: string }[] = [
      { status: 'Pendiente', label: 'Por confirmar', tone: 'peach' },
      { status: 'Confirmada', label: 'Confirmadas', tone: 'mint' },
      { status: 'Atendida', label: 'Atendidas', tone: 'lilac' },
      { status: 'Cancelada', label: 'Canceladas', tone: 'muted' }
    ];
    return this.toChartStats(statuses.map(item => ({
      label: item.label,
      count: this.appointments.filter(appointment => appointment.status === item.status).length,
      tone: item.tone
    })));
  }

  get speciesStats(): ChartStat[] {
    const species = [
      { label: 'Perros', value: 'Perro', tone: 'mint' },
      { label: 'Gatos', value: 'Gato', tone: 'peach' },
      { label: 'Aves', value: 'Ave', tone: 'lilac' },
      { label: 'Otros', value: 'Otro', tone: 'muted' }
    ];
    return this.toChartStats(species.map(item => ({
      label: item.label,
      count: this.pets.filter(pet => pet.species === item.value).length,
      tone: item.tone
    })));
  }

  get recentActivity(): ActivityItem[] {
    const items: ActivityItem[] = [
      ...this.users.map(user => ({
        id: `user:${user.id}`,
        title: 'Usuario registrado',
        detail: `${user.fullName} · ${user.role}`,
        date: this.toActivityDate(user.createdAt),
        tone: 'lilac'
      })),
      ...this.pets.map(pet => ({
        id: `pet:${pet.id}`,
        title: 'Mascota registrada',
        detail: `${pet.name} · ${pet.owner.fullName}`,
        date: this.toActivityDate(pet.createdAt),
        tone: 'mint',
        petId: pet.id
      })),
      ...this.appointments.map(appointment => ({
        id: `appointment:${appointment.id}`,
        title: 'Cita programada',
        detail: `${this.petName(appointment.petId)} · ${appointment.service || appointment.reason}`,
        date: this.toActivityDate(appointment.createdAt),
        tone: 'peach',
        petId: appointment.petId
      })),
      ...this.records.map(record => ({
        id: `record:${record.id}`,
        title: 'Atención registrada',
        detail: `${this.petName(record.petId)} · ${record.reason}`,
        date: this.toActivityDate(record.date),
        tone: 'lilac',
        petId: record.petId
      }))
    ];
    return items.sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 5);
  }

  ngOnInit(): void {
    forkJoin({
      pets: this.petsApi.list(),
      appointments: this.appointmentsApi.list(),
      users: this.usersApi.list(),
      records: this.recordsApi.list()
    }).subscribe({
      next: ({ pets, appointments, users, records }) => {
        this.pets = pets;
        this.appointments = appointments;
        this.users = users;
        this.records = records;
        this.loading = false;
      },
      error: (error: ApiError) => {
        this.errorMessage = error.message;
        this.loading = false;
      }
    });
  }

  private toChartStats(items: { label: string; count: number; tone: string }[]): ChartStat[] {
    const maximum = Math.max(...items.map(item => item.count), 1);
    return items.map(item => ({ ...item, percentage: item.count === 0 ? 0 : Math.max(8, item.count / maximum * 100) }));
  }

  petFor(id?: string): Pet | undefined {
    return id ? this.pets.find(pet => pet.id === id) : undefined;
  }

  trackActivity(_index: number, item: ActivityItem): string {
    return item.id;
  }

  private toActivityDate(value: string): Date {
    return new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  }

  private petName(petId: string): string {
    return this.pets.find(pet => pet.id === petId)?.name ?? 'Mascota';
  }
}
