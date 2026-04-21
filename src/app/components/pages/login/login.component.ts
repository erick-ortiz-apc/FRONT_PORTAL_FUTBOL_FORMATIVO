import { Component, AfterViewInit, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../services/auth.service';
import { LoginResponse } from '../../../interfaces/auth.interface';

declare const google: any;

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  standalone: true,
  imports: [CommonModule, RouterModule],
})
export class LoginComponent implements AfterViewInit {
  @ViewChild('googleBtn') googleBtnRef!: ElementRef<HTMLDivElement>;

  error = '';

  constructor(
    private authService: AuthService,
    private http: HttpClient,
    private router: Router
  ) {}

  ngAfterViewInit() {
    google.accounts.id.initialize({
      client_id: environment.googleClientId,
      use_fedcm_for_prompt: true,
      itp_support: true,
      callback: (response: { credential: string }) => {
        // Cerrar iframe/prompt de GSI antes de navegar — evita postMessage huérfanos
        // que disparan el warning COOP y bloquean la navegación Angular.
        google.accounts.id.cancel();
        this.http
          .post<LoginResponse>(`${environment.API_URL}/auth/google`, { idToken: response.credential })
          .pipe(
            tap(res => {
              const user = res.rol === 'admin' ? res.admin : res.publisher;
              if (!user) return;
              localStorage.setItem('pd_token', res.token);
              localStorage.setItem('pd_user', JSON.stringify(user));
              localStorage.setItem('pd_rol', res.rol);
              this.authService.currentUser.set(user);
              this.authService.currentRol.set(res.rol);
            })
          )
          .subscribe({
            next: (res) => {
              this.router.navigate([res.rol === 'admin' ? '/admin' : '/publisher']);
            },
            error: (err) => {
              this.error = err.error?.message || 'Error al conectar con el servidor';
            },
          });
      },
    });

    google.accounts.id.renderButton(this.googleBtnRef.nativeElement, {
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      locale: 'es_CL',
      width: 320,
    });
  }
}
