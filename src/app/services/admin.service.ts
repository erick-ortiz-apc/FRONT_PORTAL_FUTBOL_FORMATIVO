import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Publication } from '../interfaces/auth.interface';

export type PublicationStatusCode = 'en_revision' | 'activa' | 'rechazada' | 'inactiva';

export interface DashboardData {
  by_status: Record<PublicationStatusCode, number>;
  publishers_total: number;
  organizations_total: number;
  organizations_by_type: {
    escuelas: number;
    academias: number;
    clubes: number;
  };
  top_regions: { region: string; total: number }[];
  activity_7d: { new: number; approved: number; rejected: number };
}

export interface AdminPaginatedResponse {
  data: Publication[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly baseUrl = `${environment.API_URL}/admin`;

  constructor(private http: HttpClient) {}

  getDashboard(): Observable<DashboardData> {
    return this.http.get<DashboardData>(`${this.baseUrl}/dashboard`);
  }

  getPublicaciones(
    status: PublicationStatusCode,
    page: number,
    limit: number,
    busqueda?: string
  ): Observable<AdminPaginatedResponse> {
    const params: Record<string, string> = {
      status,
      page: String(page),
      limit: String(limit),
    };
    if (busqueda && busqueda.trim()) params['busqueda'] = busqueda.trim();
    return this.http.get<AdminPaginatedResponse>(`${this.baseUrl}/publicaciones`, { params });
  }

  getPublicacion(id: number): Observable<Publication> {
    return this.http.get<Publication>(`${this.baseUrl}/publicaciones/${id}`);
  }

  aprobar(id: number): Observable<Publication> {
    return this.http.patch<Publication>(`${this.baseUrl}/publicaciones/${id}/aprobar`, {});
  }

  rechazar(id: number, reviewNotes: string): Observable<Publication> {
    return this.http.patch<Publication>(`${this.baseUrl}/publicaciones/${id}/rechazar`, { review_notes: reviewNotes });
  }
}
