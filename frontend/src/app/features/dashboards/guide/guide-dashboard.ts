import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { StatusBadge } from '../../../shared/components/status-badge/status-badge';
import { BookingTimeline } from '../../../shared/components/booking-timeline/booking-timeline';
import {
  ImageUpload,
  type ImagePresetOption,
} from '../../../shared/components/image-upload/image-upload';

interface GuideProfileDto {
  guideId: number;
  bio: string;
  languages: string[];
  experience: string;
  serviceArea: string;
  dailyRate: string | number;
  profileImage?: string | null;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
}

interface GuideTourDto {
  tourId: number;
  title: string;
  description: string;
  duration: string;
  price: string | number;
  capacity: number;
  meetingDetails?: string | null;
  imageUrl?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  destination: {
    name: string;
    district: string;
    images: { imageUrl: string }[];
  };
}

interface GuideBookingDto {
  bookingReference: string;
  serviceType: 'TOUR' | 'GUIDE';
  title: string;
  customerName: string;
  customerEmail: string;
  startDate: string;
  guests: number;
  totalAmount: number;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
  imageUrl: string;
}

@Component({
  selector: 'app-guide-dashboard',
  imports: [StatusBadge, BookingTimeline, ImageUpload, DatePipe],
  template: `
    <section id="overview" class="dash-hero">
      <img
        src="/images/local-guide-tour.jpg"
        alt="Sri Lankan local tour guide along a misty tea trail"
        class="dash-hero__bg"
      />
      <div class="dash-hero__scrim"></div>
      <div class="dash-hero__content">
        <p class="dash-hero__eyebrow">Local Tour Guide Studio · RBAC Protected</p>
        <h1>Hello, {{ auth.currentUser()?.fullName || 'Local Guide' }}</h1>
        <p>
          Maintain your guide profile, publish tour packages (approved by Admin before public
          display), and confirm or decline incoming traveller booking requests.
        </p>
      </div>
      <div class="dash-hero__actions">
        <button
          type="button"
          class="btn btn--white-pill"
          (click)="showNewTour.set(!showNewTour()); showProfileForm.set(false)"
        >
          {{ showNewTour() ? 'Close' : '+ Publish Tour Package' }}
        </button>
        <button
          type="button"
          class="btn btn--outline"
          (click)="showProfileForm.set(!showProfileForm()); showNewTour.set(false)"
        >
          {{ showProfileForm() ? 'Close' : 'Edit Guide Profile' }}
        </button>
      </div>
    </section>

    @if (toastMessage()) {
      <div class="dash-toast" role="status">{{ toastMessage() }}</div>
    }
    @if (errorMessage()) {
      <div class="dash-toast" style="background: #fee2e2; color: #991b1b; border-color: #fecaca" role="alert">
        {{ errorMessage() }}
      </div>
    }

    <section class="kpi-grid">
      <div class="kpi-card">
        <span>Profile Status</span>
        <strong>{{ profile()?.approvalStatus || 'NOT SET' }}</strong>
        <small>{{ profile()?.serviceArea || 'Complete profile to list' }}</small>
      </div>
      <div class="kpi-card">
        <span>My Tour Packages</span>
        <strong>{{ tours().length }}</strong>
        <small>{{ approvedToursCount() }} approved publicly</small>
      </div>
      <div class="kpi-card">
        <span>Pending Requests</span>
        <strong>{{ pendingCount() }}</strong>
        <small>Needs your response</small>
      </div>
      <div class="kpi-card">
        <span>Confirmed Tours</span>
        <strong>{{ confirmedCount() }}</strong>
        <small>Scheduled departures</small>
      </div>
    </section>

    @if (showProfileForm()) {
      <section class="dash-panel">
        <div class="dash-panel__head">
          <h2>Manage Local Guide Profile</h2>
        </div>
        <form class="dash-inline-form" (submit)="saveProfile($event)">
          <div class="dash-form-row">
            <input
              type="text"
              placeholder="Service Area (e.g. Kandy, Ella & Sigiriya)"
              [value]="serviceArea()"
              (input)="serviceArea.set($any($event.target).value)"
              required
            />
            <input
              type="text"
              placeholder="Experience (e.g. 6 years · National Guide)"
              [value]="experience()"
              (input)="experience.set($any($event.target).value)"
              required
            />
            <input
              type="number"
              min="2000"
              placeholder="Daily Rate (LKR)"
              [value]="dailyRate()"
              (input)="dailyRate.set(+$any($event.target).value)"
              required
            />
          </div>
          <input
            type="text"
            placeholder="Languages (comma-separated, e.g. English, Sinhala, German)"
            [value]="languagesText()"
            (input)="languagesText.set($any($event.target).value)"
            required
          />
          <textarea
            rows="2"
            placeholder="Short biography for travellers..."
            [value]="bio()"
            (input)="bio.set($any($event.target).value)"
            required
          ></textarea>
          <app-image-upload
            label="Guide Profile Photo"
            [value]="profileImage()"
            fallbackImage="/images/local-guide-tour.jpg"
            [presets]="guidePresets"
            (valueChange)="profileImage.set($event)"
          />
          <div class="dash-btn-row">
            <button type="submit" class="dash-btn dash-btn--approve">Save Guide Profile</button>
          </div>
        </form>
      </section>
    }

    @if (showNewTour()) {
      <section class="dash-panel">
        <div class="dash-panel__head">
          <h2>Publish a New Tour Package (Requires Admin Approval)</h2>
        </div>
        <form class="dash-inline-form" (submit)="createTour($event)">
          <div class="dash-form-row">
            <select
              [value]="newTourDestId()"
              (change)="newTourDestId.set(+$any($event.target).value)"
              required
            >
              @for (d of destinations(); track d.destinationId) {
                <option [value]="d.destinationId">{{ d.name }} ({{ d.district }})</option>
              }
            </select>
            <input
              type="text"
              placeholder="Tour Title"
              [value]="newTourTitle()"
              (input)="newTourTitle.set($any($event.target).value)"
              required
            />
            <input
              type="text"
              placeholder="Duration (e.g. Full Day)"
              [value]="newTourDuration()"
              (input)="newTourDuration.set($any($event.target).value)"
              required
            />
          </div>
          <div class="dash-form-row">
            <input
              type="number"
              min="1000"
              placeholder="Price / Guest (LKR)"
              [value]="newTourPrice()"
              (input)="newTourPrice.set(+$any($event.target).value)"
              required
            />
            <input
              type="number"
              min="1"
              max="30"
              placeholder="Capacity"
              [value]="newTourCapacity()"
              (input)="newTourCapacity.set(+$any($event.target).value)"
              required
            />
          </div>
          <textarea
            rows="2"
            placeholder="Tour itinerary and meeting details..."
            [value]="newTourDescription()"
            (input)="newTourDescription.set($any($event.target).value)"
            required
          ></textarea>
          <app-image-upload
            label="Tour Cover Photo"
            [value]="newTourImage()"
            fallbackImage="/images/ella-nine-arches.jpg"
            [presets]="tourPresets"
            (valueChange)="newTourImage.set($event)"
          />
          <div class="dash-btn-row">
            <button type="submit" class="dash-btn dash-btn--approve">Submit for Approval</button>
          </div>
        </form>
      </section>
    }

    <section id="enquiries" class="dash-panel">
      <div class="dash-panel__head">
        <h2>Incoming Tour &amp; Guide Booking Requests</h2>
      </div>

      <div class="booking-list">
        @for (item of enquiries(); track item.bookingReference) {
          <article class="booking-row">
            <img [src]="api.resolveImageUrl(item.imageUrl, '/images/local-guide-tour.jpg')" [alt]="item.title" class="booking-row__thumb" />
            <div class="booking-row__info">
              <span class="booking-row__ref">
                {{ item.bookingReference }} · {{ item.serviceType }} · {{ item.customerName }}
              </span>
              <h3>{{ item.title }}</h3>
              <p>{{ item.startDate | date: 'mediumDate' }} · {{ item.guests }} Guests</p>
            </div>
            <div class="booking-row__side">
              <app-status-badge [status]="item.status" />
              <strong>LKR {{ item.totalAmount.toLocaleString() }}</strong>
              <div class="dash-btn-row">
                <button
                  type="button"
                  class="dash-btn"
                  (click)="historyRef.set(historyRef() === item.bookingReference ? null : item.bookingReference)"
                >
                  {{ historyRef() === item.bookingReference ? 'Hide History' : 'History' }}
                </button>
                @if (item.status === 'PENDING') {
                  <button
                    type="button"
                    class="dash-btn dash-btn--approve"
                    (click)="updateBooking(item.bookingReference, 'CONFIRMED')"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    class="dash-btn dash-btn--danger"
                    (click)="updateBooking(item.bookingReference, 'REJECTED')"
                  >
                    Reject
                  </button>
                } @else if (item.status === 'CONFIRMED') {
                  <button
                    type="button"
                    class="dash-btn"
                    (click)="updateBooking(item.bookingReference, 'COMPLETED')"
                  >
                    Mark Completed
                  </button>
                }
              </div>
            </div>
          </article>
          @if (historyRef() === item.bookingReference) {
            <app-booking-timeline [bookingReference]="item.bookingReference" />
          }
        } @empty {
          <p>No guide or tour booking requests received yet.</p>
        }
      </div>
    </section>

    <section id="tours" class="dash-panel">
      <div class="dash-panel__head">
        <h2>My Tour Packages</h2>
      </div>

      <div class="dash-photo-grid">
        @for (tour of tours(); track tour.tourId) {
          <article class="dash-card">
            <div class="dash-card__media">
              <img
                [src]="api.resolveImageUrl(tour.imageUrl || tour.destination.images[0]?.imageUrl, '/images/ella-nine-arches.jpg')"
                [alt]="tour.title"
                loading="lazy"
              />
              <span class="dash-card__badge">{{ tour.duration }}</span>
            </div>
            <div class="dash-card__body">
              <h3>{{ tour.title }}</h3>
              <p>{{ tour.destination.name }} · Capacity: {{ tour.capacity }} guests</p>
              <div class="dash-card__footer">
                <strong>LKR {{ (+tour.price).toLocaleString() }} / guest</strong>
                <div class="dash-btn-row">
                  <app-status-badge [status]="tour.status" />
                  <button type="button" class="dash-btn" (click)="startEditTour(tour)">
                    {{ editingTourId() === tour.tourId ? 'Close' : 'Edit' }}
                  </button>
                </div>
              </div>

              @if (editingTourId() === tour.tourId) {
                <form class="dash-inline-form" (submit)="saveTourEdit(tour.tourId, $event)">
                  <input
                    type="text"
                    placeholder="Tour Title"
                    [value]="editTourTitle()"
                    (input)="editTourTitle.set($any($event.target).value)"
                    required
                  />
                  <div class="dash-form-row">
                    <input
                      type="text"
                      placeholder="Duration"
                      [value]="editTourDuration()"
                      (input)="editTourDuration.set($any($event.target).value)"
                      required
                    />
                    <input
                      type="number"
                      min="1000"
                      placeholder="Price (LKR)"
                      [value]="editTourPrice()"
                      (input)="editTourPrice.set(+$any($event.target).value)"
                      required
                    />
                    <input
                      type="number"
                      min="1"
                      max="50"
                      placeholder="Capacity"
                      [value]="editTourCapacity()"
                      (input)="editTourCapacity.set(+$any($event.target).value)"
                      required
                    />
                  </div>
                  <textarea
                    rows="2"
                    placeholder="Tour description..."
                    [value]="editTourDescription()"
                    (input)="editTourDescription.set($any($event.target).value)"
                    minlength="10"
                    required
                  ></textarea>
                  <app-image-upload
                    label="Update Tour Photo"
                    [value]="editTourImage()"
                    fallbackImage="/images/ella-nine-arches.jpg"
                    [presets]="tourPresets"
                    (valueChange)="editTourImage.set($event)"
                  />
                  <div class="dash-btn-row">
                    <button type="submit" class="dash-btn dash-btn--approve">Save Tour</button>
                    <button type="button" class="dash-btn" (click)="editingTourId.set(null)">
                      Cancel
                    </button>
                  </div>
                </form>
              }
            </div>
          </article>
        } @empty {
          <p>You have not published any tour packages yet.</p>
        }
      </div>
    </section>

    <section id="guide-profile" class="dash-panel">
      <div class="dash-panel__head">
        <h2>Public Guide Profile Summary</h2>
        <button type="button" class="dash-btn" (click)="showProfileForm.set(true)">
          Edit Profile
        </button>
      </div>
      @if (profile(); as p) {
        <div class="kpi-grid" style="margin-bottom: 0">
          <div class="kpi-card">
            <span>Service Area</span>
            <strong style="font-size: 1rem">{{ p.serviceArea }}</strong>
          </div>
          <div class="kpi-card">
            <span>Experience</span>
            <strong style="font-size: 1rem">{{ p.experience }}</strong>
          </div>
          <div class="kpi-card">
            <span>Languages</span>
            <strong style="font-size: 1rem">{{ p.languages.join(', ') }}</strong>
          </div>
          <div class="kpi-card">
            <span>Daily Rate</span>
            <strong style="font-size: 1.1rem">LKR {{ (+p.dailyRate).toLocaleString() }}</strong>
          </div>
        </div>
      } @else {
        <p>Click "Edit Profile" to set your biography, languages, service area, and rate.</p>
      }
    </section>

    <section class="dash-panel">
      <div class="dash-panel__head">
        <h2>Sri Lankan Trail &amp; Route Photo Showcase</h2>
      </div>
      <div class="dash-gallery-strip">
        @for (route of routeGallery; track route.title) {
          <div class="dash-photo-tile">
            <img [src]="route.imageUrl" [alt]="route.title" loading="lazy" />
            <div class="dash-photo-tile__scrim"></div>
            <div class="dash-photo-tile__body">
              <span>{{ route.tag }}</span>
              <strong>{{ route.title }}</strong>
              <small>{{ route.subtitle }}</small>
            </div>
          </div>
        }
      </div>
    </section>
  `,
})
export class GuideDashboard implements OnInit {
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  protected readonly guidePresets: ImagePresetOption[] = [
    { label: 'Local Guide Tea Trail', url: '/images/local-guide-tour.jpg' },
    { label: 'Kandy Cultural Walk', url: '/images/kandy-temple-lake.jpg' },
    { label: 'Sigiriya Summit', url: '/images/sigiriya.jpg' },
  ];

  protected readonly tourPresets: ImagePresetOption[] = [
    { label: 'Ella Nine Arches', url: '/images/ella-nine-arches.jpg' },
    { label: 'Sigiriya Sunrise Climb', url: '/images/sigiriya.jpg' },
    { label: 'Yala Wildlife Safari', url: '/images/yala-safari.jpg' },
    { label: 'Galle Fort Sunset Walk', url: '/images/galle-fort.jpg' },
    { label: 'Nuwara Eliya Tea Trail', url: '/images/nuwara-eliya-tea.jpg' },
  ];

  protected readonly profile = signal<GuideProfileDto | null>(null);
  protected readonly routeGallery = [
    {
      tag: 'Hill Country Trail',
      title: 'Nuwara Eliya Tea Terraces',
      subtitle: 'Sunrise mist walks & colonial tea bungalows',
      imageUrl: '/images/nuwara-eliya-tea.jpg',
    },
    {
      tag: 'Sacred Heritage',
      title: 'Kandy Temple & Lake Walk',
      subtitle: 'Evening cultural tour at Sri Dalada Maligawa',
      imageUrl: '/images/kandy-temple-lake.jpg',
    },
    {
      tag: 'UNESCO Climb',
      title: 'Sigiriya Lion Rock Sunrise',
      subtitle: 'Ancient citadel & frescoes expedition',
      imageUrl: '/images/sigiriya.jpg',
    },
    {
      tag: 'Wildlife Route',
      title: 'Yala National Park Safari',
      subtitle: 'Guided 4x4 elephant & lagoon tracking',
      imageUrl: '/images/yala-safari.jpg',
    },
  ];
  protected readonly tours = signal<GuideTourDto[]>([]);
  protected readonly enquiries = signal<GuideBookingDto[]>([]);
  protected readonly destinations = signal<{ destinationId: number; name: string; district: string }[]>([]);

  protected readonly showNewTour = signal(false);
  protected readonly showProfileForm = signal(false);
  protected readonly toastMessage = signal<string | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly historyRef = signal<string | null>(null);

  // Profile fields
  protected readonly bio = signal('');
  protected readonly serviceArea = signal('');
  protected readonly experience = signal('');
  protected readonly dailyRate = signal(15000);
  protected readonly languagesText = signal('English, Sinhala');
  protected readonly profileImage = signal('/images/local-guide-tour.jpg');

  // New tour fields
  protected readonly newTourDestId = signal(1);
  protected readonly newTourTitle = signal('');
  protected readonly newTourDuration = signal('Full Day (8 hours)');
  protected readonly newTourPrice = signal(18000);
  protected readonly newTourCapacity = signal(6);
  protected readonly newTourDescription = signal('');
  protected readonly newTourImage = signal('/images/ella-nine-arches.jpg');

  // Inline edit tour state
  protected readonly editingTourId = signal<number | null>(null);
  protected readonly editTourTitle = signal('');
  protected readonly editTourDuration = signal('');
  protected readonly editTourPrice = signal(15000);
  protected readonly editTourCapacity = signal(6);
  protected readonly editTourDescription = signal('');
  protected readonly editTourImage = signal('');

  protected readonly approvedToursCount = computed(
    () => this.tours().filter((t) => t.status === 'APPROVED').length
  );
  protected readonly pendingCount = computed(
    () => this.enquiries().filter((e) => e.status === 'PENDING').length
  );
  protected readonly confirmedCount = computed(
    () => this.enquiries().filter((e) => e.status === 'CONFIRMED').length
  );

  ngOnInit(): void {
    this.loadAll();
  }

  protected saveProfile(event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);
    const languages = this.languagesText()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    this.api
      .put<GuideProfileDto>('/guides/me', {
        bio: this.bio(),
        serviceArea: this.serviceArea(),
        experience: this.experience(),
        dailyRate: this.dailyRate(),
        languages,
        profileImage: this.profileImage() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.showProfileForm.set(false);
          this.toastMessage.set(res.message);
          this.loadAll();
        },
        error: (err: HttpErrorResponse) => {
          this.errorMessage.set(
            (err.error as { message?: string } | null)?.message ?? 'Could not save guide profile.'
          );
        },
      });
  }

  protected createTour(event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);
    this.api
      .post('/tours', {
        destinationId: this.newTourDestId(),
        title: this.newTourTitle(),
        duration: this.newTourDuration(),
        price: this.newTourPrice(),
        capacity: this.newTourCapacity(),
        description: this.newTourDescription(),
        imageUrl: this.newTourImage() || undefined,
      })
      .subscribe({
        next: (res) => {
          this.showNewTour.set(false);
          this.newTourTitle.set('');
          this.newTourDescription.set('');
          this.newTourImage.set('/images/ella-nine-arches.jpg');
          this.toastMessage.set(res.message);
          this.loadAll();
        },
        error: (err: HttpErrorResponse) => {
          this.errorMessage.set(
            (err.error as { message?: string } | null)?.message ?? 'Could not publish tour.'
          );
        },
      });
  }

  protected updateBooking(reference: string, status: 'CONFIRMED' | 'REJECTED' | 'COMPLETED'): void {
    this.errorMessage.set(null);
    this.api.patch(`/provider/bookings/${reference}`, { status }).subscribe({
      next: () => {
        this.toastMessage.set(`Booking ${reference} updated to ${status}.`);
        this.loadAll();
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage.set(
          (err.error as { message?: string } | null)?.message ?? 'Could not update booking.'
        );
      },
    });
  }

  protected startEditTour(tour: GuideTourDto): void {
    if (this.editingTourId() === tour.tourId) {
      this.editingTourId.set(null);
      return;
    }
    this.editingTourId.set(tour.tourId);
    this.editTourTitle.set(tour.title);
    this.editTourDuration.set(tour.duration);
    this.editTourPrice.set(Number(tour.price));
    this.editTourCapacity.set(tour.capacity);
    this.editTourDescription.set(tour.description);
    this.editTourImage.set(tour.imageUrl ?? tour.destination.images[0]?.imageUrl ?? '');
  }

  protected saveTourEdit(tourId: number, event: Event): void {
    event.preventDefault();
    this.errorMessage.set(null);
    this.api
      .patch(`/tours/${tourId}`, {
        title: this.editTourTitle(),
        duration: this.editTourDuration(),
        price: this.editTourPrice(),
        capacity: this.editTourCapacity(),
        description: this.editTourDescription(),
        imageUrl: this.editTourImage() || null,
      })
      .subscribe({
        next: () => {
          this.editingTourId.set(null);
          this.toastMessage.set('Tour package updated in PostgreSQL.');
          this.loadAll();
        },
        error: (err: HttpErrorResponse) => {
          this.errorMessage.set(
            (err.error as { message?: string } | null)?.message ?? 'Could not update tour.'
          );
        },
      });
  }

  private loadAll(): void {
    this.api.get<GuideProfileDto | null>('/guides/me').subscribe({
      next: (res) => {
        this.profile.set(res.data);
        if (res.data) {
          this.bio.set(res.data.bio);
          this.serviceArea.set(res.data.serviceArea);
          this.experience.set(res.data.experience);
          this.dailyRate.set(Number(res.data.dailyRate));
          this.languagesText.set(res.data.languages.join(', '));
          this.profileImage.set(res.data.profileImage || '/images/local-guide-tour.jpg');
        }
      },
    });

    this.api.get<GuideTourDto[]>('/tours/mine').subscribe({
      next: (res) => this.tours.set(res.data ?? []),
    });

    this.api.get<GuideBookingDto[]>('/provider/bookings').subscribe({
      next: (res) => this.enquiries.set(Array.isArray(res.data) ? res.data : []),
    });

    this.api
      .get<{ destinationId: number; name: string; district: string }[]>('/destinations')
      .subscribe({
        next: (res) => {
          const list = res.data ?? [];
          this.destinations.set(list);
          if (list.length > 0) this.newTourDestId.set(list[0].destinationId);
        },
      });
  }
}
