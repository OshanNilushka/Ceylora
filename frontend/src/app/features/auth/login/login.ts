import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly showPassword = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('reason') === 'session-expired') {
      this.errorMessage.set('Your session has expired. Please sign in again.');
    }
  }

  protected onSubmit(): void {
    this.errorMessage.set(null);

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    const { email, password } = this.loginForm.getRawValue();

    this.auth.login({ email, password }).subscribe({
      next: (response) => {
        this.isSubmitting.set(false);
        const target = this.auth.getDashboardRoute(response.data.user.role);
        void this.router.navigate([target]);
      },
      error: (err: HttpErrorResponse) => {
        this.isSubmitting.set(false);
        if (err.status === 0) {
          this.errorMessage.set(
            'Unable to reach the Ceylora API server. Make sure the backend is running on port 5000.'
          );
          return;
        }
        const apiMessage =
          typeof err.error === 'object' && err.error !== null && 'message' in err.error
            ? (err.error as { message?: string }).message
            : undefined;

        if (!apiMessage && err.status === 404) {
          this.errorMessage.set(
            'Login API endpoint not reachable (HTTP 404). Make sure the backend is running on port 5000 and restart ng serve if needed.'
          );
          return;
        }

        this.errorMessage.set(
          apiMessage ?? 'Login failed. Please check your email and password.'
        );
      },
    });
  }
}
