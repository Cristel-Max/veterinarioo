import { Injectable } from '@angular/core';
import { MedicalRecord, MedicalRecordFormValue } from '../models/clinic.models';
import { ApiService } from './api.service';
import { CrudService } from './crud.service';

@Injectable({ providedIn: 'root' })
export class RecordsService extends CrudService<MedicalRecord, MedicalRecordFormValue> {
  constructor(api: ApiService) { super(api, 'records'); }
}
