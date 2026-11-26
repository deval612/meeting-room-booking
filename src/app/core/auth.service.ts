import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';
import { AuthSession, User } from '../models/booking.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private readonly API_URL = 'http://localhost:3000/users';
  private readonly STORAGE_KEY = 'room_booking_session';

  private sessionSignal = signal<AuthSession | null>(this.loadSession());

  currentUser = computed(() => this.sessionSignal()?.user ?? null);
  token = computed(() => this.sessionSignal()?.token ?? null);
  isAuthenticated = computed(() => !!this.sessionSignal());
  isAdmin = computed(() => this.sessionSignal()?.user.role === 'Admin');

  private get isBrowser(): boolean {
    return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
  }

  private loadSession(): AuthSession | null {
    if (!this.isBrowser) return null;
    const raw = localStorage.getItem(this.STORAGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthSession;
    } catch {
      return null;
    }
  }

  login(email: string, password: string): Observable<AuthSession> {
    const params = new HttpParams()
      .set('email', email.trim())
      .set('password', password);

    return this.http.get<User[]>(this.API_URL, { params }).pipe(
      map(users => {
        if (!users || users.length === 0) {
          throw new Error('Invalid email or password.');
        }
        const user = users[0];
        const { password: _, ...safeUser } = user;
        const fakeToken = btoa(JSON.stringify({ sub: user.id, role: user.role, iat: Date.now() }));
        return { user: safeUser, token: fakeToken };
      }),
      tap(session => {
        if (this.isBrowser) {
          localStorage.setItem(this.STORAGE_KEY, JSON.stringify(session));
        }
        this.sessionSignal.set(session);
      })
    );
  }

  logout(): void {
    if (this.isBrowser) {
      localStorage.removeItem(this.STORAGE_KEY);
    }
    this.sessionSignal.set(null);
    this.router.navigate(['/login']);
  }

  getAllUsers(): Observable<User[]> {
    return this.http.get<User[]>(this.API_URL);
  }
}