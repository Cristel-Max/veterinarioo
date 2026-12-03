import { Component, HostListener, OnInit } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ManagedUser, UserFormValue, UserRole } from '../../models/auth.models';
import { ApiError } from '../../services/api-error';
import { AuthService } from '../../services/auth.service';
import { UsersService } from '../../services/users.service';

/** Gestión de usuarios (solo administrador): listar, crear, editar y eliminar cuentas. */
@Component({
  selector: 'vc-users',
  template: `
  <section class="page-title-row">
    <div>
      <div class="eyebrow">ADMINISTRACIÓN</div>
      <h1>Usuarios del sistema</h1>
      <p class="muted">Crea cuentas y asigna roles: administrador, veterinario o cliente.</p>
    </div>
    <button class="btn btn-primary-soft" (click)="openForm()">+ Nuevo usuario</button>
  </section>
  <div class="alert alert-success py-2" *ngIf="successMessage" role="status">{{ successMessage }}</div>
  <div class="alert alert-warning py-2" *ngIf="errorMessage" role="alert">{{ errorMessage }}</div>
  <section class="content-card">
    <div class="toolbar">
      <div class="search-wrap">
        <span>⌕</span>
        <input class="form-control" type="search" placeholder="Buscar por nombre, correo o rol..." [(ngModel)]="searchTerm" aria-label="Buscar usuarios">
      </div>
      <select class="form-select filter-select" [(ngModel)]="roleFilter" aria-label="Filtrar por rol">
        <option value="Todos">Todos los roles</option>
        <option *ngFor="let role of roles" [value]="role">{{ role }}</option>
      </select>
      <span class="count-label">{{ filteredUsers.length }} usuarios</span>
    </div>
    <div class="table-responsive" *ngIf="filteredUsers.length; else noUsers">
      <table class="table align-middle pet-table">
        <thead>
          <tr><th>USUARIO</th><th>CONTACTO</th><th>ROL</th><th>CREADO</th><th><span class="visually-hidden">Acciones</span></th></tr>
        </thead>
        <tbody>
          <tr *ngFor="let user of filteredUsers">
            <td>
              <div class="pet-cell">
                <span class="pet-avatar">{{ initials(user.fullName) }}</span>
                <span><strong>{{ user.fullName }}</strong><small *ngIf="user.id === auth.currentUser?.id">Tú</small></span>
              </div>
            </td>
            <td data-label="Contacto">
              <strong>{{ user.email }}</strong>
              <small class="table-sub">{{ user.phone || 'Sin teléfono' }}</small>
            </td>
            <td data-label="Rol"><span class="role-badge" [ngClass]="roleClass(user.role)">{{ user.role }}</span></td>
            <td data-label="Creado">{{ user.createdAt | date:'dd/MM/yyyy' }}</td>
            <td>
              <div class="row-actions">
                <button type="button" class="action-link" (click)="openEdit(user)" [attr.aria-label]="'Editar a ' + user.fullName">Editar</button>
                <button type="button" class="action-link danger-link" *ngIf="user.id !== auth.currentUser?.id" (click)="removeUser(user)" [attr.aria-label]="'Eliminar a ' + user.fullName">Eliminar</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <ng-template #noUsers>
      <div class="empty-state">{{ loading ? 'Cargando usuarios…' : 'No encontramos usuarios con esos filtros.' }}</div>
    </ng-template>
  </section>
  <div class="modal-backdrop-custom" *ngIf="showForm" (click)="closeForm()">
    <section class="form-modal" role="dialog" aria-modal="true" aria-labelledby="user-form-title" (click)="$event.stopPropagation()">
      <div class="modal-heading">
        <div>
          <div class="eyebrow">{{ editingId ? 'EDITAR USUARIO' : 'NUEVO USUARIO' }}</div>
          <h2 id="user-form-title">{{ editingId ? 'Editar usuario' : 'Crear usuario' }}</h2>
          <p>{{ editingId ? 'Deja la contraseña vacía para conservar la actual.' : 'La persona podrá iniciar sesión con estos datos.' }}</p>
        </div>
        <button class="icon-button" (click)="closeForm()" aria-label="Cerrar">x</button>
      </div>
      <div class="alert alert-warning py-2" *ngIf="formError" role="alert">{{ formError }}</div>
      <form [formGroup]="form" (ngSubmit)="saveUser()" novalidate>
        <div class="form-grid">
          <div class="field full-field">
            <label for="userName">Nombre completo *</label>
            <input id="userName" class="form-control" formControlName="fullName">
            <small class="field-error" *ngIf="invalid('fullName')">Ingresa al menos 3 caracteres.</small>
          </div>
          <div class="field">
            <label for="userEmail">Correo electrónico *</label>
            <input id="userEmail" class="form-control" type="email" formControlName="email">
            <small class="field-error" *ngIf="invalid('email')">Revisa el formato del correo.</small>
          </div>
          <div class="field">
            <label for="userPhone">Teléfono</label>
            <input id="userPhone" class="form-control" formControlName="phone" placeholder="987 654 321">
            <small class="field-error" *ngIf="invalid('phone')">Ingresa un teléfono válido.</small>
          </div>
          <div class="field">
            <label for="userRole">Rol *</label>
            <select id="userRole" class="form-select" formControlName="role">
              <option *ngFor="let role of roles" [value]="role">{{ role }}</option>
            </select>
          </div>
          <div class="field">
            <label for="userPassword">Contraseña {{ editingId ? '(opcional)' : '*' }}</label>
            <input id="userPassword" class="form-control" type="password" formControlName="password" autocomplete="new-password" placeholder="Mínimo 8 caracteres">
            <small class="field-error" *ngIf="invalid('password')">Usa al menos 8 caracteres.</small>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-light" (click)="closeForm()">Cancelar</button>
          <button class="btn btn-primary-soft" type="submit" [disabled]="saving">{{ saving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Crear usuario' }}</button>
        </div>
      </form>
    </section>
  </div>`
})
export class UsersComponent implements OnInit {
  readonly roles: UserRole[] = ['Administrador', 'Veterinario', 'Cliente'];
  users: ManagedUser[] = [];
  searchTerm = '';
  roleFilter = 'Todos';
  loading = true;
  saving = false;
  showForm = false;
  editingId: string | null = null;
  successMessage = '';
  errorMessage = '';
  formError = '';
  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', Validators.pattern(/^$|^[0-9+()\s-]{7,18}$/)],
    role: ['Cliente' as UserRole, Validators.required],
    password: ['', Validators.minLength(8)]
  });

  constructor(private readonly fb: FormBuilder, private readonly usersApi: UsersService, readonly auth: AuthService) {}

  ngOnInit(): void {
    this.usersApi.list().subscribe({
      next: users => { this.users = users; this.loading = false; },
      error: (error: ApiError) => { this.errorMessage = error.message; this.loading = false; }
    });
  }

  get filteredUsers(): ManagedUser[] {
    const query = this.searchTerm.trim().toLocaleLowerCase('es');
    return this.users.filter(user =>
      (this.roleFilter === 'Todos' || user.role === this.roleFilter) &&
      `${user.fullName} ${user.email} ${user.role}`.toLocaleLowerCase('es').includes(query));
  }

  initials(name: string): string {
    return name.split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('');
  }

  roleClass(role: UserRole): string {
    return { Administrador: 'role-admin', Veterinario: 'role-vet', Cliente: 'role-client' }[role];
  }

  invalid(field: string): boolean {
    const control = this.form.get(field);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  openForm(): void {
    this.editingId = null;
    this.successMessage = '';
    this.formError = '';
    this.form.reset({ fullName: '', email: '', phone: '', role: 'Cliente', password: '' });
    this.form.controls.password.setValidators([Validators.required, Validators.minLength(8)]);
    this.form.controls.password.updateValueAndValidity();
    this.showForm = true;
  }

  openEdit(user: ManagedUser): void {
    this.editingId = user.id;
    this.successMessage = '';
    this.formError = '';
    this.form.reset({ fullName: user.fullName, email: user.email, phone: user.phone, role: user.role, password: '' });
    this.form.controls.password.setValidators([Validators.minLength(8)]);
    this.form.controls.password.updateValueAndValidity();
    this.showForm = true;
  }

  closeForm(): void {
    this.showForm = false;
    this.editingId = null;
  }

  @HostListener('document:keydown.escape')
  closeOnEscape(): void {
    if (this.showForm) this.closeForm();
  }

  saveUser(): void {
    this.formError = '';
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const value = this.form.getRawValue() as UserFormValue;
    this.saving = true;
    const request = this.editingId ? this.usersApi.update(this.editingId, value) : this.usersApi.create(value);
    request.subscribe({
      next: saved => {
        this.users = this.editingId
          ? this.users.map(user => user.id === saved.id ? saved : user)
          : [...this.users, saved];
        this.users = [...this.users].sort((a, b) => a.fullName.localeCompare(b.fullName));
        this.successMessage = this.editingId ? `Los datos de ${saved.fullName} se actualizaron.` : `${saved.fullName} ya puede iniciar sesión como ${saved.role}.`;
        this.saving = false;
        this.closeForm();
      },
      error: (error: ApiError) => { this.formError = error.message; this.saving = false; }
    });
  }

  removeUser(user: ManagedUser): void {
    if (!window.confirm(`¿Eliminar la cuenta de ${user.fullName}? Esta acción no se puede deshacer.`)) return;
    this.errorMessage = '';
    this.usersApi.remove(user.id).subscribe({
      next: () => {
        this.users = this.users.filter(item => item.id !== user.id);
        this.successMessage = `La cuenta de ${user.fullName} fue eliminada.`;
      },
      error: (error: ApiError) => { this.errorMessage = error.message; }
    });
  }
}
