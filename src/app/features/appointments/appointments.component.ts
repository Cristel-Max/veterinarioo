import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, Validators } from '@angular/forms';
import { Appointment, AppointmentFormValue, AppointmentStatus, Pet } from '../../models/clinic.models';
import { forkJoin } from 'rxjs';
import { ApiError } from '../../services/api-error';
import { AppointmentsService } from '../../services/appointments.service';
import { PetsService } from '../../services/pets.service';
import { addDays, localDate, localTime } from '../../utils/dates';
import { AuthService } from '../../services/auth.service';

@Component({ template: `
  <section class="page-title-row">
    <div>
      <div class="eyebrow">ORGANIZACIÓN</div>
      <h1>{{ auth.isStaff ? 'Agenda de citas' : 'Mis citas' }}</h1>
      <p class="muted">{{ auth.isStaff ? 'Programa atenciones y controla la disponibilidad de horarios.' : 'Reserva una atención para una de tus mascotas.' }}</p>
    </div>
  </section>
  <div class="alert alert-success py-2" *ngIf="successMessage" role="status">{{ successMessage }}</div>
  <div class="alert alert-warning py-2" *ngIf="errorMessage" role="alert">{{ errorMessage }}</div>
  <div class="appointments-layout">
    <section class="content-card booking-card">
      <div class="card-heading">
        <div>
          <h2>Nueva cita</h2>
          <p>Los horarios ocupados no se pueden reservar</p>
        </div>
        <span class="round-icon peach">+</span>
      </div>
      <form [formGroup]="form" (ngSubmit)="book()" novalidate>
        <div class="field">
          <label for="appointmentService">Servicio</label>
          <select id="appointmentService" class="form-select" formControlName="service">
            <option *ngFor="let service of services" [value]="service">{{ service }}</option>
          </select>
        </div>
        <div class="field" *ngIf="form.controls.serviceOption.value">
          <label for="appointmentServiceOption">Opción seleccionada</label>
          <input id="appointmentServiceOption" class="form-control" formControlName="serviceOption" readonly>
        </div>
        <div class="field">
          <label for="appointmentPet">Mascota</label>
          <select id="appointmentPet" class="form-select" formControlName="petId">
            <option value="">Selecciona una mascota</option>
            <option *ngFor="let pet of bookablePets" [value]="pet.id">
              {{ pet.name }} · {{ pet.owner.fullName }}
            </option>
          </select>
          <small class="field-error" *ngIf="invalid('petId')">
            Selecciona la mascota
          </small>
          <div class="booking-pet-preview" *ngIf="selectedBookingPet as pet">
            <vc-pet-photo class="booking-pet-avatar" [pet]="pet" [thumbnail]="true"></vc-pet-photo>
            <div>
              <strong>{{ pet.name }}</strong>
              <small>{{ pet.species }} · DNI Digital {{ pet.digitalId.code }}</small>
            </div>
          </div>
          <small class="field-hint" *ngIf="!bookablePets.length">
            Primero registra una mascota para agendar una cita
          </small>
        </div>
        <div class="field">
          <label for="appointmentDate">Fecha *</label>
          <input id="appointmentDate" class="form-control" type="date" [min]="today" formControlName="date" (change)="onDateChange()">
          <small class="field-error" *ngIf="invalid('date')">
            Selecciona una fecha desde hoy
          </small>
        </div>
        <div class="field">
          <label>Horario disponible</label>
          <div class="time-grid">
            <button type="button" *ngFor="let time of times" class="time-option" [class.selected]="form.controls.time.value === time" [disabled]="isOccupied(time)" (click)="selectTime(time)">
              {{ time }}
            </button>
          </div>
          <small class="field-error" *ngIf="invalid('time')">
            Selecciona un horario libre
          </small>
          <small class="field-hint">
            Los horarios deshabilitados ya pasaron o están ocupados
          </small>
        </div>
        <div class="field">
          <label for="reason">Nota para la clínica</label>
          <textarea id="reason" class="form-control" rows="3" formControlName="reason" placeholder="Cuéntanos algo que debamos saber"></textarea>
        </div>
        <button class="btn btn-primary-soft w-100" type="submit" [disabled]="!bookablePets.length || saving">{{ saving ? 'Reservando…' : 'Confirmar cita' }}</button>
      </form>
    </section>
    <section class="content-card agenda-card">
      <div class="card-heading">
        <div>
          <h2>Citas programadas</h2>
          <p>{{ appointments.length }} atenciones registradas</p>
        </div>
        <select class="form-select filter-select" [(ngModel)]="statusFilter" aria-label="Filtrar citas por estado">
          <option value="Todas">Todos los estados</option>
          <option>Pendiente</option>
          <option>Confirmada</option>
          <option>Atendida</option>
          <option>Cancelada</option>
        </select>
      </div>
      <div class="agenda-list" *ngIf="filteredAppointments.length; else noAppointments">
        <article class="agenda-item" *ngFor="let appointment of filteredAppointments" [appUpcomingAppointment]="appointment.date">
        <div class="agenda-date">
          <strong>{{ appointment.date | date:'dd' }}</strong>
          <span>{{ appointment.date | date:'MMM, yyyy' }}</span>
        </div><div class="agenda-details">
          <div class="agenda-pet">
            <vc-pet-photo *ngIf="petFor(appointment.petId) as pet" class="agenda-pet-avatar" [pet]="pet" [thumbnail]="true"></vc-pet-photo>
            <strong>{{ petName(appointment.petId) }}
            <span class="status-badge" [ngClass]="statusClass(appointment.status)">{{ appointment.status | appointmentStatus }}</span>
            </strong>
          </div>
          <span>{{ appointment.service || appointment.reason }}
            <span *ngIf="appointment.serviceOption"> · {{ appointment.serviceOption }}</span>
          </span>
          <small>{{ appointment.date | date:'EEEE, d MMMM' }} · {{ appointment.time }}</small>
        </div>
        <div class="agenda-actions" *ngIf="appointment.status !== 'Cancelada' && appointment.status !== 'Atendida'">
          <button class="action-link" *ngIf="auth.isStaff && appointment.status === 'Pendiente'" (click)="setStatus(appointment.id, 'Confirmada')">Confirmar</button>
          <button class="action-link danger-link" (click)="setStatus(appointment.id, 'Cancelada')">Cancelar</button>
        </div>
        <div class="agenda-actions" *appHasRole="['Administrador']">
          <button class="action-link danger-link" (click)="removeAppointment(appointment)">Eliminar</button>
        </div>
      </article>
    </div>
    <ng-template #noAppointments>
      <div class="empty-state">No hay citas para mostrar. Registra la primera desde el formulario</div>
    </ng-template>
    </section>
  </div>
` })
export class AppointmentsComponent implements OnInit {
  readonly services = ['Consulta general', 'Vacunación', 'Desparasitación', 'Baño y cuidado'];
  readonly times = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '15:00', '15:30', '16:00', '16:30', '17:00'];
  pets: Pet[] = [];
  appointments: Appointment[] = [];
  taken: string[] = [];
  saving = false;
  successMessage = '';
  errorMessage = '';
  statusFilter = 'Todas';
  readonly today = localDate(new Date());
  readonly defaultDate = this.firstBookableDate();
  readonly form = this.fb.group({
    petId: ['', Validators.required],
    date: [this.defaultDate, Validators.required],
    time: ['', Validators.required],
    service: ['Consulta general', Validators.required],
    serviceOption: [''],
    reason: ['']
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly petsApi: PetsService,
    private readonly appointmentsApi: AppointmentsService,
    private readonly route: ActivatedRoute,
    readonly auth: AuthService) {}

  ngOnInit(): void {
    const query = this.route.snapshot.queryParamMap;
    const service = query.get('service');
    const option = query.get('option');
    if (service && this.services.includes(service)) this.form.controls.service.setValue(service);
    if (option) this.form.controls.serviceOption.setValue(option);
    forkJoin({ pets: this.petsApi.list({ includeDeleted: 'true' }), appointments: this.appointmentsApi.list() }).subscribe({
      next: ({ pets, appointments }) => {
        this.pets = pets;
        this.appointments = appointments;
        const petId = query.get('petId');
        if (petId && this.bookablePets.some(pet => pet.id === petId)) this.form.controls.petId.setValue(petId);
      },
      error: (error: ApiError) => { this.errorMessage = error.message; }
    });
    this.loadAvailability();
  }

  get filteredAppointments(): Appointment[] {
    return this.statusFilter === 'Todas' ? this.appointments : this.appointments.filter(item => item.status === this.statusFilter);
  }

  get selectedBookingPet(): Pet | undefined {
    const id = this.form.controls.petId.value;
    return this.bookablePets.find(pet => pet.id === id);
  }

  get bookablePets(): Pet[] {
    return this.pets.filter(pet => !pet.deletedAt);
  }

  petFor(id: string): Pet | undefined {
    return this.pets.find(pet => pet.id === id);
  }

  invalid(field: string): boolean {
    const control = this.form.get(field);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  onDateChange(): void {
    this.form.controls.time.setValue('');
    this.loadAvailability();
  }

  isOccupied(time: string): boolean {
    const date = this.form.controls.date.value;
    if (!date) return true;
    if (date < this.today || (date === this.today && time <= localTime(new Date()))) return true;
    return this.taken.includes(time);
  }

  selectTime(time: string): void {
    if (!this.isOccupied(time)) this.form.controls.time.setValue(time);
  }

  book(): void {
    this.successMessage = '';
    this.errorMessage = '';
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving = true;
    this.appointmentsApi.create(this.form.getRawValue() as AppointmentFormValue).subscribe({
      next: appointment => {
        this.appointments = [...this.appointments, appointment].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
        this.successMessage = 'La cita quedó reservada y ya aparece en la agenda.';
        this.saving = false;
        this.form.reset({ petId: '', date: this.defaultDate, time: '', service: 'Consulta general', serviceOption: '', reason: '' });
        this.loadAvailability();
      },
      error: (error: ApiError) => {
        this.errorMessage = error.message;
        this.saving = false;
        this.loadAvailability();
      }
    });
  }

  setStatus(id: string, status: AppointmentStatus): void {
    if (status === 'Cancelada' && !window.confirm('¿Seguro que quieres cancelar esta cita? El horario quedará libre.')) return;
    this.errorMessage = '';
    this.appointmentsApi.updateStatus(id, status).subscribe({
      next: updated => {
        this.appointments = this.appointments.map(item => item.id === updated.id ? updated : item);
        this.loadAvailability();
      },
      error: (error: ApiError) => { this.errorMessage = error.message; }
    });
  }

  removeAppointment(appointment: Appointment): void {
    if (!window.confirm('¿Eliminar esta cita definitivamente?')) return;
    this.appointmentsApi.remove(appointment.id).subscribe({
      next: () => {
        this.appointments = this.appointments.filter(item => item.id !== appointment.id);
        this.loadAvailability();
      },
      error: (error: ApiError) => { this.errorMessage = error.message; }
    });
  }

  petName(id: string): string {
    return this.pets.find(pet => pet.id === id)?.name ?? 'Mascota';
  }

  statusClass(status: AppointmentStatus): string {
    return { Pendiente: 'badge-pending', Confirmada: 'badge-confirmed', Atendida: 'badge-done', Cancelada: 'badge-cancelled' }[status];
  }

  private loadAvailability(): void {
    const date = this.form.controls.date.value;
    if (!date) { this.taken = []; return; }
    this.appointmentsApi.availability(date).subscribe({
      next: availability => { this.taken = availability.taken; },
      error: (error: ApiError) => { this.errorMessage = error.message; }
    });
  }

  /** Si ya pasó el último horario de hoy, la fecha inicial es mañana. */
  private firstBookableDate(): string {
    const now = new Date();
    return this.times.some(time => time > localTime(now)) ? localDate(now) : localDate(addDays(now, 1));
  }
}
