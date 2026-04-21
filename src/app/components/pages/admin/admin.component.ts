import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { AdminService, DashboardData, PublicationStatusCode } from '../../../services/admin.service';
import { PaginationComponent } from '../../shared/pagination/pagination.component';
import { ClpFormatPipe } from '../../../pipes/clp-format-pipe';
import { Admin, Publication } from '../../../interfaces/auth.interface';

declare const google: any;

type Tab = 'dashboard' | 'pendientes' | 'aprobadas' | 'rechazadas';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterModule, PaginationComponent, ClpFormatPipe],
  templateUrl: './admin.component.html',
})
export class AdminComponent implements OnInit {
  activeTab: Tab = 'dashboard';

  adminUser: Admin | null = null;
  dashboard: DashboardData | null = null;
  loadingDashboard = false;

  readonly statusByTab: Record<Exclude<Tab, 'dashboard'>, PublicationStatusCode> = {
    pendientes: 'en_revision',
    aprobadas: 'activa',
    rechazadas: 'rechazada',
  };

  publicaciones: Publication[] = [];
  total = 0;
  page = 1;
  readonly limit = 10;
  totalPages = 1;
  loadingList = false;
  busqueda = '';

  detalle: Publication | null = null;
  loadingDetalle = false;
  detalleAbierto = false;

  rechazoAbierto = false;
  rechazoForm: FormGroup;
  rechazando = false;
  pubARechazar: Publication | null = null;

  aprobando = false;

  constructor(
    private admin: AdminService,
    private auth: AuthService,
    private router: Router,
    private fb: FormBuilder,
  ) {
    this.rechazoForm = this.fb.group({
      review_notes: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(500)]],
    });
  }

  ngOnInit(): void {
    // Cerrar iframe/prompt de GSI por si quedó vivo desde /login.
    // Sin esto, el iframe dispara postMessage huérfanos que rompen change detection.
    try { google?.accounts?.id?.cancel(); } catch { /* noop */ }
    this.adminUser = this.auth.currentUser() as Admin | null;
    this.loadDashboard();
  }

  setTab(tab: Tab): void {
    console.log('Cambiando a pestaña:', tab);
    this.activeTab = tab;
    this.detalleAbierto = false;
    this.detalle = null;
    this.rechazoAbierto = false;
    this.pubARechazar = null;
    if (tab === 'dashboard') {
      this.loadDashboard();
    } else {
      this.page = 1;
      this.busqueda = '';
      this.loadList();
    }
  }

  private refreshDashboardCounters(): void {
    this.admin.getDashboard().subscribe({
      next: data => { this.dashboard = data; },
      error: () => {},
    });
  }

  loadDashboard(): void {
    this.loadingDashboard = true;
    this.admin.getDashboard().subscribe({
      next: data => { this.dashboard = data; this.loadingDashboard = false; },
      error: () => { this.loadingDashboard = false; },
    });
  }

  loadList(): void {
    if (this.activeTab === 'dashboard') return;
    const status = this.statusByTab[this.activeTab];
    this.loadingList = true;
    this.admin.getPublicaciones(status, this.page, this.limit, this.busqueda).subscribe({
      next: res => {
        this.publicaciones = res.data;
        this.total = res.total;
        this.totalPages = Math.max(1, res.totalPages);
        this.loadingList = false;
      },
      error: () => { this.loadingList = false; },
    });
  }

  cambiarPagina(p: number): void {
    this.page = p;
    this.loadList();
  }

  onBusquedaChange(): void {
    this.page = 1;
    this.loadList();
  }

  verDetalle(pub: Publication): void {
    if (!pub.id) return;
    this.detalleAbierto = true;
    this.loadingDetalle = true;
    this.detalle = null;
    this.admin.getPublicacion(pub.id).subscribe({
      next: data => { this.detalle = data; this.loadingDetalle = false; },
      error: () => { this.loadingDetalle = false; },
    });
  }

  cerrarDetalle(): void {
    this.detalleAbierto = false;
    this.detalle = null;
  }

  abrirRechazo(pub: Publication): void {
    this.pubARechazar = pub;
    this.rechazoForm.reset({ review_notes: '' });
    this.rechazoAbierto = true;
  }

  cerrarRechazo(): void {
    this.rechazoAbierto = false;
    this.pubARechazar = null;
  }

  confirmarRechazo(): void {
    if (this.rechazoForm.invalid || !this.pubARechazar?.id) return;
    this.rechazando = true;
    const notes = this.rechazoForm.value.review_notes as string;
    this.admin.rechazar(this.pubARechazar.id, notes).subscribe({
      next: () => {
        this.rechazando = false;
        this.rechazoAbierto = false;
        this.pubARechazar = null;
        this.loadList();
        this.refreshDashboardCounters();
        if (this.detalleAbierto) this.cerrarDetalle();
      },
      error: () => { this.rechazando = false; },
    });
  }

  aprobar(pub: Publication): void {
    if (!pub.id) return;
    this.aprobando = true;
    this.admin.aprobar(pub.id).subscribe({
      next: () => {
        this.aprobando = false;
        this.loadList();
        this.refreshDashboardCounters();
        if (this.detalleAbierto) this.cerrarDetalle();
      },
      error: () => { this.aprobando = false; },
    });
  }

  return() {
    this.router.navigate(['/']);
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  get rechazoNotesCount(): number {
    const val = this.rechazoForm.get('review_notes')?.value;
    return typeof val === 'string' ? val.length : 0;
  }

  statusBadgeColor(code: string | undefined): { bg: string; fg: string } {
    switch (code) {
      case 'en_revision': return { bg: '#fde68a', fg: '#78350f' };
      case 'activa':      return { bg: '#c4f135', fg: '#081f11' };
      case 'rechazada':   return { bg: '#fecaca', fg: '#7f1d1d' };
      case 'inactiva':
      default:            return { bg: '#e5e7eb', fg: '#374151' };
    }
  }

  statusLabel(code: string | undefined): string {
    switch (code) {
      case 'en_revision': return 'En revisión';
      case 'activa':      return 'Activa';
      case 'rechazada':   return 'Rechazada';
      case 'inactiva':    return 'Inactiva';
      default:            return code || '—';
    }
  }
}
