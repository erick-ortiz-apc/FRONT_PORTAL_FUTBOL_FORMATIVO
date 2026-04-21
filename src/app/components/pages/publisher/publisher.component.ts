import { Component, OnInit, OnDestroy, AfterViewChecked, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { PublicacionesService, StatsDetalle } from '../../../services/publicaciones.service';
import { CatalogoService, Region, Commune, Age, Weekday, TimeSlot, OrgType } from '../../../services/catalogo.service';
import { Organization, Venue, Publication, Publisher } from '../../../interfaces/auth.interface';
import { ClpFormatPipe } from '../../../pipes/clp-format-pipe';
import { PaginationComponent } from '../../shared/pagination/pagination.component';
import Chart from 'chart.js/auto';

declare const google: any;

export interface ScheduleSlot {
  weekday_id: number;
  weekday_label: string;
  start_slot_label: string;
  end_slot_label: string;
}

const SOCIAL_CODES = ['instagram', 'facebook', 'whatsapp', 'website'];

@Component({
  selector: 'app-publisher',
  templateUrl: './publisher.component.html',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, ClpFormatPipe, PaginationComponent],
})
export class PublisherComponent implements OnInit, OnDestroy, AfterViewChecked {

  // ── Tab state ────────────────────────────────────────────────────────────────
  activeTab: 'org' | 'venue' | 'pub' | 'metrics' = 'org';

  // ── Data ─────────────────────────────────────────────────────────────────────
  perfil: Publisher | null = null;
  organization: Organization | null = null;
  venue: Venue | null = null;
  publication: Publication | null = null;
  stats: {
    vistas: number; contactos: number; redes: number;
    vistas30: number; contactos30: number; redes30: number;
    redes_por_tipo: Record<string, number>;
  } | null = null;

  // ── UI state ─────────────────────────────────────────────────────────────────
  loading = true;
  savingOrg = false;
  savingVenue = false;
  savingPub = false;
  error = '';
  success = '';
  editandoOrg = false;
  editandoVenue = false;
  editandoPub = false;
  editandoPerfil = false;
  savingPerfil = false;
  confirmandoEliminar = false;
  eliminando = false;
  imagenPreview: string | null = null;
  subiendoImagen = false;
  confirmGuardarAbierto = false;
  confirmVenueAbierto = false;

  // ── Stats detail ──────────────────────────────────────────────────────────────
  statsDetalle: { vistas: StatsDetalle | null; contactos: StatsDetalle | null; redes: StatsDetalle | null } = { vistas: null, contactos: null, redes: null };
  mostrandoDetalle: 'vistas' | 'contactos' | 'redes' | null = null;
  cargandoDetalle = false;
  pagesDetalle: { vistas: number; contactos: number; redes: number } = { vistas: 1, contactos: 1, redes: 1 };
  readonly itemsDetalle = 5;

  // ── Timeseries & charts ───────────────────────────────────────────────────────
  timeseries: { date: string; vistas: number; contactos: number; redes: number }[] = [];
  rangeDays: 7 | 30 | 90 = 7;
  cargandoTimeseries = false;

  @ViewChild('lineCanvas') lineCanvasRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('pieCanvas')  pieCanvasRef?:  ElementRef<HTMLCanvasElement>;
  private lineChart?: Chart;
  private pieChart?:  Chart;
  private chartsDirty = false;

  // ── Catalog data ──────────────────────────────────────────────────────────────
  orgTypes: OrgType[] = [];
  regiones: Region[] = [];
  comunasVenue: Commune[] = [];
  edades: Age[] = [];
  weekdays: Weekday[] = [];
  timeSlots: TimeSlot[] = [];
  timeSlotsGrouped: { hour: string; slots: string[] }[] = [];

  // ── Publication selections ────────────────────────────────────────────────────
  selectedAgeIds: number[] = [];
  schedule: ScheduleSlot[] = [];
  socialLinks: { code: string; link: string }[] = SOCIAL_CODES.map(c => ({ code: c, link: '' }));

  // ── Forms ─────────────────────────────────────────────────────────────────────
  orgForm!: FormGroup;
  venueForm!: FormGroup;
  pubForm!: FormGroup;
  perfilForm!: FormGroup;

  constructor(
    public authService: AuthService,
    private publicacionesService: PublicacionesService,
    private catalogo: CatalogoService,
    private fb: FormBuilder,
    private router: Router,
  ) {}

  ngOnInit() {
    // Cerrar iframe/prompt de GSI por si quedó vivo desde /login.
    // Sin esto, el iframe dispara postMessage huérfanos que rompen change detection.
    try { google?.accounts?.id?.cancel(); } catch { /* noop */ }
    this.initForms();
    this.loadCatalogs();
    this.loadData();
  }

  private initForms() {
    this.orgForm = this.fb.group({
      organization_type_id: [null, [Validators.required, Validators.min(1)]],
      name:          ['', [Validators.required, Validators.minLength(3)]],
      description:   [''],
      contact_phone: [''],
      contact_email: ['', Validators.email],
    });

    this.venueForm = this.fb.group({
      region_id:    [null, [Validators.required, Validators.min(1)]],
      commune_id:   [null, [Validators.required, Validators.min(1)]],
      name:         ['', Validators.required],
      address_line: [''],
      latitude:     [null],
      longitude:    [null],
    });

    this.pubForm = this.fb.group({
      title:         ['', [Validators.required, Validators.minLength(5)]],
      description:   ['', [Validators.required, Validators.minLength(20)]],
      contact_phone: [''],
      contact_email: ['', Validators.email],
      price_amount:  [null],
      gender_target: ['mixto'],
    });

    this.perfilForm = this.fb.group({
      display_name: ['', [Validators.required, Validators.minLength(2)]],
    });

    // Load communes on venue region change
    this.venueForm.get('region_id')!.valueChanges.subscribe((regionId: number) => {
      this.comunasVenue = [];
      this.venueForm.get('commune_id')!.setValue(null);
      if (regionId) {
        this.catalogo.getComunas(regionId).subscribe({ next: (data) => { this.comunasVenue = data; } });
      }
    });
  }

  private loadCatalogs() {
    this.catalogo.getOrgTypes().subscribe({ next: (d) => { this.orgTypes = d; } });
    this.catalogo.getRegiones().subscribe({ next: (d) => { this.regiones = d; } });
    this.catalogo.getEdades().subscribe({ next: (d) => { this.edades = d; } });
    this.catalogo.getWeekdays().subscribe({ next: (d) => { this.weekdays = d; } });
    this.catalogo.getTimeSlots().subscribe({
      next: (d) => {
        this.timeSlots = d;
        this.timeSlotsGrouped = this._groupTimeSlots(d);
      },
    });
  }

  private loadData() {
    this.loading = true;
    this.publicacionesService.getMiPerfil().subscribe({ next: (p) => { this.perfil = p; } });
    this.publicacionesService.getOrganization().subscribe({
      next: (org) => {
        this.organization = org;
        if (org) {
          this.orgForm.patchValue(org);
          this.publicacionesService.getVenue().subscribe({
            next: (v) => {
              this.venue = v;
              if (v) {
                if (v.region_id) {
                  this.catalogo.getComunas(v.region_id).subscribe({ next: (c) => { this.comunasVenue = c; } });
                }
                this.venueForm.patchValue(v);
              }
            },
          });
          this.publicacionesService.getMiPublicacion().subscribe({
            next: (pub) => {
              this.publication = pub;
              if (pub) {
                this.imagenPreview = pub.image_url ?? null;
                this.pubForm.patchValue({
                  title:         pub.title,
                  description:   pub.description,
                  contact_phone: pub.contact_phone,
                  contact_email: pub.contact_email,
                  price_amount:  pub.price_amount != null ? Math.trunc(Number(pub.price_amount)) : null,
                  gender_target: pub.gender_target || 'mixto',
                });
                this.selectedAgeIds = pub.publication_ages?.map(a => a.age_id) || [];
                this.schedule = pub.publication_time_slots?.map(ts => ({
                  weekday_id:       ts.weekday_id,
                  weekday_label:    ts.weekday_label || '',
                  start_slot_label: ts.start_slot_label,
                  end_slot_label:   ts.end_slot_label,
                })) || [];
                this.socialLinks = SOCIAL_CODES.map(c => ({
                  code: c,
                  link: pub.social_links?.find(s => s.code === c)?.link || '',
                }));
              }
              this.loading = false;
            },
            error: () => { this.loading = false; },
          });
        } else {
          this.loading = false;
        }
      },
      error: () => { this.loading = false; },
    });
  }

  // ── Tab navigation ────────────────────────────────────────────────────────────
  get tieneOrg(): boolean { return !!this.organization?.id; }
  get tieneSede(): boolean { return !!this.venue?.id; }
  get tienePublicacion(): boolean { return !!this.publication?.id; }

  get pubTabBloqueada(): boolean { return !this.tieneOrg || !this.tieneSede; }
  get metricsTabBloqueada(): boolean { return !this.tienePublicacion; }

  get pubTabTooltip(): string {
    if (!this.tieneOrg) return 'Primero crea tu Organización';
    if (!this.tieneSede) return 'Primero crea tu Sede';
    return '';
  }

  setTab(tab: 'org' | 'venue' | 'pub' | 'metrics') {
    if (tab === 'pub' && this.pubTabBloqueada) return;
    if (tab === 'metrics' && this.metricsTabBloqueada) return;
    this.activeTab = tab;
    this.clearMessages();
    if (tab === 'metrics') {
      this.loadStatsAndTimeseries();
      this.chartsDirty = true;
    }
  }

  // ── Metrics ───────────────────────────────────────────────────────────────────
  loadStatsAndTimeseries() {
    this.publicacionesService.getStats().subscribe({ next: (s) => this.stats = s, error: () => {} });
    this.loadTimeseries();
  }

  loadTimeseries() {
    this.cargandoTimeseries = true;
    this.publicacionesService.getStatsTimeseries(this.rangeDays).subscribe({
      next: (data) => {
        this.timeseries = data;
        this.cargandoTimeseries = false;
        this.chartsDirty = true;
      },
      error: () => { this.cargandoTimeseries = false; },
    });
  }

  setRange(days: 7 | 30 | 90) {
    if (this.rangeDays === days) return;
    this.rangeDays = days;
    this.loadTimeseries();
  }

  ngAfterViewChecked() {
    if (!this.chartsDirty || this.activeTab !== 'metrics') return;
    if (!this.lineCanvasRef || !this.pieCanvasRef) return;
    this.chartsDirty = false;
    this.renderLineChart();
    this.renderPieChart();
  }

  private renderLineChart() {
    if (!this.lineCanvasRef) return;
    const ctx = this.lineCanvasRef.nativeElement.getContext('2d');
    if (!ctx) return;
    this.lineChart?.destroy();

    const labels = this.timeseries.map(r => r.date.slice(5));
    const fmt = (arr: number[]) => arr;

    this.lineChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Vistas',
            data: fmt(this.timeseries.map(r => r.vistas)),
            borderColor: '#081f11',
            backgroundColor: 'rgba(8,31,17,0.08)',
            borderWidth: 2.5, tension: 0.35, fill: true, pointRadius: 3, pointHoverRadius: 5,
          },
          {
            label: 'Contactos',
            data: fmt(this.timeseries.map(r => r.contactos)),
            borderColor: '#c4f135',
            backgroundColor: 'rgba(196,241,53,0.15)',
            borderWidth: 2.5, tension: 0.35, fill: true, pointRadius: 3, pointHoverRadius: 5,
          },
          {
            label: 'Clics redes',
            data: fmt(this.timeseries.map(r => r.redes)),
            borderColor: '#1a7a3e',
            backgroundColor: 'rgba(26,122,62,0.08)',
            borderWidth: 2.5, tension: 0.35, fill: true, pointRadius: 3, pointHoverRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'bottom',
            labels: { boxWidth: 10, boxHeight: 10, padding: 16, font: { size: 12, family: 'DM Sans' }, color: '#374151' },
          },
          tooltip: {
            backgroundColor: '#081f11', titleColor: '#c4f135', bodyColor: '#fff',
            padding: 12, cornerRadius: 8, displayColors: true,
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#9ca3af', font: { size: 11 } } },
          y: { beginAtZero: true, grid: { color: '#f3f4f6' }, ticks: { color: '#9ca3af', precision: 0, font: { size: 11 } } },
        },
      },
    });
  }

  private renderPieChart() {
    if (!this.pieCanvasRef) return;
    const ctx = this.pieCanvasRef.nativeElement.getContext('2d');
    if (!ctx) return;
    this.pieChart?.destroy();

    const entries = this.getRedesBreakdownEntries();
    const palette: Record<string, string> = {
      instagram: '#E1306C',
      facebook:  '#1877F2',
      whatsapp:  '#25D366',
      website:   '#081f11',
    };

    this.pieChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: entries.map(e => this.getSocialLabel(e.code)),
        datasets: [{
          data: entries.map(e => e.total),
          backgroundColor: entries.map(e => palette[e.code] || '#9ca3af'),
          borderColor: '#fff',
          borderWidth: 3,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { boxWidth: 10, boxHeight: 10, padding: 14, font: { size: 12, family: 'DM Sans' }, color: '#374151' },
          },
          tooltip: {
            backgroundColor: '#081f11', titleColor: '#c4f135', bodyColor: '#fff',
            padding: 12, cornerRadius: 8,
          },
        },
      },
    });
  }

  ngOnDestroy() {
    this.lineChart?.destroy();
    this.pieChart?.destroy();
  }

  // ── Organization ──────────────────────────────────────────────────────────────
  editarOrg() { this.editandoOrg = true; this.clearMessages(); }
  cancelarOrg() { this.editandoOrg = false; if (this.organization) this.orgForm.patchValue(this.organization); }

  guardarOrg() {
    if (this.orgForm.invalid) { this.orgForm.markAllAsTouched(); return; }
    this.savingOrg = true;
    const data: Organization = { ...this.orgForm.value };
    const op = this.organization?.id
      ? this.publicacionesService.updateOrganization(this.organization.id, data)
      : this.publicacionesService.createOrganization(data);
    op.subscribe({
      next: (org) => {
        this.organization = org;
        this.editandoOrg = false;
        this.savingOrg = false;
        this.success = 'Organización guardada.';
      },
      error: (err) => { this.error = err.error?.message || 'Error al guardar'; this.savingOrg = false; },
    });
  }

  // ── Venue ──────────────────────────────────────────────────────────────────────
  editarVenue() { this.editandoVenue = true; this.clearMessages(); }
  cancelarVenue() { this.editandoVenue = false; if (this.venue) this.venueForm.patchValue(this.venue); }

  get venueEditRequiereRevision(): boolean {
    return this.tienePublicacion && this.publication?.status_code !== 'en_revision';
  }

  guardarVenue() {
    if (this.venueForm.invalid) { this.venueForm.markAllAsTouched(); return; }
    if (this.venue?.id && this.venueEditRequiereRevision) {
      this.confirmVenueAbierto = true;
      return;
    }
    this._submitVenue();
  }

  cancelarGuardarVenue() { this.confirmVenueAbierto = false; }

  confirmarGuardarVenue() {
    this.confirmVenueAbierto = false;
    this._submitVenue();
  }

  private _submitVenue() {
    this.savingVenue = true;
    const data: Venue = { ...this.venueForm.value };
    const wasEdit = !!this.venue?.id;
    const op = this.venue?.id
      ? this.publicacionesService.updateVenue(this.venue.id, data)
      : this.publicacionesService.createVenue(data);
    op.subscribe({
      next: (v) => {
        this.venue = v;
        this.editandoVenue = false;
        this.savingVenue = false;
        this.success = 'Sede guardada.';
        if (wasEdit && this.tienePublicacion) {
          this.publicacionesService.getMiPublicacion().subscribe({
            next: (pub) => { this.publication = pub; },
            error: () => {},
          });
        }
      },
      error: (err) => { this.error = err.error?.message || 'Error al guardar'; this.savingVenue = false; },
    });
  }

  // ── Publication ───────────────────────────────────────────────────────────────
  editarPub() { this.editandoPub = true; this.clearMessages(); this.confirmandoEliminar = false; }
  cancelarPub() { this.editandoPub = false; }

  get isEditingExistingPub(): boolean {
    return !!this.publication?.id;
  }

  isSlotIncomplete(i: number): boolean {
    const s = this.schedule[i];
    if (!s) return false;
    const touched = !!s.weekday_id || !!s.start_slot_label || !!s.end_slot_label;
    const complete = !!s.weekday_id && !!s.start_slot_label && !!s.end_slot_label;
    return touched && !complete;
  }

  guardarPub() {
    if (this.pubForm.invalid) { this.pubForm.markAllAsTouched(); return; }
    if (!this.organization?.id) { this.error = 'Primero completa los datos de tu organización'; return; }
    const hasIncomplete = this.schedule.some((_, i) => this.isSlotIncomplete(i));
    if (hasIncomplete) {
      this.error = 'Completa día, hora inicio y hora término en todos los horarios agregados, o elimina los vacíos.';
      return;
    }
    const hasDuplicates = this.schedule.some((_, i) => this.isDuplicateSlot(i));
    if (hasDuplicates) { this.error = 'Hay horarios duplicados. Corrige antes de guardar.'; return; }
    this.error = '';
    this.confirmGuardarAbierto = true;
  }

  cancelarGuardar() {
    this.confirmGuardarAbierto = false;
  }

  confirmarGuardar() {
    this.confirmGuardarAbierto = false;
    this._submitPub();
  }

  private _submitPub() {
    if (!this.organization?.id) return;
    this.savingPub = true;
    const data = {
      ...this.pubForm.value,
      organization_id: this.organization.id,
      venue_id: this.venue?.id || null,
      age_ids: this.selectedAgeIds,
      time_slots: this.schedule.filter(s => s.weekday_id && s.start_slot_label && s.end_slot_label),
      social_links: this.socialLinks.filter(s => s.link.trim()),
    };
    const op = this.publication?.id
      ? this.publicacionesService.editar(this.publication.id, data)
      : this.publicacionesService.crear(data);
    op.subscribe({
      next: (pub) => {
        this.publication = pub;
        this.editandoPub = false;
        this.savingPub = false;
        this.success = this.publication?.status_code === 'en_revision'
          ? 'Publicación guardada. Quedará visible una vez aprobada por el equipo.'
          : 'Publicación guardada.';
        this.publicacionesService.getStats().subscribe({ next: (s) => this.stats = s, error: () => {} });
      },
      error: (err) => { this.error = err.error?.message || 'Error al guardar'; this.savingPub = false; },
    });
  }

  cambiarEstado(statusCode: string) {
    if (!this.publication?.id) return;
    this.publicacionesService.cambiarEstado(this.publication.id, statusCode).subscribe({
      next: (pub) => { this.publication = pub; this.success = `Estado actualizado.`; },
      error: (err) => { this.error = err.error?.message || 'Error al cambiar estado'; },
    });
  }

  confirmarEliminar() { this.confirmandoEliminar = true; }
  cancelarEliminar()  { this.confirmandoEliminar = false; }

  eliminarPublicacion() {
    if (!this.publication?.id) return;
    this.eliminando = true;
    this.publicacionesService.eliminarPublicacion(this.publication.id).subscribe({
      next: () => {
        this.publication = null;
        this.stats = null;
        this.imagenPreview = null;
        this.editandoPub = false;
        this.eliminando = false;
        this.confirmandoEliminar = false;
        this.selectedAgeIds = [];
        this.schedule = [];
        this.socialLinks = SOCIAL_CODES.map(c => ({ code: c, link: '' }));
        this.success = 'Publicación eliminada.';
      },
      error: (err) => { this.error = err.error?.message || 'Error al eliminar'; this.eliminando = false; },
    });
  }

  // ── Ages ──────────────────────────────────────────────────────────────────────
  get todasEdadesSeleccionadas() { return this.selectedAgeIds.length === 0; }
  selectTodasEdades() { this.selectedAgeIds = []; }
  toggleAge(ageId: number) {
    const idx = this.selectedAgeIds.indexOf(ageId);
    if (idx > -1) this.selectedAgeIds.splice(idx, 1);
    else this.selectedAgeIds.push(ageId);
  }
  isAgeSelected(ageId: number) { return this.selectedAgeIds.includes(ageId); }

  // ── Schedule ──────────────────────────────────────────────────────────────────
  addScheduleSlot() {
    this.schedule.push({ weekday_id: 0, weekday_label: '', start_slot_label: '', end_slot_label: '' });
  }

  removeScheduleSlot(i: number) { 
    if (this.schedule.length > 1) this.schedule.splice(i, 1); 
  }

  setWeekday(i: number, weekdayId: number) {
    const wd = this.weekdays.find(w => w.id === weekdayId);
    this.schedule[i] = { ...this.schedule[i], weekday_id: weekdayId, weekday_label: wd?.label || '' };
  }

  setStartSlot(i: number, label: string) {
    const slot = this.schedule[i];
    this.schedule[i] = { ...slot, start_slot_label: label, end_slot_label: slot.end_slot_label <= label ? '' : slot.end_slot_label };
  }

  setEndSlot(i: number, label: string) {
    this.schedule[i] = { ...this.schedule[i], end_slot_label: label };
  }

  getAvailableEndSlots(i: number): TimeSlot[] {
    const start = this.schedule[i].start_slot_label;
    if (!start) return [];
    return this.timeSlots.filter(ts => ts.slot_label > start);
  }

  isDuplicateSlot(i: number): boolean {
    const s = this.schedule[i];
    if (!s.weekday_id || !s.start_slot_label || !s.end_slot_label) return false;
    return this.schedule.some((other, j) =>
      j !== i &&
      other.weekday_id === s.weekday_id &&
      other.start_slot_label === s.start_slot_label &&
      other.end_slot_label === s.end_slot_label
    );
  }

  getWeekdayValue(event: Event): number {
    return Number((event.target as HTMLSelectElement).value);
  }

  getSelectValue(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }

  // ── Social links ──────────────────────────────────────────────────────────────
  getSocialLink(code: string): string {
    return this.socialLinks.find(s => s.code === code)?.link || '';
  }

  setSocialLink(code: string, value: string) {
    const sl = this.socialLinks.find(s => s.code === code);
    if (sl) sl.link = value; else this.socialLinks.push({ code, link: value });
  }

  // ── Perfil ────────────────────────────────────────────────────────────────────
  iniciarEditarPerfil() {
    this.perfilForm.patchValue({ display_name: this.perfil?.display_name || this.authService.currentUser()?.display_name || '' });
    this.editandoPerfil = true;
  }

  cancelarPerfil() { this.editandoPerfil = false; }

  guardarPerfil() {
    if (this.perfilForm.invalid) { this.perfilForm.markAllAsTouched(); return; }
    this.savingPerfil = true;
    this.publicacionesService.editarPerfil(this.perfilForm.value.display_name).subscribe({
      next: (p) => {
        this.perfil = p;
        this.editandoPerfil = false;
        this.savingPerfil = false;
        this.success = 'Perfil actualizado.';
      },
      error: (err) => { this.error = err.error?.message || 'Error al guardar perfil'; this.savingPerfil = false; },
    });
  }

  // ── Stats detalle ─────────────────────────────────────────────────────────────
  verDetalle(tipo: 'vistas' | 'contactos' | 'redes') {
    if (this.mostrandoDetalle === tipo) { this.mostrandoDetalle = null; return; }
    this.mostrandoDetalle = tipo;
    this.pagesDetalle[tipo] = 1;
    this.cargarPaginaDetalle(tipo);
  }

  cambiarPaginaDetalle(page: number) {
    const tipo = this.mostrandoDetalle;
    if (!tipo) return;
    this.pagesDetalle[tipo] = page;
    this.cargarPaginaDetalle(tipo);
  }

  private cargarPaginaDetalle(tipo: 'vistas' | 'contactos' | 'redes') {
    this.cargandoDetalle = true;
    const endpoint = tipo === 'vistas' ? 'visualizaciones' : tipo === 'contactos' ? 'contactos' : 'redes_sociales';
    this.publicacionesService.getStatsDetalle(endpoint, this.pagesDetalle[tipo], this.itemsDetalle).subscribe({
      next: (data) => { this.statsDetalle[tipo] = data; this.cargandoDetalle = false; },
      error: () => { this.cargandoDetalle = false; },
    });
  }

  totalPagesDetalle(tipo: 'vistas' | 'contactos' | 'redes'): number {
    const d = this.statsDetalle[tipo];
    if (!d || !d.total) return 1;
    return Math.max(1, Math.ceil(d.total / this.itemsDetalle));
  }

  getRedesBreakdownEntries(): { code: string; total: number }[] {
    const map = this.stats?.redes_por_tipo || {};
    return Object.entries(map).map(([code, total]) => ({ code, total })).sort((a, b) => b.total - a.total);
  }

  // ── Imagen ────────────────────────────────────────────────────────────────────
  onImagenSeleccionada(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file || !this.publication?.id) return;
    this.subiendoImagen = true;
    this.publicacionesService.subirImagen(file).subscribe({
      next: (res) => {
        this.imagenPreview = res.image_url;
        if (this.publication) this.publication.image_url = res.image_url;
        this.subiendoImagen = false;
      },
      error: () => { this.error = 'No se pudo subir la imagen'; this.subiendoImagen = false; },
    });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────────
  sortAgesFromCsv(ages: string): string[] {
    return ages.split(',').map(a => a.trim()).filter(Boolean);
  }

  getStatusLabel(code?: string): string {
    const map: Record<string, string> = {
      en_revision: 'En revisión',
      activa: 'Activa',
      inactiva: 'Inactiva',
      rechazada: 'Rechazada',
    };
    return code ? (map[code] || code) : '—';
  }

  getStatusStyle(code?: string): string {
    if (code === 'activa') return 'background:rgba(196,241,53,0.15); color:#4d7a00;';
    if (code === 'en_revision') return 'background:rgba(245,158,11,0.12); color:#92400e;';
    if (code === 'rechazada') return 'background:rgba(239,68,68,0.1); color:#b91c1c;';
    return 'background:#f3f4f6; color:#6b7280;';
  }

  getSocialLabel(code: string): string {
    const map: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', whatsapp: 'WhatsApp', website: 'Sitio web' };
    return map[code] || code;
  }

  getSocialPlaceholder(code: string): string {
    const map: Record<string, string> = {
      instagram: 'https://instagram.com/tu_academia',
      facebook:  'https://facebook.com/tu_academia',
      whatsapp:  '+56912345678',
      website:   'https://tuacademia.cl',
    };
    return map[code] || '';
  }

  private _groupTimeSlots(slots: TimeSlot[]): { hour: string; slots: string[] }[] {
    const groups: Record<string, string[]> = {};
    for (const s of slots) {
      const hour = s.slot_label.split(':')[0] + ':00';
      if (!groups[hour]) groups[hour] = [];
      groups[hour].push(s.slot_label);
    }
    return Object.entries(groups).map(([hour, slts]) => ({ hour, slots: slts }));
  }

  private clearMessages() { this.error = ''; this.success = ''; }

  return() {
    this.router.navigate(['/']);
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/']);
  }

  get fo() { return this.orgForm.controls; }
  get fv() { return this.venueForm.controls; }
  get fp() { return this.pubForm.controls; }
}
