import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { UserSession } from '../models/auth.models';
import { isTokenExpired } from '../utils/jwt';

const TOKEN_KEY = 'vetcare-jwt';
const USER_KEY = 'vetcare-user';

/**
 * Guarda la sesión solo mientras la pestaña esté abierta.
 * No depende de HttpClient, por eso los interceptores y guards pueden usarlo sin dependencias circulares.
 */
@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly userSubject: BehaviorSubject<UserSession | null>;
  readonly user$: Observable<UserSession | null>;

  constructor() {
    this.clearLegacySession();
    this.userSubject = new BehaviorSubject<UserSession | null>(this.readUser());
    this.user$ = this.userSubject.asObservable();
  }

  get token(): string | null {
    try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; }
  }

  get user(): UserSession | null {
    return this.userSubject.value;
  }

  /** Hay token vigente (no vencido) y datos de usuario. */
  isValid(): boolean {
    const token = this.token;
    return !!token && !!this.user && !isTokenExpired(token);
  }

  /** Hay un token guardado pero ya venció. */
  hasExpired(): boolean {
    const token = this.token;
    return !!token && isTokenExpired(token);
  }

  save(token: string, user: UserSession): void {
    try {
      sessionStorage.setItem(TOKEN_KEY, token);
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch { /* sin almacenamiento disponible: la sesión dura hasta recargar */ }
    this.userSubject.next(user);
  }

  clear(): void {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch { /* nada que limpiar */ }
    this.userSubject.next(null);
  }

  private readUser(): UserSession | null {
    try {
      const saved = sessionStorage.getItem(USER_KEY);
      return saved ? JSON.parse(saved) as UserSession : null;
    } catch { return null; }
  }

  private clearLegacySession(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch { /* nada que limpiar */ }
  }
}
