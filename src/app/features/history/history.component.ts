import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, Validators } from '@angular/forms';
import { MedicalRecord, MedicalRecordFormValue, Pet } from '../../models/clinic.models';
import { ApiError } from '../../services/api-error';
import { PetsService } from '../../services/pets.service';
import { RecordsService } from '../../services/records.service';
import { localDate } from '../../utils/dates';
import { AuthService } from '../../services/auth.service';

@Component({ template: `
  <section class="page-title-row">
    <div>
      <div class="eyebrow">SEGUIMIENTO</div>
      <h1>Historial médico</h1>
      <p class="muted">Consulta y registra las atenciones de cada paciente</p>
    </div>
  </section>
  <div class="alert alert-success py-2" *ngIf="successMessage" role="status">{{ successMessage }}</div>
  <div class="alert alert-warning py-2" *ngIf="errorMessage" role="alert">{{ errorMessage }}</div>
  <section class="content-card history-selector">
    <div class="field">
      <label for="historyPet">Selecciona una mascota</label>
      <select id="historyPet" class="form-select" [(ngModel)]="selectedPetId" (ngModelChange)="loadRecords()">
        <option value="">Elige un paciente</option>
        <option *ngFor="let pet of pets" [value]="pet.id">{{ pet.name }} · {{ pet.owner.fullName }}{{ pet.deletedAt ? ' · Eliminada' : '' }}</option>
      </select>
    </div>
    <div class="selected-pet" *ngIf="selectedPet as pet">
      <vc-pet-photo class="history-pet-photo" [pet]="pet" [thumbnail]="true"></vc-pet-photo>
      <div>
        <strong>{{ pet.name }}</strong>
        <span>
          {{ pet.species }} · {{ pet.breed || 'Raza no indicada' }} · {{ pet.age | petAge }}
        </span>
        <span class="dni-inline">DNI digital {{ pet.digitalId.code }}</span>
      </div>
      <div class="owner-mini">
        <small>RESPONSABLE</small>
        <strong>{{ pet.owner.fullName }}</strong>
        <span>{{ pet.owner.phone }}</span>
      </div>
    </div>
  </section>
  <div class="history-layout" *ngIf="selectedPet; else choosePet">
    <section class="content-card history-records">
      <div class="card-heading">
        <div>
          <h2>Atenciones anteriores</h2>
          <p>{{ records.length }} registros en su historial</p>
        </div>
      </div>
      <div class="record-list" *ngIf="records.length; else emptyRecords">
        <article class="record-item" *ngFor="let record of records">
          <div class="record-date">
            <span>CONSULTA</span>
            <strong>{{ record.date | date:'dd' }}</strong>
            <small>{{ record.date | date:'MMM yyyy' }}</small>
          </div>
          <div class="record-content">
            <div class="record-title">
              <h3>{{ record.reason }}</h3>
              <span>{{ record.date | date:'d MMMM yyyy' }}</span>
            </div><div class="record-detail">
              <strong>Diagnóstico</strong>
              <p>{{ record.diagnosis }}</p>
            </div>
            <div class="record-detail">
              <strong>Tratamiento</strong>
              <p>{{ record.treatment }}</p>
            </div>
            <small class="vet-name">Atendió: {{ record.veterinarian }}</small>
            <button type="button" class="action-link danger-link" *appHasRole="['Administrador']" (click)="removeRecord(record)">Eliminar registro</button>
          </div>
        </article>
      </div>
      <ng-template #emptyRecords>
        <div class="empty-state">
          Este paciente aún no tiene atenciones guardadas
        </div>
      </ng-template>
    </section>
    <ng-container *appHasRole="['Administrador', 'Veterinario']">
      <section class="content-card new-record-card" *ngIf="!selectedPet?.deletedAt">
        <div class="card-heading">
          <div>
            <h2>Registrar atención</h2>
            <p>Guarda el resultado de una consulta</p>
          </div>
        </div>
        <form [formGroup]="form" (ngSubmit)="saveRecord()" novalidate>
          <div class="field">
            <label for="recordDate">Fecha</label>
            <input id="recordDate" type="date" class="form-control" [max]="today" formControlName="date">
            <small class="field-error" *ngIf="invalid('date')">Selecciona una fecha válida</small>
          </div>
          <div class="field">
            <label for="recordReason">Motivo de consulta *</label>
            <input id="recordReason" class="form-control" formControlName="reason" placeholder="Ej. Control anual">
            <small class="field-error" *ngIf="invalid('reason')">Completa el motivo</small>
          </div>
          <div class="field">
            <label for="diagnosis">Diagnóstico *</label>
            <textarea id="diagnosis" class="form-control" rows="3" formControlName="diagnosis" placeholder="Hallazgos y evaluación"></textarea>
            <small class="field-error" *ngIf="invalid('diagnosis')">Completa el diagnóstico</small>
          </div>
          <div class="field">
            <label for="treatment">Tratamiento indicado *</label>
            <textarea id="treatment" class="form-control" rows="3" formControlName="treatment" placeholder="Medicamentos, cuidados o indicaciones"></textarea>
            <small class="field-error" *ngIf="invalid('treatment')">Completa el tratamiento</small>
          </div>
          <div class="field">
            <label for="veterinarian">Profesional responsable *</label>
            <input id="veterinarian" class="form-control" formControlName="veterinarian" placeholder="Nombre del veterinario">
            <small class="field-error" *ngIf="invalid('veterinarian')">Completa el nombre</small>
          </div>
          <button type="submit" class="btn btn-primary-soft w-100" [disabled]="saving">{{ saving ? 'Guardando…' : 'Guardar en el historial' }}</button>
        </form>
      </section>
      <div class="content-card empty-state" *ngIf="selectedPet?.deletedAt">Mascota eliminada: el historial se conserva en modo consulta.</div>
    </ng-container>
  </div>
  <div class="history-client-note" *ngIf="selectedPet && auth.isClient">
    La clínica registra los diagnósticos y tratamientos de tus mascotas. Aquí puedes consultar las atenciones guardadas
  </div>
  <ng-template #choosePet>
    <div class="content-card empty-state">{{ pets.length ? 'Selecciona una mascota para revisar sus atenciones.' : 'Aún no tienes mascotas. Registra una para consultar su historial.' }}</div>
    </ng-template>
` })
export class HistoryComponent implements OnInit {
  pets: Pet[] = [];
  records: MedicalRecord[] = [];
  selectedPetId = '';
  successMessage = '';
  errorMessage = '';
  saving = false;
  readonly today = localDate(new Date());
  readonly form = this.fb.group({
    date: [this.today, Validators.required],
    reason: ['', [Validators.required, Validators.minLength(3)]],
    diagnosis: ['', [Validators.required, Validators.minLength(3)]],
    treatment: ['', [Validators.required, Validators.minLength(3)]],
    veterinarian: [this.auth.isVet ? this.auth.currentUser?.fullName ?? '' : '', [Validators.required, Validators.minLength(3)]]
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly petsApi: PetsService,
    private readonly recordsApi: RecordsService,
    private readonly route: ActivatedRoute,
    readonly auth: AuthService) {}

  ngOnInit(): void {
    this.petsApi.list({ includeDeleted: 'true' }).subscribe({
      next: pets => {
        this.pets = pets;
        const requested = this.route.snapshot.queryParamMap.get('pet');
        if (requested && pets.some(pet => pet.id === requested)) {
          this.selectedPetId = requested;
          this.loadRecords();
        }
      },
      error: (error: ApiError) => { this.errorMessage = error.message; }
    });
  }

  get selectedPet(): Pet | undefined {
    return this.pets.find(pet => pet.id === this.selectedPetId);
  }

  invalid(field: string): boolean {
    const control = this.form.get(field);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  loadRecords(): void {
    this.successMessage = '';
    this.errorMessage = '';
    if (!this.selectedPetId) { this.records = []; return; }
    this.recordsApi.list({ petId: this.selectedPetId }).subscribe({
      next: records => { this.records = records; },
      error: (error: ApiError) => { this.errorMessage = error.message; }
    });
  }

  saveRecord(): void {
    this.errorMessage = '';
    if (this.form.invalid || !this.selectedPetId) { this.form.markAllAsTouched(); return; }
    const value = { ...this.form.getRawValue(), petId: this.selectedPetId } as MedicalRecordFormValue;
    this.saving = true;
    this.recordsApi.create(value).subscribe({
      next: () => {
        this.successMessage = `La atención de ${this.selectedPet?.name ?? 'la mascota'} se agregó al historial.`;
        this.saving = false;
        this.form.reset({ date: this.today, reason: '', diagnosis: '', treatment: '', veterinarian: this.auth.isVet ? this.auth.currentUser?.fullName ?? '' : '' });
        this.loadRecordsKeepingMessage();
      },
      error: (error: ApiError) => { this.errorMessage = error.message; this.saving = false; }
    });
  }

  removeRecord(record: MedicalRecord): void {
    if (!window.confirm('¿Eliminar este registro del historial? Esta acción no se puede deshacer.')) return;
    this.recordsApi.remove(record.id).subscribe({
      next: () => { this.records = this.records.filter(item => item.id !== record.id); },
      error: (error: ApiError) => { this.errorMessage = error.message; }
    });
  }

  private loadRecordsKeepingMessage(): void {
    this.recordsApi.list({ petId: this.selectedPetId }).subscribe({
      next: records => { this.records = records; },
      error: (error: ApiError) => { this.errorMessage = error.message; }
    });
  }
}
