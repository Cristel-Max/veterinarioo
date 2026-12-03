import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { Subscription } from 'rxjs';
import { Pet } from '../models/clinic.models';
import { ApiError } from '../services/api-error';
import { PetsService } from '../services/pets.service';

@Component({
  selector: 'vc-pet-photo',
  styleUrls: ['./pet-photo.component.css'],
  template: `
    <div class="pet-photo-frame" [class.pet-photo-compact]="compact" [class.pet-photo-thumbnail]="thumbnail">
      <img *ngIf="photoUrl; else noPhoto" [src]="photoUrl" [alt]="'Fotografía de ' + pet.name">
      <ng-template #noPhoto>
        <div class="pet-photo-placeholder" role="img" [attr.aria-label]="'Sin fotografía para ' + pet.name"></div>
      </ng-template>
      <button *ngIf="allowUpload" type="button" class="pet-photo-change" [disabled]="uploading"
        [attr.aria-label]="'Cambiar fotografía de ' + pet.name" (click)="photoInput.click()">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>
      </button>
      <input #photoInput type="file" accept="image/png,image/jpeg,image/webp" hidden (change)="selectPhoto($event)">
      <span class="pet-photo-loading" *ngIf="uploading" role="status">Subiendo…</span>
    </div>
    <small class="pet-photo-error" *ngIf="errorMessage" role="alert">{{ errorMessage }}</small>
  `
})
export class PetPhotoComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) pet!: Pet;
  @Input() allowUpload = false;
  @Input() compact = false;
  @Input() thumbnail = false;
  @Output() photoChanged = new EventEmitter<Pet>();

  photoUrl = '';
  errorMessage = '';
  uploading = false;
  private objectUrl = '';
  private photoRequest: Subscription | null = null;

  constructor(private readonly petsApi: PetsService) {}

  ngOnChanges(): void {
    this.loadPhoto();
  }

  ngOnDestroy(): void {
    this.photoRequest?.unsubscribe();
    this.releasePhoto();
  }

  selectPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.errorMessage = '';
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      this.errorMessage = 'Selecciona una imagen PNG, JPG o WebP.';
      return;
    }
    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      this.errorMessage = 'La imagen debe tener contenido y pesar como máximo 5 MB.';
      return;
    }

    this.uploading = true;
    this.petsApi.uploadPhoto(this.pet.id, file).subscribe({
      next: updatedPet => {
        this.uploading = false;
        this.photoChanged.emit(updatedPet);
      },
      error: (error: ApiError) => {
        this.errorMessage = error.message;
        this.uploading = false;
      }
    });
  }

  private loadPhoto(): void {
    this.photoRequest?.unsubscribe();
    this.releasePhoto();
    this.errorMessage = '';
    if (!this.pet?.photoUrl) return;
    const petId = this.pet.id;
    this.photoRequest = this.petsApi.getPhoto(petId).subscribe({
      next: image => {
        if (this.pet.id !== petId) return;
        this.objectUrl = URL.createObjectURL(image);
        this.photoUrl = this.objectUrl;
      },
      error: (error: ApiError) => {
        if (this.pet.id === petId) this.errorMessage = error.message;
      }
    });
  }

  private releasePhoto(): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = '';
    this.photoUrl = '';
  }
}
