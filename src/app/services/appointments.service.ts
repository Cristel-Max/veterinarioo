import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Appointment, AppointmentFormValue, AppointmentStatus } from '../models/clinic.models';
import { ApiService } from './api.service';
import { CrudService } from './crud.service';

export interface Availability {
  date: string;
  taken: string[];
}

@Injectable({ providedIn: 'root' })
export class AppointmentsService extends CrudService<Appointment, AppointmentFormValue> {
  constructor(api: ApiService) { super(api, 'appointments'); }

  /** Horarios ya ocupados en una fecha (de toda la clínica). */
  availability(date: string): Observable<Availability> {
    return this.api.get<Availability>('/appointments/availability', { date });
  }

  updateStatus(id: string, status: AppointmentStatus): Observable<Appointment> {
    return this.api.put<Appointment>(`/appointments/${encodeURIComponent(id)}`, { status });
  }
}
