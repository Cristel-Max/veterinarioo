import { HttpErrorResponse } from '@angular/common/http';

/** Error de la API con mensaje legible para la persona usuaria. */
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = 'ApiError';
  }

  static from(error: unknown): ApiError {
    if (error instanceof ApiError) return error;
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return new ApiError('No se pudo conectar con el servidor. Verifica que la API esté encendida (npm run api).', 0, 'NETWORK');
      }
      const body = error.error as { message?: string; code?: string } | null;
      return new ApiError(body?.message ?? 'Ocurrió un error inesperado. Inténtalo de nuevo.', error.status, body?.code);
    }
    return new ApiError('Ocurrió un error inesperado. Inténtalo de nuevo.', 500);
  }
}
