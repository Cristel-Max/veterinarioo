import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Appointment, Pet } from '../models/clinic.models';
import { SharedModule } from './shared.module';

/** Tarjeta reutilizable con la lista de próximas citas. */
@Component({
  selector: 'vc-agenda-card',
  standalone: true,
  imports: [SharedModule],
  template: `
  <section class="content-card appointments-card">
    <div class="card-heading">
      <div>
        <h2>{{ heading }}</h2>
        <p>Revisa las próximas atenciones programadas</p>
      </div>
      <a routerLink="/app/citas" class="text-link">Ver agenda <span>→</span></a>
    </div>
    <div class="appointment-list" *ngIf="appointments.length; else empty">
      <article class="appointment-row" *ngFor="let appointment of appointments | slice:0:5" [appUpcomingAppointment]="appointment.date">
        <div class="date-tile">
          <strong>{{ appointment.date | date:'dd' }}</strong>
          <span>{{ appointment.date | date:'MMM' }}</span>
        </div>
        <div class="appointment-main">
          <div class="agenda-pet">
            <vc-pet-photo *ngIf="petFor(appointment.petId) as pet" class="agenda-pet-avatar" [pet]="pet" [thumbnail]="true"></vc-pet-photo>
            <strong>{{ petName(appointment.petId) }}</strong>
          </div>
          <span>{{ appointment.service || appointment.reason }}</span>
        </div>
        <div class="appointment-time">
          <strong>{{ appointment.time }}</strong>
          <span>{{ appointment.status | appointmentStatus }}</span>
          <button type="button" class="action-link" *ngIf="canConfirm && appointment.status === 'Pendiente'" (click)="confirm.emit(appointment)">Confirmar</button>
        </div>
      </article>
    </div>
    <ng-template #empty>
      <div class="empty-state">No hay citas próximas. Agenda una atención para comenzar</div>
    </ng-template>
  </section>`
})
export class AgendaCardComponent {
  @Input() heading = 'Agenda próxima';
  @Input() appointments: Appointment[] = [];
  @Input() pets: Pet[] = [];
  @Input() canConfirm = false;
  @Output() confirm = new EventEmitter<Appointment>();

  petName(id: string): string {
    return this.pets.find(pet => pet.id === id)?.name ?? 'Mascota';
  }

  petFor(id: string): Pet | undefined {
    return this.pets.find(pet => pet.id === id);
  }
}
