import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Pet, PetFormValue } from '../models/clinic.models';
import { ApiService } from './api.service';
import { CrudService } from './crud.service';

@Injectable({ providedIn: 'root' })
export class PetsService extends CrudService<Pet, PetFormValue> {
  constructor(api: ApiService) { super(api, 'pets'); }

  getPhoto(id: string): Observable<Blob> {
    return this.api.getBlob(`/pets/${encodeURIComponent(id)}/photo`);
  }

  uploadPhoto(id: string, file: File): Observable<Pet> {
    return this.api.put<Pet>(`/pets/${encodeURIComponent(id)}/photo`, file);
  }

  deletePhoto(id: string): Observable<Pet> {
    return this.api.delete<Pet>(`/pets/${encodeURIComponent(id)}/photo`);
  }
}
