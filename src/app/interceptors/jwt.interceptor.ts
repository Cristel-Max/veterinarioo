import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../services/api.service';
import { SessionStore } from '../services/session-store';

/** Agrega automáticamente "Authorization: Bearer <token>" a cada petición hacia la API. */
@Injectable()
export class JwtInterceptor implements HttpInterceptor {
  constructor(private readonly session: SessionStore, @Inject(API_URL) private readonly apiUrl: string) {}

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const token = this.session.token;
    const isPublic = /\/auth\/(login|register)$/.test(request.url);
    if (!token || isPublic || !request.url.startsWith(this.apiUrl)) return next.handle(request);
    return next.handle(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
  }
}
