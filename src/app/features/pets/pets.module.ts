import { NgModule } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule, Routes } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { PetDetailComponent } from './pet-detail.component';
import { PetsComponent } from './pets.component';

/** Rutas anidadas del módulo: /app/mascotas  y  /app/mascotas/:id (ruta con parámetro). */
const routes: Routes = [
  { path: '', component: PetsComponent },
  { path: ':id', component: PetDetailComponent }
];

@NgModule({
  declarations: [PetsComponent, PetDetailComponent],
  imports: [SharedModule, FormsModule, ReactiveFormsModule, RouterModule.forChild(routes)]
})
export class PetsModule {}
