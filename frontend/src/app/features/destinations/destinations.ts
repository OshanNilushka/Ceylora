import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { Pagination, type PaginationMeta } from '../../shared/components/pagination/pagination';
import {
  SriLankaMap,
  type SriLankaMapPin,
} from '../../shared/components/sri-lanka-map/sri-lanka-map';

interface ApiDestination {
  destinationId: number;
  name: string;
  description: string;
  district: string;
  category: string;
  latitude?: string | number | null;
  longitude?: string | number | null;
  images: { imageUrl: string; altText?: string }[];
}

@Component({
  selector: 'app-destinations',
  imports: [RouterLink, Pagination, SriLankaMap],
  template: `
    <section class="page-banner">
      <img
        src="/images/ella-nine-arches.jpg"
        alt="Nine Arches Bridge in Ella surrounded by misty Sri Lankan tea hills"
        class="page-banner__img"
      />
      <div class="page-banner__overlay"></div>
      <div class="container page-banner__content">
        <p class="page-banner__eyebrow">Discover the Island</p>
        <h1>Sri Lankan Destinations</h1>
        <p>Browse live published destinations, search by district or keyword, and open full travel guides.</p>
      </div>
    </section>

    <section class="container page">
      <div class="toolbar">
        <form class="search-row" (submit)="onSearchSubmit($event)">
          <input
            type="search"
            class="search-input"
            placeholder="Search destinations or districts (e.g., Sigiriya, Ella, Galle, Matale)..."
            [value]="searchQuery()"
            (input)="searchQuery.set($any($event.target).value)"
            aria-label="Search destinations"
          />
          <button type="submit" class="btn btn--primary">Search</button>
        </form>

        <div class="filter-pills" role="group" aria-label="Filter by category">
          @for (cat of categories; track cat) {
            <button
              type="button"
              class="pill"
              [class.pill--active]="selectedCategory() === cat"
              (click)="selectCategory(cat)"
            >
              {{ cat }}
            </button>
          }
          <button
            type="button"
            class="pill pill--map"
            [class.pill--active]="showMap()"
            (click)="showMap.set(!showMap())"
          >
            {{ showMap() ? 'Hide Island Map' : 'Show Interactive Sri Lanka Map' }}
          </button>
        </div>
      </div>

      @if (showMap() && mapPins().length > 0) {
        <div class="map-explorer">
          <div class="map-explorer__head">
            <div>
              <strong>Interactive Sri Lanka Destinations Map (Leaflet · OpenStreetMap)</strong>
              <p>Click any pin to preview the destination and open its full travel guide.</p>
            </div>
            <span class="map-explorer__count">{{ mapPins().length }} Pinned Destinations</span>
          </div>
          <app-sri-lanka-map
            [pins]="mapPins()"
            height="410px"
            [showLinkButton]="true"
          />
        </div>
      }

      @if (toastMessage()) {
        <div class="dash-toast" role="status">{{ toastMessage() }}</div>
      }

      @if (isLoading()) {
        <p class="empty-state">Loading destinations from PostgreSQL...</p>
      } @else {
        <div class="gallery-grid">
          @for (dest of destinations(); track dest.destinationId) {
            <article class="dest-card">
              <div class="dest-card__media">
                <a [routerLink]="['/destinations', dest.destinationId]">
                  <img
                    [src]="api.resolveImageUrl(dest.images[0]?.imageUrl, '/images/sigiriya.jpg')"
                    [alt]="dest.images[0]?.altText || dest.name"
                    loading="lazy"
                  />
                </a>
                <span class="dest-card__badge">{{ dest.category }}</span>
                @if (auth.currentRole() === 'CUSTOMER') {
                  <button
                    type="button"
                    class="wish-btn"
                    [class.wish-btn--saved]="savedIds().includes(dest.destinationId)"
                    (click)="toggleWishlist(dest.destinationId, dest.name)"
                    [attr.aria-label]="savedIds().includes(dest.destinationId) ? 'Remove from wishlist' : 'Save to wishlist'"
                  >
                    {{ savedIds().includes(dest.destinationId) ? '♥' : '♡' }}
                  </button>
                }
              </div>
              <div class="dest-card__body">
                <p class="dest-card__meta">{{ dest.district }} District</p>
                <h2>
                  <a [routerLink]="['/destinations', dest.destinationId]">{{ dest.name }}</a>
                </h2>
                <p class="dest-card__desc">{{ dest.description }}</p>
                <div class="dest-card__footer">
                  <a [routerLink]="['/destinations', dest.destinationId]" class="section__link">
                    View Details &amp; Stays &rarr;
                  </a>
                </div>
              </div>
            </article>
          } @empty {
            <p class="empty-state">No published destinations matched your search.</p>
          }
        </div>

        <app-pagination
          [page]="meta().page"
          [limit]="meta().limit"
          [total]="meta().total"
          [totalPages]="meta().totalPages"
          [hasPrev]="meta().hasPrev"
          [hasNext]="meta().hasNext"
          (pageChange)="onPageChange($event)"
          (limitChange)="onLimitChange($event)"
        />
      }
    </section>
  `,
  styles: `
    .page-banner {
      position: relative;
      min-height: 270px;
      display: flex;
      align-items: flex-end;
      color: #ffffff;
      overflow: hidden;
      padding-block: 2.5rem;
    }

    .page-banner__img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .page-banner__overlay {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, rgba(7, 45, 50, 0.88), rgba(7, 45, 50, 0.35));
    }

    .page-banner__content {
      position: relative;
      z-index: 1;

      h1 {
        margin: 0.25rem 0 0.5rem;
        font-size: clamp(1.85rem, 3.5vw, 2.75rem);
      }

      p {
        margin: 0;
        max-width: 620px;
        opacity: 0.92;
      }
    }

    .page-banner__eyebrow {
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--color-gold);
    }

    .toolbar {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      margin-bottom: 2rem;
    }

    .search-row {
      display: flex;
      gap: 0.65rem;
      max-width: 580px;
    }

    .search-input {
      flex: 1;
      padding: 0.75rem 1rem;
      border-radius: 999px;
      border: 1px solid var(--color-border);
      background: var(--color-surface);
      font-size: 0.95rem;
      color: var(--color-text);
    }

    .filter-pills {
      display: flex;
      gap: 0.55rem;
      flex-wrap: wrap;
    }

    .pill {
      border: 1px solid var(--color-border);
      background: var(--color-surface);
      color: var(--color-text);
      padding: 0.45rem 0.95rem;
      border-radius: 999px;
      font-size: 0.86rem;
      font-weight: 600;
      cursor: pointer;

      &:hover,
      &.pill--active {
        background: var(--color-primary);
        border-color: var(--color-primary);
        color: #ffffff;
      }
    }

    .pill--map {
      margin-left: auto;
      border-color: var(--color-primary);
      color: var(--color-primary-dark);
    }

    .map-explorer {
      margin-bottom: 2rem;
      padding: 1.15rem;
      border-radius: 1rem;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      box-shadow: 0 10px 26px rgba(10, 70, 77, 0.08);
    }

    .map-explorer__head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
      margin-bottom: 0.85rem;

      strong {
        color: var(--color-primary-dark);
        font-size: 0.98rem;
      }

      p {
        margin: 0.15rem 0 0;
        font-size: 0.82rem;
        color: var(--color-text-muted);
      }
    }

    .map-explorer__count {
      font-size: 0.76rem;
      font-weight: 700;
      padding: 0.25rem 0.7rem;
      border-radius: 999px;
      background: #e6f2f2;
      color: var(--color-primary-dark);
    }

    .gallery-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
      gap: 1.5rem;
    }

    .dest-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1rem;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      transition: transform 0.2s ease, box-shadow 0.2s ease;

      &:hover {
        transform: translateY(-4px);
        box-shadow: 0 14px 32px rgba(10, 70, 77, 0.12);

        img {
          transform: scale(1.06);
        }
      }
    }

    .dest-card__media {
      position: relative;
      aspect-ratio: 4 / 3;
      overflow: hidden;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        transition: transform 0.45s ease;
      }
    }

    .dest-card__badge {
      position: absolute;
      top: 0.75rem;
      left: 0.75rem;
      padding: 0.25rem 0.7rem;
      border-radius: 999px;
      background: rgba(10, 70, 77, 0.85);
      color: #ffffff;
      font-size: 0.75rem;
      font-weight: 600;
    }

    .wish-btn {
      position: absolute;
      top: 0.75rem;
      right: 0.75rem;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.55);
      background: rgba(6, 35, 40, 0.55);
      color: #ffffff;
      font-size: 1.05rem;
      cursor: pointer;

      &.wish-btn--saved {
        background: #ffffff;
        color: #e11d48;
      }
    }

    .dest-card__body {
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      flex: 1;

      h2 {
        margin: 0.25rem 0 0.5rem;
        font-size: 1.18rem;

        a {
          color: var(--color-primary-dark);
          text-decoration: none;

          &:hover {
            color: var(--color-primary);
          }
        }
      }
    }

    .dest-card__meta {
      margin: 0;
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--color-primary);
    }

    .dest-card__desc {
      margin: 0;
      font-size: 0.92rem;
      color: var(--color-text-muted);
      line-height: 1.55;
      flex: 1;
    }

    .dest-card__footer {
      margin-top: 1rem;
      padding-top: 0.85rem;
      border-top: 1px solid var(--color-border);
    }

    .empty-state {
      color: var(--color-text-muted);
    }
  `,
})
export class Destinations implements OnInit {
  protected readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);

  protected readonly categories = [
    'All',
    'Cultural & Historical',
    'Hill Country',
    'Beach',
    'Wildlife',
    'Adventure',
  ];

  protected readonly destinations = signal<ApiDestination[]>([]);
  protected readonly searchQuery = signal('');
  protected readonly selectedCategory = signal('All');
  protected readonly page = signal(1);
  protected readonly limit = signal(6);
  protected readonly meta = signal<PaginationMeta>({
    page: 1,
    limit: 6,
    total: 0,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  });
  protected readonly isLoading = signal(true);
  protected readonly showMap = signal(true);
  protected readonly savedIds = signal<number[]>([]);
  protected readonly toastMessage = signal<string | null>(null);

  protected readonly mapPins = computed<SriLankaMapPin[]>(() =>
    this.destinations()
      .filter((d) => d.latitude != null && d.longitude != null)
      .map((d) => ({
        id: d.destinationId,
        name: d.name,
        district: d.district,
        category: d.category,
        lat: Number(d.latitude),
        lng: Number(d.longitude),
        imageUrl: this.api.resolveImageUrl(d.images[0]?.imageUrl, '/images/sigiriya.jpg'),
      }))
      .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
  );

  ngOnInit(): void {
    this.loadDestinations();
    if (this.auth.currentRole() === 'CUSTOMER') {
      this.api.get<{ destinationId: number }[]>('/wishlists').subscribe({
        next: (res) => this.savedIds.set((res.data ?? []).map((w) => w.destinationId)),
      });
    }
  }

  protected onSearchSubmit(event: Event): void {
    event.preventDefault();
    this.page.set(1);
    this.loadDestinations();
  }

  protected selectCategory(category: string): void {
    this.selectedCategory.set(category);
    this.page.set(1);
    this.loadDestinations();
  }

  protected onPageChange(nextPage: number): void {
    this.page.set(nextPage);
    this.loadDestinations();
  }

  protected onLimitChange(nextLimit: number): void {
    this.limit.set(nextLimit);
    this.page.set(1);
    this.loadDestinations();
  }

  protected toggleWishlist(destinationId: number, name: string): void {
    const isSaved = this.savedIds().includes(destinationId);
    if (isSaved) {
      this.api.delete(`/wishlists/${destinationId}`).subscribe({
        next: () => {
          this.savedIds.update((list) => list.filter((id) => id !== destinationId));
          this.toastMessage.set(`Removed "${name}" from your wishlist.`);
        },
      });
    } else {
      this.api.post(`/wishlists/${destinationId}`, {}).subscribe({
        next: () => {
          this.savedIds.update((list) => [...list, destinationId]);
          this.toastMessage.set(`Saved "${name}" to your wishlist!`);
        },
      });
    }
  }

  private loadDestinations(): void {
    this.isLoading.set(true);
    const params: Record<string, string | number> = {
      page: this.page(),
      limit: this.limit(),
    };
    if (this.searchQuery().trim()) params['q'] = this.searchQuery().trim();
    if (this.selectedCategory() !== 'All') params['category'] = this.selectedCategory();

    this.api.get<ApiDestination[]>('/destinations', params).subscribe({
      next: (res) => {
        this.destinations.set(res.data ?? []);
        if (res.meta) {
          this.meta.set(res.meta as PaginationMeta);
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }
}
