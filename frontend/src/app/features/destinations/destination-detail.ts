import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import {
  SriLankaMap,
  type SriLankaMapPin,
} from '../../shared/components/sri-lanka-map/sri-lanka-map';

interface DestinationDetailDto {
  destinationId: number;
  name: string;
  description: string;
  district: string;
  category: string;
  latitude?: string | number | null;
  longitude?: string | number | null;
  images: { imageId: number; imageUrl: string; altText?: string }[];
  hotels: {
    hotelId: number;
    name: string;
    address: string;
    description: string;
    imageUrl?: string | null;
    rooms: { roomId: number; roomType: string; pricePerNight: string | number; capacity: number }[];
  }[];
  tourPackages: {
    tourId: number;
    title: string;
    duration: string;
    price: string | number;
    capacity: number;
    description: string;
    imageUrl?: string | null;
    guide: { user: { fullName: string } };
  }[];
}

@Component({
  selector: 'app-destination-detail',
  imports: [RouterLink, SriLankaMap],
  template: `
    @if (isLoading()) {
      <section class="container page" style="padding-top: 8rem">
        <p>Loading Sri Lankan destination guide...</p>
      </section>
    } @else if (destination(); as dest) {
      <section class="detail-hero">
        <img
          [src]="api.resolveImageUrl(dest.images[0]?.imageUrl, '/images/sigiriya.jpg')"
          [alt]="dest.images[0]?.altText || dest.name"
          class="detail-hero__img"
        />
        <div class="detail-hero__scrim"></div>
        <div class="container detail-hero__content">
          <a routerLink="/destinations" class="back-crumb">&larr; All Destinations</a>
          <p class="detail-hero__eyebrow">{{ dest.category }} · {{ dest.district }} District</p>
          <h1>{{ dest.name }}</h1>
          <div class="detail-hero__actions">
            @if (auth.currentRole() === 'CUSTOMER') {
              <button
                type="button"
                class="btn btn--white-pill"
                (click)="toggleWishlist(dest.destinationId)"
              >
                {{ isWishlisted() ? '♥ Saved in Wishlist' : '♡ Save to Wishlist' }}
              </button>
            }
            <a routerLink="/hotels" class="btn btn--outline">Browse Hotels</a>
            <a routerLink="/tours" class="btn btn--outline">Explore Tours</a>
          </div>
        </div>
      </section>

      <section class="container page">
        @if (toastMessage()) {
          <div class="dash-toast" role="status">{{ toastMessage() }}</div>
        }

        <div class="detail-overview">
          <div>
            <h2>About {{ dest.name }}</h2>
            <p class="detail-desc">{{ dest.description }}</p>
          </div>
          <div class="detail-facts">
            <div><span>District</span><strong>{{ dest.district }}</strong></div>
            <div><span>Category</span><strong>{{ dest.category }}</strong></div>
            @if (dest.latitude && dest.longitude) {
              <div>
                <span>Coordinates</span>
                <strong>{{ dest.latitude }}, {{ dest.longitude }}</strong>
              </div>
            }
            <div><span>Approved Hotels</span><strong>{{ dest.hotels.length }}</strong></div>
            <div><span>Approved Tours</span><strong>{{ dest.tourPackages.length }}</strong></div>
          </div>
        </div>

        @if (mapPins().length > 0) {
          <section class="dash-panel">
            <div class="dash-panel__head">
              <h2>Interactive Location Map (Leaflet · OpenStreetMap) · {{ dest.district }} District</h2>
              <a
                [href]="externalMapUrl()"
                target="_blank"
                rel="noopener noreferrer"
                class="section__link"
              >
                Open in OpenStreetMap &nearr;
              </a>
            </div>
            <app-sri-lanka-map [pins]="mapPins()" height="390px" [singleZoom]="13" />
          </section>
        }

        <section class="dash-panel">
          <div class="dash-panel__head">
            <h2>Approved Hotels Near {{ dest.name }}</h2>
            <a routerLink="/hotels" class="section__link">View &amp; book rooms &rarr;</a>
          </div>
          <div class="dash-photo-grid">
            @for (hotel of dest.hotels; track hotel.hotelId) {
              <article class="dash-card">
                <div class="dash-card__media">
                  <img
                    [src]="api.resolveImageUrl(hotel.imageUrl || dest.images[0]?.imageUrl, '/images/boutique-hotel.jpg')"
                    [alt]="hotel.name"
                    loading="lazy"
                  />
                  <span class="dash-card__badge">{{ hotel.rooms.length }} Room Type(s)</span>
                </div>
                <div class="dash-card__body">
                  <h3>{{ hotel.name }}</h3>
                  <p>{{ hotel.address }}</p>
                  <div class="dash-card__footer">
                    @if (hotel.rooms[0]; as room) {
                      <strong>From LKR {{ (+room.pricePerNight).toLocaleString() }}/night</strong>
                    }
                    <a routerLink="/hotels" class="section__link">Book &rarr;</a>
                  </div>
                </div>
              </article>
            } @empty {
              <p>No approved hotels listed specifically for this destination yet.</p>
            }
          </div>
        </section>

        <section class="dash-panel">
          <div class="dash-panel__head">
            <h2>Approved Tour Packages in {{ dest.name }}</h2>
            <a routerLink="/tours" class="section__link">Explore all tours &rarr;</a>
          </div>
          <div class="dash-photo-grid">
            @for (tour of dest.tourPackages; track tour.tourId) {
              <article class="dash-card">
                <div class="dash-card__media">
                  <img
                    [src]="api.resolveImageUrl(tour.imageUrl || dest.images[0]?.imageUrl, '/images/ella-nine-arches.jpg')"
                    [alt]="tour.title"
                    loading="lazy"
                  />
                  <span class="dash-card__badge">{{ tour.duration }}</span>
                </div>
                <div class="dash-card__body">
                  <h3>{{ tour.title }}</h3>
                  <p>Guide: {{ tour.guide.user.fullName }} · Max {{ tour.capacity }} guests</p>
                  <div class="dash-card__footer">
                    <strong>LKR {{ (+tour.price).toLocaleString() }} / guest</strong>
                    <a routerLink="/tours" class="section__link">Book &rarr;</a>
                  </div>
                </div>
              </article>
            } @empty {
              <p>No approved tours listed for this destination yet.</p>
            }
          </div>
        </section>
      </section>
    } @else {
      <section class="container page" style="padding-top: 8rem">
        <h1>Destination Not Found</h1>
        <p>The destination you requested is unavailable or not yet published.</p>
        <a routerLink="/destinations" class="btn btn--primary">Back to Destinations</a>
      </section>
    }
  `,
  styles: `
    .detail-hero {
      position: relative;
      min-height: 430px;
      display: flex;
      align-items: flex-end;
      color: #ffffff;
      padding: 7.5rem 0 3rem;
      overflow: hidden;
    }

    .detail-hero__img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .detail-hero__scrim {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(6, 35, 40, 0.92), rgba(6, 35, 40, 0.3));
    }

    .detail-hero__content {
      position: relative;
      z-index: 1;

      h1 {
        margin: 0.35rem 0 1.25rem;
        font-size: clamp(2rem, 4.2vw, 3.2rem);
        color: #ffffff;
      }
    }

    .back-crumb {
      display: inline-block;
      margin-bottom: 0.85rem;
      color: rgba(255, 255, 255, 0.85);
      text-decoration: none;
      font-size: 0.85rem;
      font-weight: 600;

      &:hover {
        color: var(--color-gold);
      }
    }

    .detail-hero__eyebrow {
      margin: 0;
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: var(--color-gold);
    }

    .detail-hero__actions {
      display: flex;
      gap: 0.85rem;
      flex-wrap: wrap;
    }

    .detail-overview {
      display: grid;
      grid-template-columns: 1.5fr 1fr;
      gap: 2rem;
      margin-bottom: 2rem;

      h2 {
        margin-top: 0;
        color: var(--color-primary-dark);
      }
    }

    .detail-desc {
      font-size: 1rem;
      line-height: 1.75;
      color: var(--color-text-muted);
    }

    .detail-facts {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1rem;
      padding: 1.25rem;
      display: grid;
      gap: 0.75rem;

      div {
        display: flex;
        justify-content: space-between;
        padding-bottom: 0.55rem;
        border-bottom: 1px solid var(--color-border);
        font-size: 0.9rem;

        &:last-child {
          border-bottom: none;
          padding-bottom: 0;
        }

        span {
          color: var(--color-text-muted);
        }

        strong {
          color: var(--color-primary-dark);
        }
      }
    }

    .map-frame-wrap {
      border-radius: 0.85rem;
      overflow: hidden;
      border: 1px solid var(--color-border);
      height: 360px;

      iframe {
        width: 100%;
        height: 100%;
        border: 0;
        display: block;
      }
    }

    @media (max-width: 820px) {
      .detail-overview {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class DestinationDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  protected readonly destination = signal<DestinationDetailDto | null>(null);
  protected readonly isLoading = signal(true);
  protected readonly isWishlisted = signal(false);
  protected readonly toastMessage = signal<string | null>(null);

  protected readonly mapPins = computed<SriLankaMapPin[]>(() => {
    const dest = this.destination();
    if (!dest || dest.latitude == null || dest.longitude == null) return [];
    const lat = Number(dest.latitude);
    const lng = Number(dest.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
    return [
      {
        id: dest.destinationId,
        name: dest.name,
        district: dest.district,
        category: dest.category,
        lat,
        lng,
        imageUrl: this.api.resolveImageUrl(dest.images[0]?.imageUrl, '/images/sigiriya.jpg'),
      },
    ];
  });

  protected readonly externalMapUrl = computed<string>(() => {
    const dest = this.destination();
    if (!dest || dest.latitude == null || dest.longitude == null) return 'https://www.openstreetmap.org';
    const lat = Number(dest.latitude);
    const lng = Number(dest.longitude);
    return `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lng.toFixed(5)}#map=13/${lat.toFixed(5)}/${lng.toFixed(5)}`;
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.isLoading.set(false);
      return;
    }

    this.api.get<DestinationDetailDto>(`/destinations/${id}`).subscribe({
      next: (res) => {
        this.destination.set(res.data);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });

    if (this.auth.currentRole() === 'CUSTOMER') {
      this.api.get<{ destinationId: number }[]>('/wishlists').subscribe({
        next: (res) => {
          this.isWishlisted.set((res.data ?? []).some((w) => w.destinationId === id));
        },
      });
    }
  }

  protected toggleWishlist(destinationId: number): void {
    if (this.isWishlisted()) {
      this.api.delete(`/wishlists/${destinationId}`).subscribe({
        next: () => {
          this.isWishlisted.set(false);
          this.toastMessage.set('Removed from your saved wishlist.');
        },
      });
    } else {
      this.api.post(`/wishlists/${destinationId}`, {}).subscribe({
        next: () => {
          this.isWishlisted.set(true);
          this.toastMessage.set('Destination saved to your wishlist!');
        },
      });
    }
  }
}
