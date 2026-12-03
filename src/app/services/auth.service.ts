import { Injectable } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { LoginResponse, ProfileData, RegistrationData, UserRole, UserSession } from '../models/auth.models';
import { ApiService } from './api.service';
import { SessionStore } from './session-store';

/** Autenticación contra la API REST: el login devuelve un JWT que se guarda en SessionStore. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  constructor(private readonly api: ApiService, private readonly session: SessionStore) {}

  get currentUser(): UserSession | null {
    return this.session.isValid() ? this.session.user : null;
  }
  get isAdmin(): boolean { return this.currentUser?.role === 'Administrador'; }
  get isVet(): boolean { return this.currentUser?.role === 'Veterinario'; }
  get isClient(): boolean { return this.currentUser?.role === 'Cliente'; }
  /** Personal de la clínica: administrador o veterinario. */
  get isStaff(): boolean { return this.isAdmin || this.isVet; }

  isAuthenticated(): boolean { return this.session.isValid(); }

  hasRole(...roles: UserRole[]): boolean {
    const user = this.currentUser;
    return !!user && roles.includes(user.role);
  }

  login(email: string, password: string): Observable<UserSession> {
    return this.api.post<LoginResponse>('/auth/login', { email, password }).pipe(this.storeSession());
  }

  register(data: RegistrationData): Observable<UserSession> {
    return this.api.post<LoginResponse>('/auth/register', data).pipe(this.storeSession());
  }

  updateProfile(data: ProfileData): Observable<UserSession> {
    return this.api.put<LoginResponse>('/auth/me', data).pipe(this.storeSession());
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.api.put<void>('/auth/password', { currentPassword, newPassword });
  }

  logout(): void {
    this.session.clear();
  }

  private storeSession() {
    return (source: Observable<LoginResponse>): Observable<UserSession> => source.pipe(
      tap(response => this.session.save(response.token, response.user)),
      map(response => response.user)
    );
  }
}
