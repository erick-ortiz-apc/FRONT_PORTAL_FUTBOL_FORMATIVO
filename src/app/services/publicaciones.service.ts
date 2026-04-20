import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Publication, Organization, Venue, Publisher } from '../interfaces/auth.interface';

export interface StatsDetalle {
  data: any[];
  total: number;
  page: number;
  limit: number;
}

export interface FiltrosPublicaciones {
  page?: number;
  limit?: number;
  region?: string;
  commune?: string;
  busqueda?: string;
  orden?: string;
  rango?: string;
  gender_target?: string;
}

export interface PaginatedResponse {
  data: Publication[];
  total: number;
  page: number;
  totalPages: number;
  limit: number;
}

@Injectable({ providedIn: 'root' })
export class PublicacionesService {
  private publicUrl    = `${environment.API_URL}/publicaciones`;
  private publisherUrl = `${environment.API_URL}/publisher`;

  constructor(private http: HttpClient) {}

  // ─── Public ───────────────────────────────────────────────────────────────

  getPublicas(filtros: FiltrosPublicaciones = {}) {
    const params: Record<string, string> = {};
    if (filtros.page)          params['page']          = String(filtros.page);
    if (filtros.limit)         params['limit']         = String(filtros.limit);
    if (filtros.region)        params['region']        = filtros.region;
    if (filtros.commune)       params['commune']       = filtros.commune;
    if (filtros.busqueda)      params['busqueda']      = filtros.busqueda;
    if (filtros.orden)         params['orden']         = filtros.orden;
    if (filtros.rango)         params['rango']         = filtros.rango;
    if (filtros.gender_target) params['gender_target'] = filtros.gender_target;
    return this.http.get<PaginatedResponse>(this.publicUrl, { params });
  }

  registrarVista(id: number) {
    this.http.post(`${this.publicUrl}/${id}/view`, {}).subscribe({ error: () => {} });
  }

  registrarContacto(id: number, tipo: 'telefono' | 'whatsapp' | 'email') {
    this.http.post(`${this.publicUrl}/${id}/contacto`, { tipo }).subscribe({ error: () => {} });
  }

  registrarClickRedSocial(id: number, code: 'instagram' | 'facebook' | 'whatsapp' | 'website') {
    this.http.post(`${this.publicUrl}/${id}/social-click`, { code }).subscribe({ error: () => {} });
  }

  // ─── Publisher profile ────────────────────────────────────────────────────

  getMiPerfil() {
    return this.http.get<Publisher>(`${this.publisherUrl}/perfil`);
  }

  editarPerfil(display_name: string) {
    return this.http.put<Publisher>(`${this.publisherUrl}/perfil`, { display_name });
  }

  // ─── Organization ─────────────────────────────────────────────────────────

  getOrganization() {
    return this.http.get<Organization | null>(`${this.publisherUrl}/organization`);
  }

  createOrganization(data: Organization) {
    return this.http.post<Organization>(`${this.publisherUrl}/organization`, data);
  }

  updateOrganization(id: number, data: Organization) {
    return this.http.put<Organization>(`${this.publisherUrl}/organization/${id}`, data);
  }

  // ─── Venue ────────────────────────────────────────────────────────────────

  getVenue() {
    return this.http.get<Venue | null>(`${this.publisherUrl}/venue`);
  }

  createVenue(data: Venue) {
    return this.http.post<Venue>(`${this.publisherUrl}/venue`, data);
  }

  updateVenue(id: number, data: Venue) {
    return this.http.put<Venue>(`${this.publisherUrl}/venue/${id}`, data);
  }

  // ─── Publication ──────────────────────────────────────────────────────────

  getMiPublicacion() {
    return this.http.get<Publication | null>(`${this.publisherUrl}/publicacion`);
  }

  crear(data: Partial<Publication>) {
    return this.http.post<Publication>(`${this.publisherUrl}/publicacion`, data);
  }

  editar(id: number, data: Partial<Publication>) {
    return this.http.put<Publication>(`${this.publisherUrl}/publicacion/${id}`, data);
  }

  eliminarPublicacion(id: number) {
    return this.http.delete(`${this.publisherUrl}/publicacion/${id}`);
  }

  cambiarEstado(id: number, status_code: string) {
    return this.http.patch<Publication>(`${this.publisherUrl}/publicacion/${id}/estado`, { status_code });
  }

  subirImagen(file: File) {
    const formData = new FormData();
    formData.append('imagen', file);
    return this.http.post<{ image_url: string }>(`${this.publisherUrl}/publicacion/imagen`, formData);
  }

  // ─── Stats ────────────────────────────────────────────────────────────────

  getStats() {
    return this.http.get<{
      vistas: number; contactos: number; redes: number;
      vistas30: number; contactos30: number; redes30: number;
      redes_por_tipo: Record<string, number>;
    }>(`${this.publisherUrl}/stats`);
  }

  getStatsDetalle(tipo: 'visualizaciones' | 'contactos' | 'redes_sociales', page = 1, limit = 5) {
    return this.http.get<StatsDetalle>(`${this.publisherUrl}/stats/${tipo}`, {
      params: { page: String(page), limit: String(limit) },
    });
  }

  getStatsTimeseries(days: number) {
    return this.http.get<{ date: string; vistas: number; contactos: number; redes: number }[]>(
      `${this.publisherUrl}/stats/timeseries`,
      { params: { days: String(days) } }
    );
  }
}
