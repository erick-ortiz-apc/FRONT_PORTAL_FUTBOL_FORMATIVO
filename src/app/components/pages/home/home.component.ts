import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FilterComponent } from '../../shared/filter/filter.component';
import { PaginationComponent } from '../../shared/pagination/pagination.component';
import { PublicacionesService, FiltrosPublicaciones } from '../../../services/publicaciones.service';
import { Publication } from '../../../interfaces/auth.interface';
import { ClpFormatPipe } from '../../../pipes/clp-format-pipe';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css'],
  standalone: true,
  imports: [CommonModule, RouterModule, FilterComponent, PaginationComponent, ClpFormatPipe],
})
export class HomeComponent implements OnInit {
  escuelas: Publication[] = [];
  loading = true;
  error = '';
  showScrollTop = false;

  currentPage = 1;
  totalPages = 1;
  total = 0;
  readonly itemsPerPage = 9;

  filtrosActivos: FiltrosPublicaciones = { page: 1, limit: this.itemsPerPage };

  selectedEscuela: Publication | null = null;
  showModal = false;

  constructor(private publicacionesService: PublicacionesService) {}

  ngOnInit() {
    this.cargar();
  }

  private cargar() {
    this.loading = true;
    this.publicacionesService.getPublicas(this.filtrosActivos).subscribe({
      next: (res) => {
        this.escuelas   = res.data;
        this.total      = res.total;
        this.totalPages = res.totalPages;
        this.currentPage = res.page;
        this.loading    = false;
      },
      error: () => {
        this.error   = 'No se pudo cargar las escuelas';
        this.loading = false;
      },
    });
  }

  onFiltrosActualizados(event: Record<string, string>) {
    const region        = (event['region']        && event['region']        !== 'Todas') ? event['region']        : '';
    const commune       = (event['comuna']        && event['comuna']        !== 'Todas') ? event['comuna']        : '';
    const rango         = (event['edad']          && event['edad']          !== 'Todas') ? event['edad']          : '';
    const gender_target = (event['gender_target'] && event['gender_target'] !== 'Todos') ? event['gender_target'] : '';

    this.filtrosActivos = { page: 1, limit: this.itemsPerPage, region, commune, rango, gender_target };
    this.cargar();
  }

  onPageChange(page: number) {
    this.filtrosActivos = { ...this.filtrosActivos, page };
    this.cargar();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  openModal(escuela: Publication) {
    this.selectedEscuela = escuela;
    this.showModal = true;
    document.body.style.overflow = 'hidden';
    if (escuela.id) this.publicacionesService.registrarVista(escuela.id);
  }

  registrarContacto(tipo: 'telefono' | 'whatsapp' | 'email') {
    if (this.selectedEscuela?.id) {
      this.publicacionesService.registrarContacto(this.selectedEscuela.id, tipo);
    }
  }

  registrarClickRedSocial(code: 'instagram' | 'facebook' | 'whatsapp' | 'website') {
    if (this.selectedEscuela?.id) {
      this.publicacionesService.registrarClickRedSocial(this.selectedEscuela.id, code);
    }
  }

  closeModal() {
    this.showModal = false;
    this.selectedEscuela = null;
    document.body.style.overflow = '';
  }

  @HostListener('window:scroll')
  onScroll() {
    this.showScrollTop = window.scrollY > 300;
  }

  scrollTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  sortEdades(edades: string): string[] {
    return edades.split(',').sort((a, b) => {
      if (a === '18+') return 1;
      if (b === '18+') return -1;
      return Number(a) - Number(b);
    });
  }

  getSocialLabel(code: string): string {
    const map: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', whatsapp: 'WhatsApp', website: 'Sitio web' };
    return map[code] || code;
  }

  parseDias(dias: string): string[] {
    return dias.split(' | ').map(s => s.trim()).filter(Boolean);
  }
}
