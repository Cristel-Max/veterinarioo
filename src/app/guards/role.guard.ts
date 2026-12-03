import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, CanMatch, Route, Router, UrlTree } from '@angular/router';
import { UserRole } from '../models/auth.models';
import { SessionStore } from '../services/session-store';

/**
 * Autorización por rol. Los roles permitidos se declaran en la ruta: data: { roles: ['Administrador'] }.
 *  - canActivate: si el rol no está permitido, redirige a /app/acceso-denegado.
 *  - canMatch: decide qué componente se carga para cada rol (panel de administrador, veterinario o cliente).
 */
@Injectable({ providedIn: 'root' })
export class RoleGuard implements CanActivate, CanMatch {
  constructor(private readonly session: SessionStore, private readonly router: Router) {}

  canActivate(route: ActivatedRouteSnapshot): boolean | UrlTree {
    return this.allows(route.data['roles'] as UserRole[] | undefined) || this.router.createUrlTree(['/app/acceso-denegado']);
  }

  canMatch(route: Route): boolean {
    return this.allows(route.data?.['roles'] as UserRole[] | undefined);
  }

  private allows(roles?: UserRole[]): boolean {
    const user = this.session.user;
    return !roles?.length || (!!user && roles.includes(user.role));
  }
}
