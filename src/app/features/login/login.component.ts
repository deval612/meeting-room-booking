import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="auth-card">
      <h2>Meeting Room Booking</h2>
      <p class="subtitle">Sign in to reserve rooms or manage schedules</p>
      <form [formGroup]="form" (ngSubmit)="onSubmit()">
        <label>Email</label>
        <input type="email" formControlName="email" placeholder="asha@company.com" />
        @if (form.controls.email.touched && form.controls.email.invalid) {
          <small class="err">Valid email is required.</small>
        }

        <label>Password</label>
        <input type="password" formControlName="password" placeholder="••••••••" />
        @if (form.controls.password.touched && form.controls.password.invalid) {
          <small class="err">Password is required.</small>
        }

        @if (errorMsg()) {
          <div class="alert-error">{{ errorMsg() }}</div>
        }

        <button type="submit" [disabled]="loading()">
          {{ loading() ? 'Signing in...' : 'Sign In' }}
        </button>
      </form>

      <div class="demo-creds">
        <strong>Demo Accounts:</strong>
        <div>Employee: <code>asha@company.com</code> / <code>Pass@123</code></div>
        <div>Employee: <code>ravi@company.com</code> / <code>Pass@123</code></div>
        <div>Admin: <code>admin@company.com</code> / <code>Admin@123</code></div>
      </div>
    </div>
  `
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  loading = signal(false);
  errorMsg = signal('');

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.errorMsg.set('');

    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/finder']);
      },
      error: (err: Error) => {
        this.loading.set(false);
        this.errorMsg.set(err.message);
      }
    });
  }
}