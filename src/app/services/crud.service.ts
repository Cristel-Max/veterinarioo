import { Observable } from 'rxjs';
import { ApiService, QueryParams } from './api.service';

/** Clase base con las cuatro operaciones REST (GET, POST, PUT, DELETE) de un recurso. */
export abstract class CrudService<T, F> {
  protected constructor(protected readonly api: ApiService, private readonly resource: string) {}

  list(params?: QueryParams): Observable<T[]> {
    return this.api.get<T[]>(`/${this.resource}`, params);
  }

  get(id: string): Observable<T> {
    return this.api.get<T>(`/${this.resource}/${encodeURIComponent(id)}`);
  }

  create(body: F): Observable<T> {
    return this.api.post<T>(`/${this.resource}`, body);
  }

  update(id: string, body: Partial<F>): Observable<T> {
    return this.api.put<T>(`/${this.resource}/${encodeURIComponent(id)}`, body);
  }

  remove(id: string): Observable<void> {
    return this.api.delete(`/${this.resource}/${encodeURIComponent(id)}`);
  }
}
