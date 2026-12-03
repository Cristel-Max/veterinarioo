import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, CanActivateChild, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { SessionStore } from '../services/session-store';

/** Protege las rutas privadas: exige un JWT guardado y vigente. */
@Injectable({ providedIn: 'root' })
export class AuthGuard implements CanActivate, CanActivateChild {
  constructor(private readonly session: SessionStore, private readonly router: Router) {}

  canActivate(_route?: ActivatedRouteSnapshot, state?: RouterStateSnapshot): boolean | UrlTree {
    if (this.session.isValid()) return true;
    const expired = this.session.hasExpired();
    this.session.clear();
    const queryParams: Record<string, string> = {};
    if (state?.url && state.url !== '/app') queryParams['returnUrl'] = state.url;
    if (expired) queryParams['expired'] = '1';
    return this.router.createUrlTree(['/acceso'], { queryParams });
  }

  canActivateChild(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree {
    return this.canActivate(route, state);
  }
}
