import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, Validators } from '@angular/forms';
import { Pet, PetFormValue } from '../../models/clinic.models';
import { ApiError } from '../../services/api-error';
import { PetsService } from '../../services/pets.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'vc-pets',
  template: `
    <section class="pets-hero">
      <div class="pets-hero-copy">
        <span class="pets-hero-mark" aria-hidden="true">
          <svg viewBox="0 0 64 64"><ellipse cx="32" cy="42" rx="13" ry="10"/><ellipse cx="15" cy="27" rx="5.5" ry="8"/><ellipse cx="27" cy="16" rx="5.5" ry="8"/><ellipse cx="40" cy="16" rx="5.5" ry="8"/><ellipse cx="51" cy="28" rx="5.5" ry="8"/></svg>
        </span>
        <div>
          <div class="eyebrow">PACIENTES</div>
          <h1>{{ auth.isStaff ? 'Mascotas registradas' : 'Mis mascotas' }}</h1>
          <p>{{ auth.isStaff ? 'Administra los pacientes y la información de sus responsables.' : 'Registra y consulta las mascotas de tu cuenta.' }}</p>
        </div>
      </div>
      <div class="pets-hero-image" aria-hidden="true">
        <img src="assets/images/clinica-vetcare.png" alt="">
      </div>
      <button type="button" class="btn pets-register-button" (click)="openForm()">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5c-1.6 0-2.6 1.8-2.6 3.3S10.5 9.5 12 9.5s2.6-1.2 2.6-2.7S13.6 3.5 12 3.5ZM5.8 7.7c-1.4 0-2.3 1.6-2.3 3s.9 2.5 2.3 2.5 2.3-1.1 2.3-2.5-.9-3-2.3-3Zm12.4 0c-1.4 0-2.3 1.6-2.3 3s.9 2.5 2.3 2.5 2.3-1.1 2.3-2.5-.9-3-2.3-3ZM8.1 13c-2.1 0-4.1 2.7-4.1 4.7 0 1.5 1.1 2.4 2.6 2.4 1.7 0 3.2-1 5.4-1s3.7 1 5.4 1c1.5 0 2.6-.9 2.6-2.4 0-2-2-4.7-4.1-4.7-1.3 0-2.5.8-3.9.8S9.4 13 8.1 13Z"/></svg>
        Registrar mascota
      </button>
    </section>

    <div class="alert alert-success py-2" *ngIf="successMessage" role="status">{{ successMessage }}</div>
    <div class="alert alert-warning py-2" *ngIf="errorMessage" role="alert">{{ errorMessage }}</div>

    <section class="content-card pets-filter-card" aria-label="Buscar y filtrar mascotas">
      <div class="search-wrap pets-search">
        <span aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.4"/><path d="m16 16 4.2 4.2"/></svg></span>
        <input class="form-control" type="search" placeholder="Buscar por nombre de mascota..." [(ngModel)]="searchTerm" aria-label="Buscar por nombre de mascota">
      </div>
      <label class="pets-species-filter">
        <span class="visually-hidden">Filtrar por especie</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="15.5" rx="5.5" ry="4"/><ellipse cx="5.5" cy="9" rx="2.1" ry="3"/><ellipse cx="10" cy="5.7" rx="2.1" ry="3"/><ellipse cx="15" cy="5.7" rx="2.1" ry="3"/><ellipse cx="19" cy="9" rx="2.1" ry="3"/></svg>
        <select class="form-select" [(ngModel)]="speciesFilter" aria-label="Filtrar por especie">
          <option value="">Todas las especies</option>
          <option *ngFor="let species of speciesOptions" [value]="species">{{ species }}</option>
        </select>
      </label>
      <div class="pets-count" aria-live="polite">
        <svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="15.5" rx="5.5" ry="4"/><ellipse cx="5.5" cy="9" rx="2.1" ry="3"/><ellipse cx="10" cy="5.7" rx="2.1" ry="3"/><ellipse cx="15" cy="5.7" rx="2.1" ry="3"/><ellipse cx="19" cy="9" rx="2.1" ry="3"/></svg>
        <strong>{{ pets.length }}</strong>
        <span>{{ pets.length === 1 ? 'mascota' : 'mascotas' }}</span>
      </div>
    </section>

    <section class="my-pets-list" *ngIf="filteredPets.length; else noPets" aria-label="Mascotas registradas">
      <article class="content-card my-pet-card" *ngFor="let pet of filteredPets">
        <div class="my-pet-photo-column">
          <div class="my-pet-photo">
            <vc-pet-photo [pet]="pet" [allowUpload]="true" (photoChanged)="updatePetPhoto($event)"></vc-pet-photo>
          </div>
          <div class="my-pet-heading">
            <h2>{{ pet.name }}</h2>
            <span class="patient-status"><i aria-hidden="true"></i>Paciente activo</span>
          </div>
        </div>

        <div class="my-pet-information">
          <button type="button" class="my-pet-dni-button" (click)="openDni(pet)" [attr.aria-label]="'Abrir DNI Digital de ' + pet.name">
            <vc-pet-dni [pet]="pet" [compact]="true"></vc-pet-dni>
          </button>

          <div class="my-pet-details">
            <div class="pet-detail-value"><span class="pet-detail-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><ellipse cx="12" cy="15.5" rx="5.5" ry="4"/><ellipse cx="5.5" cy="9" rx="2.1" ry="3"/><ellipse cx="10" cy="5.7" rx="2.1" ry="3"/><ellipse cx="15" cy="5.7" rx="2.1" ry="3"/><ellipse cx="19" cy="9" rx="2.1" ry="3"/></svg></span><strong>{{ pet.species }}</strong><small>Especie</small></div>
            <div class="pet-detail-value"><span class="pet-detail-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m7 4 2 2-3 3-2-2a2 2 0 0 1 3-3Zm10 16-2-2 3-3 2 2a2 2 0 0 1-3 3ZM8 15l7-7 2 2-7 7-2-2Z"/></svg></span><strong>{{ pet.breed || 'No indicada' }}</strong><small>Raza</small></div>
            <div class="pet-detail-value"><span class="pet-detail-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 3v5m8-5v5M4 10h16"/></svg></span><strong>{{ pet.age | petAge }}</strong><small>Edad</small></div>
            <div class="pet-detail-value"><span class="pet-detail-icon sex-icon" aria-hidden="true">{{ pet.sex === 'Hembra' ? '♀' : '♂' }}</span><strong>{{ pet.sex }}</strong><small>Sexo</small></div>
          </div>

          <div class="pet-owner-details">
            <span class="owner-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg></span>
            <div><small>RESPONSABLE</small><strong>{{ pet.owner.fullName }}</strong><a [href]="'mailto:' + pet.owner.email">{{ pet.owner.email }}</a></div>
          </div>
        </div>

        <nav class="my-pet-actions" [attr.aria-label]="'Acciones para ' + pet.name">
          <a class="btn pet-action-primary" [routerLink]="['/app/mascotas', pet.id]"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5M9 12h6m-6 4h6"/></svg>Ver ficha<span class="action-chevron">›</span></a>
          <a class="btn pet-action-secondary" [routerLink]="['/app/historial']" [queryParams]="{ pet: pet.id }"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>Historial<span class="action-chevron">›</span></a>
          <button type="button" class="btn pet-action-edit" (click)="openEdit(pet)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16.5-.8 4.3 4.3-.8L19 8.5 15.5 5 4 16.5Z"/><path d="m13.8 6.7 3.5 3.5"/></svg>Editar<span class="action-chevron">›</span></button>
          <button type="button" class="btn pet-action-delete" *appHasRole="['Administrador', 'Cliente']" (click)="removePet(pet)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg>
            Eliminar mascota
          </button>
        </nav>
      </article>
    </section>

    <ng-template #noPets>
      <section class="content-card pets-empty-state">
        <span aria-hidden="true">♧</span>
        <strong>{{ loading ? 'Cargando mascotas…' : pets.length ? 'No encontramos mascotas con esos filtros.' : (auth.isStaff ? 'Aún no hay mascotas registradas.' : 'Aún no tienes mascotas.') }}</strong>
        <p *ngIf="!loading && !pets.length">{{ auth.isStaff ? 'Registra una mascota para comenzar.' : 'Registra la primera con el botón de arriba.' }}</p>
      </section>
    </ng-template>

    <div class="pet-delete-backdrop" *ngIf="petPendingDeletion as pet" (click)="cancelRemovePet()">
      <section class="pet-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-pet-title" (click)="$event.stopPropagation()">
        <div class="pet-delete-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg>
        </div>
        <h2 id="delete-pet-title">¿Eliminar mascota?</h2>
        <p *ngIf="auth.isClient">¿Estás seguro de que deseas eliminar a <strong>{{ pet.name }}</strong> de tu cuenta?</p>
        <p *ngIf="!auth.isClient">¿Estás seguro de que deseas eliminar a <strong>{{ pet.name }}</strong> del sistema?</p>
        <div class="alert alert-warning py-2" *ngIf="errorMessage" role="alert">{{ errorMessage }}</div>
        <div class="pet-delete-actions">
          <button type="button" class="btn btn-light" (click)="cancelRemovePet()" [disabled]="deletingPet">Cancelar</button>
          <button type="button" class="btn pet-delete-confirm" (click)="confirmRemovePet()" [disabled]="deletingPet">
            {{ deletingPet ? 'Eliminando…' : 'Sí, eliminar mascota' }}
          </button>
        </div>
      </section>
    </div>

    <aside class="pets-dni-note" *ngIf="pets.length">
      <span aria-hidden="true">♧</span>
      <p>Tu mascota cuenta con un DNI Digital único, que facilita su identificación en VetCare.</p>
      <a routerLink="/app/historial">¿Qué es el DNI Digital? <span aria-hidden="true">›</span></a>
    </aside>

    <div class="modal-backdrop-custom" *ngIf="showForm" (click)="closeForm()">
      <section class="form-modal" role="dialog" aria-modal="true" aria-labelledby="pet-form-title" (click)="$event.stopPropagation()">
        <div class="modal-heading">
          <div>
            <div class="eyebrow">{{ editingPetId ? 'EDITAR PACIENTE' : 'NUEVO PACIENTE' }}</div>
            <h2 id="pet-form-title">{{ editingPetId ? 'Editar mascota' : 'Registrar mascota' }}</h2>
            <p>{{ editingPetId ? 'El DNI Digital se conserva al actualizar los datos.' : (auth.isStaff ? 'Completa los datos de la mascota y su responsable.' : 'La mascota quedará asociada a tu cuenta.') }}</p>
          </div>
          <button type="button" class="icon-button" (click)="closeForm()" [disabled]="saving" aria-label="Cerrar">×</button>
        </div>
        <div class="alert alert-warning py-2" *ngIf="errorMessage" role="alert">{{ errorMessage }}</div>

        <div class="pet-form-photo" *ngIf="editingPet as currentPet">
          <div class="pet-form-photo-preview">
            <img *ngIf="photoPreviewUrl; else currentEditPhoto" [src]="photoPreviewUrl" alt="Vista previa de la nueva fotografía">
            <ng-template #currentEditPhoto>
              <vc-pet-photo [pet]="currentPet" [compact]="true"></vc-pet-photo>
            </ng-template>
          </div>
          <div class="pet-form-photo-controls">
            <strong>Fotografía de {{ currentPet.name }}</strong>
            <div class="pet-form-photo-actions">
              <button type="button" class="btn edit-photo-change" (click)="editPhotoInput.click()" [disabled]="saving">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>
                Cambiar foto
              </button>
              <button type="button" class="btn edit-photo-delete" *ngIf="(currentPet.photoUrl || pendingPhoto) && !photoMarkedForDeletion" (click)="openPhotoDeleteConfirmation()" [disabled]="saving">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg>
                Eliminar foto
              </button>
              <button type="button" class="btn edit-photo-restore" *ngIf="photoMarkedForDeletion" (click)="restorePhoto()" [disabled]="saving">Deshacer</button>
            </div>
            <input #editPhotoInput hidden type="file" accept="image/png,image/jpeg,image/webp" (change)="selectEditPetPhoto($event)">
            <small>PNG, JPG o WebP · máximo 5 MB</small>
            <small class="photo-removal-notice" *ngIf="photoMarkedForDeletion">La fotografía se eliminará al guardar los cambios.</small>
            <small class="field-error" *ngIf="photoErrorMessage" role="alert">{{ photoErrorMessage }}</small>
          </div>
        </div>
        <div class="photo-delete-confirm-backdrop" *ngIf="showPhotoDeleteConfirmation" (click)="cancelPhotoDeleteConfirmation()">
          <section class="photo-delete-confirmation" role="alertdialog" aria-modal="true" aria-labelledby="photo-delete-title" (click)="$event.stopPropagation()">
            <h3 id="photo-delete-title">Eliminar fotografía</h3>
            <p>¿Estás seguro de que deseas eliminar la fotografía de esta mascota?</p>
            <div class="photo-delete-confirmation-actions">
              <button type="button" class="btn btn-light" (click)="cancelPhotoDeleteConfirmation()">Cancelar</button>
              <button type="button" class="btn edit-photo-delete" (click)="confirmPhotoDeletion()">Sí, eliminar</button>
            </div>
          </section>
        </div>
        <div class="new-pet-photo" *ngIf="!editingPet">
          <div class="new-pet-photo-preview">
            <img *ngIf="photoPreviewUrl; else emptyPhotoPreview" [src]="photoPreviewUrl" alt="Vista previa de la fotografía seleccionada">
            <ng-template #emptyPhotoPreview>
              <div class="new-pet-photo-empty" role="img" aria-label="Sin fotografía seleccionada"></div>
            </ng-template>
          </div>
          <div class="new-pet-photo-control">
            <label for="newPetPhoto">Fotografía de la mascota</label>
            <button type="button" class="btn photo-upload-button" (click)="newPhotoInput.click()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>
              {{ pendingPhoto ? 'Cambiar fotografía' : 'Subir fotografía' }}
            </button>
            <input #newPhotoInput id="newPetPhoto" class="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" (change)="selectNewPetPhoto($event)">
            <small>PNG, JPG o WebP · máximo 5 MB</small>
            <small class="field-error" *ngIf="photoErrorMessage" role="alert">{{ photoErrorMessage }}</small>
          </div>
        </div>

        <form [formGroup]="form" (ngSubmit)="savePet()" novalidate>
          <h3 class="form-section-title">Datos de la mascota</h3>
          <div class="form-grid">
            <div class="field">
              <label for="petName">Nombre *</label>
              <input id="petName" class="form-control" formControlName="name" placeholder="Ej. Luna">
              <small class="field-error" *ngIf="invalid('name')">Ingresa el nombre de la mascota.</small>
            </div>
            <div class="field">
              <label for="species">Especie *</label>
              <select id="species" class="form-select" formControlName="species">
                <option value="">Selecciona</option>
                <option *ngFor="let species of speciesOptions" [value]="species">{{ species }}</option>
              </select>
              <small class="field-error" *ngIf="invalid('species')">Selecciona una especie.</small>
            </div>
            <div class="field">
              <label for="breed">Raza</label>
              <input id="breed" class="form-control" formControlName="breed" placeholder="Ej. Mestiza">
            </div>
            <div class="field">
              <label for="age">Edad en años *</label>
              <input id="age" class="form-control" type="number" min="0" max="40" formControlName="age">
              <small class="field-error" *ngIf="invalid('age')">La edad debe estar entre 0 y 40 años.</small>
            </div>
            <div class="field">
              <label for="sex">Sexo *</label>
              <select id="sex" class="form-select" formControlName="sex">
                <option value="">Selecciona</option>
                <option>Hembra</option>
                <option>Macho</option>
              </select>
              <small class="field-error" *ngIf="invalid('sex')">Selecciona el sexo.</small>
            </div>
          </div>

          <ng-container *ngIf="auth.isStaff; else accountOwner">
            <h3 class="form-section-title owner-title">Datos del responsable</h3>
            <div class="form-grid">
              <div class="field">
                <label for="ownerName">Nombre completo *</label>
                <input id="ownerName" class="form-control" formControlName="ownerName" placeholder="Nombre y apellidos">
                <small class="field-error" *ngIf="invalid('ownerName')">Ingresa el nombre del responsable.</small>
              </div>
              <div class="field">
                <label for="ownerPhone">Teléfono *</label>
                <input id="ownerPhone" class="form-control" formControlName="ownerPhone" placeholder="987 654 321">
                <small class="field-error" *ngIf="invalid('ownerPhone')">Ingresa un teléfono válido.</small>
              </div>
              <div class="field full-field">
                <label for="ownerEmail">Correo electrónico *</label>
                <input id="ownerEmail" class="form-control" type="email" formControlName="ownerEmail" placeholder="nombre@correo.com">
                <small class="field-error" *ngIf="invalid('ownerEmail')">Revisa el formato del correo.</small>
              </div>
            </div>
          </ng-container>
          <ng-template #accountOwner>
            <div class="account-owner-note">
              Responsable de la mascota: <strong>{{ auth.currentUser?.fullName }}</strong>
              <span>{{ auth.currentUser?.email }}</span>
            </div>
          </ng-template>
          <div class="modal-actions">
            <button type="button" class="btn btn-light" (click)="closeForm()" [disabled]="saving">Cancelar</button>
            <button class="btn btn-primary-soft" type="submit" [disabled]="saving">{{ saving ? 'Guardando…' : editingPetId ? 'Guardar cambios' : 'Guardar mascota' }}</button>
          </div>
        </form>
      </section>
    </div>

    <div class="modal-backdrop-custom" *ngIf="dniPet" (click)="closeDni()">
      <section class="form-modal dni-modal" role="dialog" aria-modal="true" aria-labelledby="dni-title" (click)="$event.stopPropagation()">
        <div class="modal-heading">
          <div>
            <div class="eyebrow">{{ dniJustIssued ? 'REGISTRO COMPLETADO' : 'DOCUMENTO DIGITAL' }}</div>
            <h2 id="dni-title">{{ dniJustIssued ? 'DNI Digital de ' + dniPet.name : 'DNI Digital' }}</h2>
            <p>{{ dniJustIssued ? 'Se generó automáticamente al registrar la mascota.' : 'El QR abre la ficha protegida de la mascota.' }}</p>
          </div>
          <button type="button" class="icon-button" (click)="closeDni()" aria-label="Cerrar">×</button>
        </div>
        <vc-pet-dni [pet]="dniPet"></vc-pet-dni>
        <div class="modal-actions">
          <button type="button" class="btn btn-light" (click)="closeDni()">Cerrar</button>
          <button type="button" class="btn btn-primary-soft" (click)="printDni()">Descargar / guardar DNI como PDF</button>
        </div>
      </section>
    </div>
  `
})
export class PetsComponent implements OnInit, OnDestroy {
  searchTerm = '';
  speciesFilter = '';
  showForm = false;
  loading = true;
  saving = false;
  successMessage = '';
  errorMessage = '';
  petPendingDeletion: Pet | null = null;
  deletingPet = false;
  pets: Pet[] = [];
  editingPetId: string | null = null;
  dniPet: Pet | null = null;
  dniJustIssued = false;
  pendingPhoto: File | null = null;
  photoPreviewUrl = '';
  photoErrorMessage = '';
  photoMarkedForDeletion = false;
  showPhotoDeleteConfirmation = false;
  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    species: ['', Validators.required],
    breed: [''],
    age: [0, [Validators.required, Validators.min(0), Validators.max(40)]],
    sex: ['' as '' | 'Hembra' | 'Macho', Validators.required],
    ownerName: ['', [Validators.required, Validators.minLength(3)]],
    ownerPhone: ['', [Validators.required, Validators.pattern(/^[0-9+()\s-]{7,18}$/)]],
    ownerEmail: ['', [Validators.required, Validators.email]]
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly petsApi: PetsService,
    private readonly route: ActivatedRoute,
    readonly auth: AuthService) {}

  get speciesOptions(): string[] {
    return [...new Set(['Perro', 'Gato', 'Ave', 'Otro', ...this.pets.map(pet => pet.species)])];
  }

  ngOnInit(): void {
    this.loadPets();
  }

  ngOnDestroy(): void {
    this.clearPendingPhoto();
  }

  get filteredPets(): Pet[] {
    const query = this.searchTerm.trim().toLocaleLowerCase('es');
    return this.pets.filter(pet =>
      (!this.speciesFilter || pet.species === this.speciesFilter) &&
      (!query || `${pet.name} ${pet.species} ${pet.breed} ${pet.owner.fullName} ${pet.digitalId.code}`.toLocaleLowerCase('es').includes(query)));
  }

  get editingPet(): Pet | undefined {
    return this.pets.find(pet => pet.id === this.editingPetId);
  }

  loadPets(): void {
    this.petsApi.list().subscribe({
      next: pets => {
        this.pets = pets;
        this.loading = false;
        const editId = this.route.snapshot.queryParamMap.get('editar');
        const pet = editId ? pets.find(item => item.id === editId) : undefined;
        if (pet && !this.showForm) this.openEdit(pet);
      },
      error: (error: ApiError) => {
        this.errorMessage = error.message;
        this.loading = false;
      }
    });
  }

  openForm(): void {
    this.clearPendingPhoto();
    this.editingPetId = null;
    this.successMessage = '';
    this.errorMessage = '';
    const user = this.auth.currentUser;
    this.form.reset({
      name: '', species: '', breed: '', age: 0, sex: '',
      ownerName: this.auth.isClient ? user?.fullName ?? '' : '',
      ownerPhone: this.auth.isClient ? user?.phone ?? '' : '',
      ownerEmail: this.auth.isClient ? user?.email ?? '' : ''
    });
    this.showForm = true;
  }

  openEdit(pet: Pet): void {
    this.clearPendingPhoto();
    this.successMessage = '';
    this.errorMessage = '';
    this.editingPetId = pet.id;
    this.form.reset({
      name: pet.name, species: pet.species, breed: pet.breed, age: pet.age, sex: pet.sex,
      ownerName: pet.owner.fullName, ownerPhone: pet.owner.phone, ownerEmail: pet.owner.email
    });
    this.showForm = true;
  }

  updatePetPhoto(updated: Pet): void {
    this.pets = this.pets.map(pet => pet.id === updated.id ? updated : pet);
    if (this.dniPet?.id === updated.id) this.dniPet = updated;
    this.successMessage = `La fotografía de ${updated.name} se actualizó.`;
    this.errorMessage = '';
  }

  removePet(pet: Pet): void {
    if (this.deletingPet) return;
    this.errorMessage = '';
    this.petPendingDeletion = pet;
  }

  cancelRemovePet(): void {
    if (this.deletingPet) return;
    this.petPendingDeletion = null;
    this.errorMessage = '';
  }

  confirmRemovePet(): void {
    const pet = this.petPendingDeletion;
    if (!pet || this.deletingPet) return;
    this.errorMessage = '';
    this.deletingPet = true;
    this.petsApi.remove(pet.id).subscribe({
      next: () => {
        this.pets = this.pets.filter(item => item.id !== pet.id);
        this.successMessage = this.auth.isClient
          ? `${pet.name} fue eliminada de tu cuenta.`
          : `${pet.name} fue eliminada del sistema.`;
        this.petPendingDeletion = null;
        this.deletingPet = false;
      },
      error: (error: ApiError) => {
        this.errorMessage = error.message;
        this.deletingPet = false;
      }
    });
  }

  closeForm(): void {
    if (this.saving) return;
    this.showForm = false;
    this.editingPetId = null;
    this.clearPendingPhoto();
  }

  @HostListener('document:keydown.escape')
  closeOnEscape(): void {
    if (this.petPendingDeletion) this.cancelRemovePet();
    else if (this.showPhotoDeleteConfirmation) this.cancelPhotoDeleteConfirmation();
    else if (this.dniPet) this.closeDni();
    else if (this.showForm) this.closeForm();
  }

  invalid(field: string): boolean {
    const control = this.form.get(field);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  selectNewPetPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.stagePetPhoto(file);
  }

  selectEditPetPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.stagePetPhoto(file);
  }

  private stagePetPhoto(file: File): void {
    this.photoErrorMessage = '';
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      this.photoErrorMessage = 'Selecciona una imagen PNG, JPG o WebP.';
      return;
    }
    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      this.photoErrorMessage = 'La imagen debe tener contenido y pesar como máximo 5 MB.';
      return;
    }
    if (this.photoPreviewUrl) URL.revokeObjectURL(this.photoPreviewUrl);
    this.pendingPhoto = file;
    this.photoPreviewUrl = URL.createObjectURL(file);
    this.photoMarkedForDeletion = false;
  }

  openPhotoDeleteConfirmation(): void {
    if (this.saving) return;
    this.showPhotoDeleteConfirmation = true;
  }

  cancelPhotoDeleteConfirmation(): void {
    this.showPhotoDeleteConfirmation = false;
  }

  confirmPhotoDeletion(): void {
    if (this.saving) return;
    this.clearPendingPhoto();
    this.photoMarkedForDeletion = true;
    this.showPhotoDeleteConfirmation = false;
  }

  restorePhoto(): void {
    if (this.saving) return;
    this.photoMarkedForDeletion = false;
  }

  savePet(): void {
    this.errorMessage = '';
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue() as PetFormValue;
    this.saving = true;
    if (this.editingPetId) {
      const petId = this.editingPetId;
      const photoToSave = this.pendingPhoto;
      const shouldDeletePhoto = this.photoMarkedForDeletion && !!this.editingPet?.photoUrl;
      this.petsApi.update(petId, value).subscribe({
        next: updated => {
          if (photoToSave) {
            this.petsApi.uploadPhoto(petId, photoToSave).subscribe({
              next: withPhoto => this.completePetUpdate(withPhoto),
              error: (error: ApiError) => this.failPetPhotoUpdate(updated, 'guardar', error)
            });
          } else if (shouldDeletePhoto) {
            this.petsApi.deletePhoto(petId).subscribe({
              next: withoutPhoto => this.completePetUpdate(withoutPhoto),
              error: (error: ApiError) => this.failPetPhotoUpdate(updated, 'eliminar', error)
            });
          } else {
            this.completePetUpdate(updated);
          }
        },
        error: (error: ApiError) => { this.errorMessage = error.message; this.saving = false; }
      });
      return;
    }
    const photo = this.pendingPhoto;
    this.petsApi.create(value).subscribe({
      next: created => {
        if (!photo) {
          this.completePetCreation(created);
          return;
        }
        this.petsApi.uploadPhoto(created.id, photo).subscribe({
          next: withPhoto => this.completePetCreation(withPhoto),
          error: (error: ApiError) => this.completePetCreation(created, error)
        });
      },
      error: (error: ApiError) => { this.errorMessage = error.message; this.saving = false; }
    });
  }

  private completePetUpdate(pet: Pet): void {
    this.pets = this.pets.map(existing => existing.id === pet.id ? pet : existing);
    if (this.dniPet?.id === pet.id) this.dniPet = pet;
    this.successMessage = `Los datos de ${pet.name} se actualizaron correctamente.`;
    this.saving = false;
    this.closeForm();
  }

  private failPetPhotoUpdate(pet: Pet, action: 'guardar' | 'eliminar', error: ApiError): void {
    this.pets = this.pets.map(existing => existing.id === pet.id ? pet : existing);
    this.errorMessage = `Los datos de ${pet.name} se guardaron, pero no se pudo ${action} la fotografía. La fotografía anterior se conserva. ${error.message}`;
    this.saving = false;
  }

  private completePetCreation(pet: Pet, photoError?: ApiError): void {
    this.pets = [...this.pets.filter(existing => existing.id !== pet.id), pet]
      .sort((a, b) => a.name.localeCompare(b.name));
    this.successMessage = `${pet.name} quedó registrada correctamente.`;
    this.errorMessage = photoError
      ? `La mascota se registró, pero no se pudo guardar la fotografía: ${photoError.message}`
      : '';
    this.saving = false;
    this.closeForm();
    this.openDni(pet, true);
  }

  private clearPendingPhoto(): void {
    if (this.photoPreviewUrl) URL.revokeObjectURL(this.photoPreviewUrl);
    this.photoPreviewUrl = '';
    this.pendingPhoto = null;
    this.photoErrorMessage = '';
    this.photoMarkedForDeletion = false;
    this.showPhotoDeleteConfirmation = false;
  }

  openDni(pet: Pet, justIssued = false): void {
    this.dniPet = pet;
    this.dniJustIssued = justIssued;
  }

  closeDni(): void {
    this.dniPet = null;
    this.dniJustIssued = false;
  }

  printDni(): void {
    window.print();
  }
}
