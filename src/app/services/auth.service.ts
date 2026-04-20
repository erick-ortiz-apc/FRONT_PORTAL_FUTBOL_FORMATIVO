import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { Admin, LoginResponse, Publisher, Rol } from '../interfaces/auth.interface';

declare const google: any;

const TOKEN_KEY = 'pd_token';
const USER_KEY = 'pd_user';
const ROL_KEY = 'pd_rol';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly baseUrl = `${environment.API_URL}/auth`;

  currentUser = signal<Publisher | Admin | null>(this.loadUser());
  currentRol = signal<Rol | null>(this.loadRol());

  constructor(private http: HttpClient) {}

  loginWithGoogle(): Observable<LoginResponse> {
    return new Observable(observer => {
      google.accounts.id.initialize({
        client_id: environment.googleClientId,
        callback: (response: { credential: string }) => {
          this.http
            .post<LoginResponse>(`${this.baseUrl}/google`, { idToken: response.credential })
            .pipe(tap(res => this.storeSession(res)))
            .subscribe({
              next: res => { observer.next(res); observer.complete(); },
              error: err => observer.error(err),
            });
        },
      });
      google.accounts.id.prompt((notification: any) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          google.accounts.id.prompt();
        }
      });
    });
  }

  loginWithGoogleButton(element: HTMLElement, onSuccess?: (res: LoginResponse) => void, onError?: (err: unknown) => void): void {
    google.accounts.id.initialize({
      client_id: environment.googleClientId,
      callback: (response: { credential: string }) => {
        this.http
          .post<LoginResponse>(`${this.baseUrl}/google`, { idToken: response.credential })
          .pipe(tap(res => this.storeSession(res)))
          .subscribe({
            next: res => onSuccess?.(res),
            error: err => onError?.(err),
          });
      },
    });
    google.accounts.id.renderButton(element, {
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      locale: 'es',
      width: element.offsetWidth || 320,
    });
  }

  logout() {
    if (typeof google !== 'undefined') {
      google.accounts.id.disableAutoSelect();
    }
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(ROL_KEY);
    this.currentUser.set(null);
    this.currentRol.set(null);
  }

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  isAdmin(): boolean {
    return this.currentRol() === 'admin';
  }

  isPublisher(): boolean {
    return this.currentRol() === 'publisher';
  }

  private storeSession(res: LoginResponse): void {
    const user = res.rol === 'admin' ? res.admin : res.publisher;
    if (!user) return;
    localStorage.setItem(TOKEN_KEY, res.token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    localStorage.setItem(ROL_KEY, res.rol);
    this.currentUser.set(user);
    this.currentRol.set(res.rol);
  }

  private loadUser(): Publisher | Admin | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private loadRol(): Rol | null {
    const raw = localStorage.getItem(ROL_KEY);
    return raw === 'admin' || raw === 'publisher' ? raw : null;
  }
}
