import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import type { User } from '../../../core/models/user.model';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';

type ProfileTab = 'details' | 'security' | 'preferences';

interface ProfileStats {
  totalBookings: number;
  wishlistCount: number;
  reviewCount: number;
  ownedHotelsCount: number;
  hasGuideProfile: boolean;
}

interface ProfileApiResponse {
  user: User & { createdAt?: string };
  stats: ProfileStats;
}

interface CoverTheme {
  id: string;
  label: string;
  imageUrl: string;
}

const PREFS_STORAGE_KEY = 'ceylora_user_preferences';

function confirmPasswordValidator(group: AbstractControl): ValidationErrors | null {
  const next = group.get('newPassword')?.value as string | undefined;
  const confirm = group.get('confirmPassword')?.value as string | undefined;
  if (!next || !confirm) return null;
  return next === confirm ? null : { mismatch: true };
}

@Component({
  selector: 'app-user-profile',
  imports: [ReactiveFormsModule, DatePipe, StatusBadge],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class UserProfile implements OnInit {
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);
  protected readonly auth = inject(AuthService);

  protected readonly coverThemes: CoverTheme[] = [
    { id: 'coast', label: 'Sri Lanka Coast', imageUrl: '/images/aerial-sri-lanka-coast.jpg' },
    { id: 'mirissa', label: 'Mirissa Sunset', imageUrl: '/images/mirissa-beach.jpg' },
    { id: 'ella', label: 'Ella Tea Hills', imageUrl: '/images/ella-nine-arches.jpg' },
    { id: 'sigiriya', label: 'Sigiriya Sunrise', imageUrl: '/images/sigiriya.jpg' },
    { id: 'kandy', label: 'Kandy Lake Dusk', imageUrl: '/images/kandy-temple-lake.jpg' },
    { id: 'nuwara', label: 'Nuwara Eliya Tea', imageUrl: '/images/nuwara-eliya-tea.jpg' },
  ];

  protected readonly travelInterestOptions = [
    'Cultural & UNESCO Heritage',
    'Hill Country & Tea Trails',
    'Beaches & Surfing',
    'Wildlife & National Parks',
    'Boutique Eco-Resorts',
    'Local Culinary Walks',
  ];

  protected readonly activeTab = signal<ProfileTab>('details');
  protected readonly selectedCover = signal<string>('/images/mirissa-beach.jpg');
  protected readonly memberSince = signal<string | null>(null);
  protected readonly stats = signal<ProfileStats>({
    totalBookings: 0,
    wishlistCount: 0,
    reviewCount: 0,
    ownedHotelsCount: 0,
    hasGuideProfile: false,
  });

  protected readonly isSavingProfile = signal(false);
  protected readonly isSavingPassword = signal(false);
  protected readonly showPasswords = signal(false);
  protected readonly newPasswordValue = signal('');
  protected readonly successMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);

  // Preferences state
  protected readonly preferredCurrency = signal<'LKR' | 'USD'>('LKR');
  protected readonly selectedInterests = signal<string[]>([
    'Cultural & UNESCO Heritage',
    'Hill Country & Tea Trails',
  ]);
  protected readonly notifyBookings = signal(true);
  protected readonly notifyGuides = signal(true);

  protected readonly profileForm = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    phone: ['', [Validators.maxLength(30)]],
  });

  protected readonly passwordForm = this.fb.nonNullable.group(
    {
      currentPassword: ['', [Validators.required]],
      newPassword: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/),
        ],
      ],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: confirmPasswordValidator }
  );

  protected readonly initials = computed(() => {
    const name = this.auth.currentUser()?.fullName?.trim() ?? 'CY';
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  });

  protected readonly completeness = computed(() => {
    const user = this.auth.currentUser();
    if (!user) return 0;
    let score = 40; // verified email + active account
    if (user.fullName?.trim().length >= 2) score += 20;
    if (user.phone && user.phone.trim().length >= 7) score += 25;
    if (this.selectedInterests().length > 0) score += 15;
    return Math.min(100, score);
  });

  protected readonly passwordStrength = computed(() => {
    const val = this.newPasswordValue();
    if (!val) return { score: 0, label: '' };
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Za-z]/.test(val) && /\d/.test(val)) score++;
    if (val.length >= 12 || /[^A-Za-z0-9]/.test(val)) score++;
    if (score <= 1) return { score: 1, label: 'Weak' };
    if (score === 2) return { score: 2, label: 'Good' };
    return { score: 3, label: 'Strong' };
  });

  ngOnInit(): void {
    this.restoreLocalPreferences();
    this.loadProfile();
  }

  protected selectCover(imageUrl: string): void {
    this.selectedCover.set(imageUrl);
    this.persistPreferences();
  }

  protected saveProfile(): void {
    this.clearFeedback();
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.isSavingProfile.set(true);
    const { fullName, phone } = this.profileForm.getRawValue();

    this.api.patch<{ user: User }>('/users/me', { fullName, phone }).subscribe({
      next: (res) => {
        this.isSavingProfile.set(false);
        this.auth.updateCurrentUser(res.data.user);
        this.successMessage.set('Your profile details were updated in PostgreSQL.');
      },
      error: (err: HttpErrorResponse) => {
        this.isSavingProfile.set(false);
        this.errorMessage.set(
          (err.error as { message?: string } | null)?.message ?? 'Could not update profile.'
        );
      },
    });
  }

  protected changePassword(): void {
    this.clearFeedback();
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.isSavingPassword.set(true);
    const { currentPassword, newPassword } = this.passwordForm.getRawValue();

    this.api.patch('/users/me/password', { currentPassword, newPassword }).subscribe({
      next: () => {
        this.isSavingPassword.set(false);
        this.passwordForm.reset();
        this.newPasswordValue.set('');
        this.successMessage.set('Password changed securely. Use your new password on next sign-in.');
      },
      error: (err: HttpErrorResponse) => {
        this.isSavingPassword.set(false);
        this.errorMessage.set(
          (err.error as { message?: string } | null)?.message ?? 'Could not change password.'
        );
      },
    });
  }

  protected toggleInterest(interest: string): void {
    this.selectedInterests.update((list) =>
      list.includes(interest) ? list.filter((i) => i !== interest) : [...list, interest]
    );
    this.persistPreferences();
  }

  protected setCurrency(currency: 'LKR' | 'USD'): void {
    this.preferredCurrency.set(currency);
    this.persistPreferences();
  }

  protected savePreferences(): void {
    this.persistPreferences();
    this.clearFeedback();
    this.successMessage.set('Travel & notification preferences saved.');
  }

  private loadProfile(): void {
    const cached = this.auth.currentUser();
    if (cached) {
      this.profileForm.patchValue({
        fullName: cached.fullName,
        phone: cached.phone ?? '',
      });
    }

    this.api.get<ProfileApiResponse>('/users/me').subscribe({
      next: (res) => {
        this.auth.updateCurrentUser(res.data.user);
        this.stats.set(res.data.stats);
        this.memberSince.set(res.data.user.createdAt ?? null);
        this.profileForm.patchValue({
          fullName: res.data.user.fullName,
          phone: res.data.user.phone ?? '',
        });
      },
    });
  }

  private restoreLocalPreferences(): void {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as {
        cover?: string;
        currency?: 'LKR' | 'USD';
        interests?: string[];
        notifyBookings?: boolean;
        notifyGuides?: boolean;
      };
      if (parsed.cover) this.selectedCover.set(parsed.cover);
      if (parsed.currency) this.preferredCurrency.set(parsed.currency);
      if (Array.isArray(parsed.interests)) this.selectedInterests.set(parsed.interests);
      if (typeof parsed.notifyBookings === 'boolean') this.notifyBookings.set(parsed.notifyBookings);
      if (typeof parsed.notifyGuides === 'boolean') this.notifyGuides.set(parsed.notifyGuides);
    } catch {
      // ignore corrupted preference cache
    }
  }

  private persistPreferences(): void {
    localStorage.setItem(
      PREFS_STORAGE_KEY,
      JSON.stringify({
        cover: this.selectedCover(),
        currency: this.preferredCurrency(),
        interests: this.selectedInterests(),
        notifyBookings: this.notifyBookings(),
        notifyGuides: this.notifyGuides(),
      })
    );
  }

  private clearFeedback(): void {
    this.successMessage.set(null);
    this.errorMessage.set(null);
  }
}
