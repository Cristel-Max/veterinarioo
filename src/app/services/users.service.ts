import { Injectable } from '@angular/core';
import { ManagedUser, UserFormValue } from '../models/auth.models';
import { ApiService } from './api.service';
import { CrudService } from './crud.service';

@Injectable({ providedIn: 'root' })
export class UsersService extends CrudService<ManagedUser, UserFormValue> {
  constructor(api: ApiService) { super(api, 'users'); }
}
