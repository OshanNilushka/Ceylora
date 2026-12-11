import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import type { RoleName, User } from '../models/user.model';
import { ApiService, type ApiResponse } from './api.service';

const TOKEN_STORAGE_KEY = 'ceylora_access_token';
const USER_STORAGE_KEY = 'ceylora_current_user';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  role: 'CUSTOMER' | 'HOTEL_OWNER' | 'GUIDE';
}

export interface AuthResponseData {
  token: string;
  user: User;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  private readonly currentUserSignal = signal<User | null>(this.readStoredUser());

  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUserSignal() !== null && !!this.getToken());
  readonly currentRole = computed<RoleName | null>(() => this.currentUserSignal()?.role ?? null);
  readonly dashboardRoute = computed(() => this.getDashboardRoute(this.currentRole()));

  getToken(): string | null {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  }

  login(payload: LoginPayload): Observable<ApiResponse<AuthResponseData>> {
    return this.api.post<AuthResponseData>('/auth/login', payload).pipe(
      tap((response) => {
        if (response.success && response.data) {
          this.setSession(response.data.token, response.data.user);
        }
      })
    );
  }

  register(payload: RegisterPayload): Observable<ApiResponse<AuthResponseData>> {
    return this.api.post<AuthResponseData>('/auth/register', payload).pipe(
      tap((response) => {
        if (response.success && response.data) {
          this.setSession(response.data.token, response.data.user);
        }
      })
    );
  }

  setSession(token: string, user: User): void {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    this.currentUserSignal.set(user);
  }

  updateCurrentUser(user: User): void {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    this.currentUserSignal.set(user);
  }

  clearSession(): void {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    this.currentUserSignal.set(null);
  }

  logout(): void {
    this.clearSession();
    void this.router.navigate(['/']);
  }

  getDashboardRoute(role: RoleName | null): string {
    switch (role) {
      case 'HOTEL_OWNER':
        return '/dashboard/hotel-owner';
      case 'GUIDE':
        return '/dashboard/guide';
      case 'ADMIN':
        return '/dashboard/admin';
      case 'CUSTOMER':
      default:
        return '/dashboard/customer';
    }
  }

  private readStoredUser(): User | null {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!token || !raw) {
      return null;
    }

    try {
      return JSON.parse(raw) as User;
    } catch {
      localStorage.removeItem(USER_STORAGE_KEY);
      return null;
    }
  }
}
