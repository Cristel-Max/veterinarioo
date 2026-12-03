import { Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { SessionStore } from '../services/session-store';

/** Evita que una persona con sesión activa vuelva a ver la pantalla de login. */
@Injectable({ providedIn: 'root' })
export class LoginGuard implements CanActivate {
  constructor(private readonly session: SessionStore, private readonly router: Router) {}

  canActivate(): boolean | UrlTree {
    return this.session.isValid() ? this.router.createUrlTree(['/app']) : true;
  }
}
