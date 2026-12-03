import { Component } from '@angular/core';
import { AbstractControl, FormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { ApiError } from '../../services/api-error';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const next = group.get('newPassword')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return next && confirm && next !== confirm ? { mismatch: true } : null;
}

@Component({
  selector: 'vc-profile',
  template: `
  <section class="page-title-row">
    <div>
      <div class="eyebrow">MI CUENTA</div>
      <h1>Configurar mi perfil</h1>
      <p class="muted">Actualiza tus datos de contacto y tu contraseña.</p>
    </div>
  </section>
  <div class="account-layout">
    <section class="content-card account-summary">
      <span class="account-avatar">{{ initials }}</span>
      <strong>{{ auth.currentUser?.fullName }}</strong>
      <span class="account-role">{{ auth.currentUser?.role }}</span>
      <small>{{ auth.currentUser?.email }}</small>
      <small *ngIf="auth.currentUser?.phone">{{ auth.currentUser?.phone }}</small>
    </section>
    <div class="account-forms">
      <section class="content-card account-card">
        <h2>Datos personales</h2>
        <div class="alert alert-success py-2" *ngIf="profileMessage" role="status">{{ profileMessage }}</div>
        <div class="alert alert-danger py-2" *ngIf="profileError" role="alert">{{ profileError }}</div>
        <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" novalidate>
          <div class="form-grid">
            <div class="field full-field">
              <label for="profileName">Nombre completo *</label>
              <input id="profileName" class="form-control" formControlName="fullName" autocomplete="name">
              <small class="field-error" *ngIf="profileInvalid('fullName')">Ingresa tu nombre completo.</small>
            </div>
            <div class="field">
              <label for="profileEmail">Correo electrónico *</label>
              <input id="profileEmail" class="form-control" type="email" formControlName="email" autocomplete="email">
              <small class="field-error" *ngIf="profileInvalid('email')">Revisa el formato del correo.</small>
            </div>
            <div class="field">
              <label for="profilePhone">Teléfono {{ auth.isClient ? '*' : '' }}</label>
              <input id="profilePhone" class="form-control" formControlName="phone" autocomplete="tel" placeholder="987 654 321">
              <small class="field-error" *ngIf="profileInvalid('phone')">Ingresa un teléfono válido.</small>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-light" (click)="resetProfile()" [disabled]="profileForm.pristine">Descartar cambios</button>
            <button type="submit" class="btn btn-primary-soft" [disabled]="busy">{{ busy ? 'Guardando…' : 'Guardar cambios' }}</button>
          </div>
        </form>
      </section>
      <section class="content-card account-card">
        <h2>Cambiar contraseña</h2>
        <div class="alert alert-success py-2" *ngIf="passwordMessage" role="status">{{ passwordMessage }}</div>
        <div class="alert alert-danger py-2" *ngIf="passwordError" role="alert">{{ passwordError }}</div>
        <form [formGroup]="passwordForm" (ngSubmit)="savePassword()" novalidate>
          <div class="form-grid">
            <div class="field full-field">
              <label for="currentPassword">Contraseña actual *</label>
              <input id="currentPassword" class="form-control" type="password" formControlName="currentPassword" autocomplete="current-password">
              <small class="field-error" *ngIf="passwordInvalid('currentPassword')">Escribe tu contraseña actual.</small>
            </div>
            <div class="field">
              <label for="newPassword">Nueva contraseña *</label>
              <input id="newPassword" class="form-control" type="password" formControlName="newPassword" autocomplete="new-password" placeholder="Mínimo 8 caracteres">
              <small class="field-error" *ngIf="passwordInvalid('newPassword')">Usa al menos 8 caracteres.</small>
            </div>
            <div class="field">
              <label for="confirmNewPassword">Confirmar nueva contraseña *</label>
              <input id="confirmNewPassword" class="form-control" type="password" formControlName="confirmPassword" autocomplete="new-password">
              <small class="field-error" *ngIf="passwordInvalid('confirmPassword') || (passwordForm.hasError('mismatch') && passwordForm.get('confirmPassword')?.touched)">Las contraseñas no coinciden.</small>
            </div>
          </div>
          <div class="modal-actions">
            <button type="submit" class="btn btn-primary-soft" [disabled]="busy">{{ busy ? 'Actualizando…' : 'Actualizar contraseña' }}</button>
          </div>
        </form>
      </section>
    </div>
  </div>`
})
export class ProfileComponent {
  profileMessage = '';
  profileError = '';
  passwordMessage = '';
  passwordError = '';
  busy = false;
  readonly profileForm = this.fb.nonNullable.group({
    fullName: [this.auth.currentUser?.fullName ?? '', [Validators.required, Validators.minLength(3)]],
    email: [this.auth.currentUser?.email ?? '', [Validators.required, Validators.email]],
    phone: [this.auth.currentUser?.phone ?? '', this.auth.isClient
      ? [Validators.required, Validators.pattern(/^[0-9+()\s-]{7,18}$/)]
      : [Validators.pattern(/^$|^[0-9+()\s-]{7,18}$/)]]
  });
  readonly passwordForm = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', Validators.required]
  }, { validators: passwordsMatch });

  constructor(private readonly fb: FormBuilder, readonly auth: AuthService) {}

  get initials(): string {
    return (this.auth.currentUser?.fullName ?? 'VC').split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('');
  }

  profileInvalid(field: string): boolean {
    const control = this.profileForm.get(field);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  passwordInvalid(field: string): boolean {
    const control = this.passwordForm.get(field);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  resetProfile(): void {
    const user = this.auth.currentUser;
    this.profileForm.reset({ fullName: user?.fullName ?? '', email: user?.email ?? '', phone: user?.phone ?? '' });
    this.profileMessage = '';
    this.profileError = '';
  }

  saveProfile(): void {
    this.profileMessage = '';
    this.profileError = '';
    if (this.profileForm.invalid) { this.profileForm.markAllAsTouched(); return; }
    this.busy = true;
    this.auth.updateProfile(this.profileForm.getRawValue()).subscribe({
      next: user => {
        this.profileForm.reset({ fullName: user.fullName, email: user.email, phone: user.phone });
        this.profileMessage = 'Tu perfil se actualizó correctamente.';
        this.busy = false;
      },
      error: (error: ApiError) => { this.profileError = error.message; this.busy = false; }
    });
  }

  savePassword(): void {
    this.passwordMessage = '';
    this.passwordError = '';
    if (this.passwordForm.invalid) { this.passwordForm.markAllAsTouched(); return; }
    const { currentPassword, newPassword } = this.passwordForm.getRawValue();
    this.busy = true;
    this.auth.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.passwordForm.reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
        this.passwordMessage = 'Tu contraseña se actualizó correctamente.';
        this.busy = false;
      },
      error: (error: ApiError) => { this.passwordError = error.message; this.busy = false; }
    });
  }
}
