import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, throwError } from 'rxjs';
import { ApiError } from '../services/api-error';
import { SessionStore } from '../services/session-store';

/**
 * Manejo global de errores HTTP:
 *  - 401 (token vencido o inválido): cierra la sesión y envía al login.
 *  - 403 al cargar datos: redirige a la página de acceso denegado.
 *  - Cualquier error se convierte en un ApiError con mensaje legible.
 */
@Injectable()
export class ErrorInterceptor implements HttpInterceptor {
  constructor(private readonly session: SessionStore, private readonly router: Router) {}

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    return next.handle(request).pipe(catchError((error: unknown) => {
      const apiError = ApiError.from(error);
      const isAuthCall = /\/auth\/(login|register)$/.test(request.url);
      if (apiError.status === 401 && !isAuthCall) {
        const returnUrl = this.router.url.startsWith('/app') ? this.router.url : undefined;
        this.session.clear();
        void this.router.navigate(['/acceso'], { queryParams: { expired: '1', returnUrl } });
      } else if (apiError.status === 403 && request.method === 'GET') {
        void this.router.navigate(['/app/acceso-denegado']);
      }
      return throwError(() => apiError);
    }));
  }
}
