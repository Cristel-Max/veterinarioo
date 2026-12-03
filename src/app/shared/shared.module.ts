import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AppointmentStatusPipe } from './appointment-status.pipe';
import { HasRoleDirective } from './has-role.directive';
import { PetAgePipe } from './pet-age.pipe';
import { PetDniComponent } from './pet-dni.component';
import { PetPhotoComponent } from './pet-photo.component';
import { UpcomingAppointmentDirective } from './upcoming-appointment.directive';

@NgModule({
  declarations: [AppointmentStatusPipe, PetAgePipe, UpcomingAppointmentDirective, HasRoleDirective, PetDniComponent, PetPhotoComponent],
  imports: [CommonModule, RouterModule],
  exports: [CommonModule, RouterModule, AppointmentStatusPipe, PetAgePipe, UpcomingAppointmentDirective, HasRoleDirective, PetDniComponent, PetPhotoComponent]
})
export class SharedModule {}
