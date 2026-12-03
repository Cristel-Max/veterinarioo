import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { SiteContent, SiteContentState } from '../models/site-content.models';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class SiteContentService {
  constructor(private readonly api: ApiService) {}

  getPublished(): Observable<SiteContent> {
    return this.api.get<SiteContent>('/site-content');
  }

  getManageState(): Observable<SiteContentState> {
    return this.api.get<SiteContentState>('/site-content/manage');
  }

  getPreview(): Observable<SiteContent> {
    return this.api.get<SiteContent>('/site-content/preview');
  }

  saveDraft(content: SiteContent): Observable<SiteContentState> {
    return this.api.put<SiteContentState>('/site-content/draft', content);
  }

  publish(): Observable<SiteContentState> {
    return this.api.post<SiteContentState>('/site-content/publish', {});
  }

  uploadImage(file: File): Observable<{ url: string }> {
    return this.api.post<{ url: string }>('/site-content/media', file);
  }
}
