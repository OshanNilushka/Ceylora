import { Component, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { AuthService, type RegisterPayload } from '../../../core/services/auth.service';

type RegistrableRole = RegisterPayload['role'];

interface RoleOption {
  value: RegistrableRole;
  label: string;
  description: string;
}

function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value as string | undefined;
  const confirmPassword = group.get('confirmPassword')?.value as string | undefined;
  if (!password || !confirmPassword) {
    return null;
  }
  return password === confirmPassword ? null : { passwordMismatch: true };
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.scss',
})
export class Register {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly roleOptions: RoleOption[] = [
    {
      value: 'CUSTOMER',
      label: 'Tourist / Customer',
      description: 'Browse destinations, submit booking requests, save wishlists & post reviews.',
    },
    {
      value: 'HOTEL_OWNER',
      label: 'Hotel Owner',
      description: 'Publish hotels & room types and manage incoming reservation requests.',
    },
    {
      value: 'GUIDE',
      label: 'Local Tour Guide',
      description: 'Create your guide profile, list tour packages & manage customer enquiries.',
    },
  ];

  protected readonly showPassword = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly passwordValue = signal('');

  protected readonly registerForm = this.fb.nonNullable.group(
    {
      role: ['CUSTOMER' as RegistrableRole, [Validators.required]],
      fullName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', [Validators.maxLength(30)]],
      password: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/),
        ],
      ],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordMatchValidator }
  );

  protected readonly passwordStrength = computed(() => {
    const val = this.passwordValue();
    if (!val) {
      return { score: 0, label: '' };
    }
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Za-z]/.test(val) && /\d/.test(val)) score++;
    if (val.length >= 12 || /[^A-Za-z0-9]/.test(val)) score++;

    if (score <= 1) return { score: 1, label: 'Weak' };
    if (score === 2) return { score: 2, label: 'Good' };
    return { score: 3, label: 'Strong' };
  });

  protected selectRole(role: RegistrableRole): void {
    this.registerForm.controls.role.setValue(role);
  }

  protected onPasswordInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.passwordValue.set(target.value);
  }

  protected onSubmit(): void {
    this.errorMessage.set(null);

    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    const { role, fullName, email, phone, password } = this.registerForm.getRawValue();

    this.auth
      .register({
        role,
        fullName,
        email,
        phone: phone || undefined,
        password,
      })
      .subscribe({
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
          const serverMsg =
            (err.error as { message?: string } | null)?.message ??
            'Registration failed. Please check your details and try again.';
          this.errorMessage.set(serverMsg);
        },
      });
  }
}
