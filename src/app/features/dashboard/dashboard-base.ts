import { forkJoin } from 'rxjs';
import { Appointment, Pet } from '../../models/clinic.models';
import { ApiError } from '../../services/api-error';
import { AppointmentsService } from '../../services/appointments.service';
import { AuthService } from '../../services/auth.service';
import { PetsService } from '../../services/pets.service';
import { addDays, localDate, localTime } from '../../utils/dates';

/** Lógica común de los paneles (administrador, veterinario y cliente). */
export abstract class DashboardBase {
  pets: Pet[] = [];
  appointments: Appointment[] = [];
  loading = true;
  errorMessage = '';

  protected constructor(
    protected readonly petsApi: PetsService,
    protected readonly appointmentsApi: AppointmentsService,
    readonly auth: AuthService) {}

  protected load(): void {
    forkJoin({ pets: this.petsApi.list(), appointments: this.appointmentsApi.list() }).subscribe({
      next: ({ pets, appointments }) => {
        this.pets = pets;
        this.appointments = appointments;
        this.loading = false;
        this.afterLoad();
      },
      error: (error: ApiError) => {
        this.errorMessage = error.message;
        this.loading = false;
      }
    });
  }

  /** Gancho para que cada panel cargue datos extra. */
  protected afterLoad(): void {}

  get todayAppointments(): Appointment[] {
    const today = localDate(new Date());
    return this.appointments.filter(item => item.date === today && item.status !== 'Cancelada');
  }

  get pendingToday(): number {
    return this.todayAppointments.filter(item => item.status === 'Pendiente').length;
  }

  get pendingAppointments(): Appointment[] {
    return this.appointments.filter(item => item.status === 'Pendiente');
  }

  get upcomingAppointments(): Appointment[] {
    const now = new Date();
    const today = localDate(now);
    const end = localDate(addDays(now, 7));
    return this.appointments.filter(item =>
      (item.date > today || (item.date === today && item.time >= localTime(now))) && item.date <= end && item.status !== 'Cancelada');
  }

  confirm(appointment: Appointment): void {
    this.appointmentsApi.updateStatus(appointment.id, 'Confirmada').subscribe({
      next: updated => { this.appointments = this.appointments.map(item => item.id === updated.id ? updated : item); },
      error: (error: ApiError) => { this.errorMessage = error.message; }
    });
  }
}
