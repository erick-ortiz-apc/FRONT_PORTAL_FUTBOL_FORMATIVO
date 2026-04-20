import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';

export interface Region   { id: number; name: string; }
export interface Commune  { id: number; name: string; }
export interface Age      { id: number; code: string; label: string; }
export interface Weekday  { id: number; code: string; label: string; }
export interface TimeSlot { id: number; slot_label: string; }
export interface OrgType  { id: number; code: string; label: string; }

@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private base = environment.API_URL;

  constructor(private http: HttpClient) {}

  getRegiones() {
    return this.http.get<Region[]>(`${this.base}/regiones`);
  }

  getComunas(regionId: number) {
    return this.http.get<Commune[]>(`${this.base}/comunas`, { params: { region_id: regionId } });
  }

  getEdades() {
    return this.http.get<Age[]>(`${this.base}/edades`);
  }

  getWeekdays() {
    return this.http.get<Weekday[]>(`${this.base}/weekdays`);
  }

  getTimeSlots() {
    return this.http.get<TimeSlot[]>(`${this.base}/time-slots`);
  }

  getOrgTypes() {
    return this.http.get<OrgType[]>(`${this.base}/org-types`);
  }
}
