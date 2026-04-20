import { CommonModule } from '@angular/common';
import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { CatalogoService, Region, Commune, Age } from '../../../services/catalogo.service';

@Component({
  selector: 'app-filter',
  templateUrl: './filter.component.html',
  styleUrls: ['./filter.component.css'],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
})
export class FilterComponent implements OnInit {
  regiones: Region[] = [];
  comunas: Commune[] = [];
  edades: Age[] = [];

  formFiltros!: FormGroup;
  @Output() filtrosCambiaron = new EventEmitter<any>();

  constructor(private fb: FormBuilder, private catalogo: CatalogoService) {}

  ngOnInit(): void {
    this.formFiltros = this.fb.group({
      edad:          ['Todas'],
      region:        ['Todas'],
      comuna:        ['Todas'],
      gender_target: ['Todos'],
    });

    this.catalogo.getRegiones().subscribe({ next: (data) => { this.regiones = data; } });
    this.catalogo.getEdades().subscribe({ next: (data) => { this.edades = data; } });

    this.formFiltros.get('region')!.valueChanges.subscribe((name: string) => {
      this.comunas = [];
      this.formFiltros.get('comuna')!.setValue('Todas', { emitEvent: false });
      if (name && name !== 'Todas') {
        const region = this.regiones.find(r => r.name === name);
        if (region) {
          this.catalogo.getComunas(region.id).subscribe({ next: (data) => { this.comunas = data; } });
        }
      }
    });

    this.formFiltros.valueChanges.subscribe((filtros: Record<string, string>) => {
      this.filtrosCambiaron.emit(filtros);
    });
  }

  resetFiltros(): void {
    this.formFiltros.reset({ edad: 'Todas', region: 'Todas', comuna: 'Todas', gender_target: 'Todos' });
    this.comunas = [];
  }
}
