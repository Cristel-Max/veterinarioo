import { Component, DestroyRef, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { forkJoin, map, switchMap } from 'rxjs';
import { Appointment, MedicalRecord, Pet } from '../../models/clinic.models';
import { ApiError } from '../../services/api-error';
import { AppointmentsService } from '../../services/appointments.service';
import { AuthService } from '../../services/auth.service';
import { PetsService } from '../../services/pets.service';
import { RecordsService } from '../../services/records.service';

/** Ficha de un paciente: se abre con la ruta parametrizada /app/mascotas/:id. */
@Component({
  selector: 'vc-pet-detail',
  styleUrls: ['./pet-detail.component.css'],
  template: `
  <section class="page-title-row">
    <div>
      <div class="eyebrow">FICHA DEL PACIENTE</div>
      <h1>{{ pet?.name || 'Mascota' }}</h1>
      <p class="muted" *ngIf="pet">{{ pet.species }} · {{ pet.breed || 'Raza no indicada' }} · {{ pet.age | petAge }}</p>
      <p class="muted" *ngIf="pet?.deletedAt">Mascota eliminada; su ficha y su historial se conservan para consulta.</p>
    </div>
    <div class="detail-actions">
      <a class="btn btn-light" routerLink="/app/mascotas">← Volver</a>
      <a class="btn btn-primary-soft" *ngIf="pet && !pet.deletedAt" routerLink="/app/citas" [queryParams]="{ petId: pet.id }">Agendar cita</a>
    </div>
  </section>
  <div class="alert alert-warning py-2" *ngIf="errorMessage" role="alert">{{ errorMessage }}</div>
  <div class="content-card empty-state" *ngIf="loading">Cargando ficha…</div>
  <div class="pet-detail-grid" *ngIf="pet">
    <div>
      <vc-pet-dni [pet]="pet"></vc-pet-dni>
      <section class="content-card pet-profile-card">
        <div class="pet-profile-photo"><vc-pet-photo [pet]="pet"></vc-pet-photo></div>
        <div class="pet-profile-facts">
          <h2>{{ pet.name }}</h2>
          <p>{{ pet.species }} · {{ pet.breed || 'Raza no indicada' }}</p>
          <dl>
            <div><dt>Edad</dt><dd>{{ pet.age | petAge }}</dd></div>
            <div><dt>Sexo</dt><dd>{{ pet.sex }}</dd></div>
            <div><dt>Código de identificación</dt><dd>{{ pet.digitalId.code }}</dd></div>
            <div><dt>Fecha de registro</dt><dd>{{ pet.createdAt | date:'dd/MM/yyyy' }}</dd></div>
          </dl>
        </div>
      </section>
      <section class="content-card pet-owner-card">
        <div class="card-heading"><div><h2>Responsable</h2><p>Datos de contacto asociados</p></div></div>
        <dl>
          <div><dt>Nombre</dt><dd>{{ pet.owner.fullName }}</dd></div>
          <div><dt>Correo electrónico</dt><dd><a [href]="'mailto:' + pet.owner.email">{{ pet.owner.email }}</a></dd></div>
          <div><dt>Teléfono</dt><dd><a [href]="'tel:' + pet.owner.phone">{{ pet.owner.phone }}</a></dd></div>
        </dl>
      </section>
      <div class="detail-actions pet-print-actions">
        <button type="button" class="btn btn-light" (click)="print()">Guardar DNI como PDF</button>
        <a class="btn btn-light" *ngIf="!pet.deletedAt" routerLink="/app/mascotas" [queryParams]="{ editar: pet.id }">Editar datos</a>
      </div>
    </div>
    <div class="pet-detail-side">
      <section class="content-card">
        <div class="card-heading"><div><h2>Citas</h2><p>{{ appointments.length }} registradas</p></div></div>
        <div class="appointment-list" *ngIf="appointments.length; else noAppointments">
          <article class="appointment-row" *ngFor="let appointment of appointments | slice:0:4" [appUpcomingAppointment]="appointment.date">
            <div class="date-tile"><strong>{{ appointment.date | date:'dd' }}</strong><span>{{ appointment.date | date:'MMM' }}</span></div>
            <div class="appointment-main"><strong>{{ appointment.service || appointment.reason }}</strong><span>{{ appointment.status | appointmentStatus }}</span></div>
            <div class="appointment-time"><strong>{{ appointment.time }}</strong></div>
          </article>
        </div>
        <ng-template #noAppointments><div class="empty-state">Esta mascota no tiene citas.</div></ng-template>
      </section>
      <section class="content-card">
        <div class="card-heading">
          <div><h2>Historial médico</h2><p>{{ records.length }} atenciones</p></div>
          <a routerLink="/app/historial" [queryParams]="{ pet: pet.id }" class="text-link">Ver todo <span>→</span></a>
        </div>
        <div class="detail-records" *ngIf="records.length; else noRecords">
          <article *ngFor="let record of records">
            <strong>{{ record.reason }}</strong>
            <small>{{ record.date | date:'d MMMM yyyy' }} · {{ record.veterinarian }}</small>
            <p><strong>Diagnóstico:</strong> {{ record.diagnosis }}</p>
            <p><strong>Tratamiento:</strong> {{ record.treatment }}</p>
          </article>
        </div>
        <ng-template #noRecords><div class="empty-state">Aún no hay atenciones guardadas.</div></ng-template>
      </section>
    </div>
  </div>`
})
export class PetDetailComponent implements OnInit {
  pet: Pet | null = null;
  records: MedicalRecord[] = [];
  appointments: Appointment[] = [];
  loading = true;
  errorMessage = '';

  constructor(
    private readonly route: ActivatedRoute,
    private readonly petsApi: PetsService,
    private readonly recordsApi: RecordsService,
    private readonly appointmentsApi: AppointmentsService,
    private readonly destroyRef: DestroyRef,
    readonly auth: AuthService) {}

  ngOnInit(): void {
    this.route.paramMap.pipe(
      map(params => params.get('id') ?? ''),
      switchMap(id => forkJoin({
        pet: this.petsApi.get(id),
        records: this.recordsApi.list({ petId: id }),
        appointments: this.appointmentsApi.list({ petId: id })
      })),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: ({ pet, records, appointments }) => {
        this.pet = pet;
        this.records = records;
        this.appointments = appointments;
        this.loading = false;
      },
      error: (error: ApiError) => {
        this.errorMessage = error.message;
        this.loading = false;
      }
    });
  }

  print(): void {
    window.print();
  }
}
