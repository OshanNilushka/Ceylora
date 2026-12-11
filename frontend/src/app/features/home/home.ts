import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import type { PublicReviewDto } from '../../shared/components/service-reviews/service-reviews';
import {
  LKR_PER_USD,
  SHOWCASE_DESTINATIONS,
  SHOWCASE_GUIDES,
  SHOWCASE_HOTELS,
  SHOWCASE_REVIEWS,
  SHOWCASE_TOURS,
  type ShowcaseDestination,
  type ShowcaseGuide,
  type ShowcaseHotel,
  type ShowcaseReview,
  type ShowcaseTour,
} from '../../shared/data/showcase-data';

type PlannerTab = 'hotels' | 'tours' | 'guides';
type Currency = 'LKR' | 'USD';

interface LiveDestinationDto {
  destinationId: number;
  name: string;
  description: string;
  district: string;
  category: string;
  images: { imageUrl: string; altText?: string }[];
}

interface LiveHotelDto {
  hotelId: number;
  name: string;
  description: string;
  address: string;
  imageUrl?: string | null;
  destination: {
    name: string;
    district: string;
    images: { imageUrl: string; altText?: string }[];
  };
  rooms: { pricePerNight: string | number; facilities: string[] }[];
}

interface LiveTourDto {
  tourId: number;
  title: string;
  description: string;
  duration: string;
  price: string | number;
  capacity: number;
  meetingDetails?: string | null;
  imageUrl?: string | null;
  destination: {
    name: string;
    district: string;
    images: { imageUrl: string; altText?: string }[];
  };
}

interface LiveGuideDto {
  guideId: number;
  bio: string;
  languages: string[];
  experience: string;
  serviceArea: string;
  dailyRate: string | number;
  profileImage?: string | null;
  user: { fullName: string };
}

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  protected readonly heroQuickTags = ['Sigiriya', 'Ella', 'Yala', 'Galle', 'Mirissa'];
  protected readonly destinationCategories = [
    'All',
    'Cultural & Historical',
    'Hill Country',
    'Beach',
    'Wildlife',
  ];

  // Hero glassmorphic live search state
  protected readonly heroQuery = signal('Sigiriya');

  // Floating multi-service trip planner state
  protected readonly activePlannerTab = signal<PlannerTab>('hotels');
  protected readonly plannerDestination = signal('All Sri Lanka');
  protected readonly plannerDate = signal('');
  protected readonly plannerGuests = signal(2);

  // Currency switcher (local LKR vs international USD)
  protected readonly currency = signal<Currency>('LKR');

  // Bento destination filter + interactive wishlist state
  protected readonly selectedCategory = signal('All');
  protected readonly wishlistIds = signal<number[]>([1, 2]);

  // Quick-view / booking estimator modal state
  protected readonly previewTour = signal<ShowcaseTour | null>(null);
  protected readonly modalGuests = signal(2);
  protected readonly requestSubmitted = signal(false);

  // Live database-backed signals (seeded with fallback showcase items for zero flicker)
  protected readonly destinations = signal<ShowcaseDestination[]>(SHOWCASE_DESTINATIONS);
  protected readonly tours = signal<ShowcaseTour[]>(SHOWCASE_TOURS);
  protected readonly featuredHotels = signal<ShowcaseHotel[]>(SHOWCASE_HOTELS);
  protected readonly featuredGuides = signal<ShowcaseGuide[]>(SHOWCASE_GUIDES);
  protected readonly reviews = signal<ShowcaseReview[]>(SHOWCASE_REVIEWS);

  protected readonly matchingTours = computed(() => {
    const query = this.heroQuery().trim().toLowerCase();
    const allTours = this.tours();
    if (!query) {
      return allTours.slice(0, 2);
    }

    return allTours
      .filter(
        (tour) =>
          tour.title.toLowerCase().includes(query) ||
          tour.region.toLowerCase().includes(query) ||
          tour.departsFrom.toLowerCase().includes(query) ||
          tour.keywords.some((kw) => kw.includes(query))
      )
      .slice(0, 2);
  });

  protected readonly filteredDestinations = computed(() => {
    const category = this.selectedCategory();
    const list = this.destinations();
    if (category === 'All') {
      return list;
    }
    return list.filter((d) => d.category === category);
  });

  protected readonly wishlistCount = computed(() => this.wishlistIds().length);

  protected readonly modalEstimatedTotal = computed(() => {
    const tour = this.previewTour();
    if (!tour) {
      return 0;
    }
    return tour.priceLkr * this.modalGuests();
  });

  constructor(private readonly router: Router) {}

  ngOnInit(): void {
    this.syncLiveCatalog();

    if (this.auth.currentRole() === 'CUSTOMER') {
      this.api.get<{ destinationId: number }[]>('/wishlists').subscribe({
        next: (res) => {
          this.wishlistIds.set((res.data ?? []).map((w) => w.destinationId));
        },
      });
    }
  }

  protected starsText(rating: number): string {
    const clamped = Math.max(1, Math.min(5, Math.round(rating)));
    return '★'.repeat(clamped) + '☆'.repeat(5 - clamped);
  }

  protected onHeroSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.heroQuery.set(target.value);
  }

  protected onHeroSearchSubmit(event: Event): void {
    event.preventDefault();
    void this.router.navigate(['/tours']);
  }

  protected selectQuickTag(tag: string): void {
    this.heroQuery.set(tag);
  }

  protected onPlannerDestinationChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.plannerDestination.set(target.value);
  }

  protected onPlannerDateChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.plannerDate.set(target.value);
  }

  protected adjustGuests(delta: number): void {
    const next = Math.min(12, Math.max(1, this.plannerGuests() + delta));
    this.plannerGuests.set(next);
  }

  protected submitPlanner(event: Event): void {
    event.preventDefault();
    const tab = this.activePlannerTab();
    void this.router.navigate([`/${tab}`]);
  }

  protected toggleWishlist(destinationId: number): void {
    const exists = this.wishlistIds().includes(destinationId);
    this.wishlistIds.update((current) =>
      exists ? current.filter((id) => id !== destinationId) : [...current, destinationId]
    );

    if (this.auth.currentRole() === 'CUSTOMER') {
      if (exists) {
        this.api.delete(`/wishlists/${destinationId}`).subscribe();
      } else {
        this.api.post(`/wishlists/${destinationId}`, {}).subscribe();
      }
    }
  }

  protected isWishlisted(destinationId: number): boolean {
    return this.wishlistIds().includes(destinationId);
  }

  protected formatPrice(amountLkr: number): string {
    if (this.currency() === 'USD') {
      const usd = Math.round(amountLkr / LKR_PER_USD);
      return `USD $${usd.toLocaleString()}`;
    }
    return `LKR ${amountLkr.toLocaleString()}`;
  }

  protected openTourPreview(tour: ShowcaseTour, event: Event): void {
    event.preventDefault();
    this.previewTour.set(tour);
    this.modalGuests.set(2);
    this.requestSubmitted.set(false);
  }

  protected closeTourPreview(): void {
    this.previewTour.set(null);
    this.requestSubmitted.set(false);
  }

  protected adjustModalGuests(delta: number): void {
    const max = this.previewTour()?.maxGuests ?? 10;
    this.modalGuests.set(Math.min(max, Math.max(1, this.modalGuests() + delta)));
  }

  protected submitDemoEstimate(): void {
    this.requestSubmitted.set(true);
  }

  private syncLiveCatalog(): void {
    // 1. Live Published Destinations
    this.api.get<LiveDestinationDto[]>('/destinations', { limit: 12 }).subscribe({
      next: (res) => {
        const live = res.data ?? [];
        if (live.length > 0) {
          this.destinations.set(
            live.map((d) => ({
              id: d.destinationId,
              name: d.name,
              district: d.district,
              province: 'Sri Lanka',
              category: d.category as ShowcaseDestination['category'],
              bestTime: 'Year-round',
              description: d.description,
              imageUrl: this.api.resolveImageUrl(d.images[0]?.imageUrl, '/images/sigiriya.jpg'),
              altText: d.images[0]?.altText ?? d.name,
              highlight: d.category,
            }))
          );
        }
      },
    });

    // 2. Live Approved Hotels
    this.api.get<LiveHotelDto[]>('/hotels', { limit: 6 }).subscribe({
      next: (res) => {
        const live = res.data ?? [];
        if (live.length > 0) {
          this.featuredHotels.set(
            live.map((h) => {
              const lowestRoom = h.rooms[0];
              const price = lowestRoom ? Number(lowestRoom.pricePerNight) : 32000;
              const amenities =
                lowestRoom && lowestRoom.facilities.length > 0
                  ? lowestRoom.facilities
                  : ['Approved Stay', 'Free Wi-Fi', 'Breakfast'];
              return {
                id: h.hotelId,
                name: h.name,
                location: `${h.destination.name}, ${h.destination.district}`,
                district: h.destination.district,
                pricePerNightLkr: price,
                rating: 4.9,
                reviewCount: h.rooms.length,
                description: h.description,
                imageUrl: this.api.resolveImageUrl(
                  h.imageUrl || h.destination.images[0]?.imageUrl,
                  '/images/boutique-hotel.jpg'
                ),
                altText: h.name,
                amenities,
              };
            })
          );
        }
      },
    });

    // 3. Live Approved Tours (feeds Hero Glass Finder too)
    this.api.get<LiveTourDto[]>('/tours', { limit: 12 }).subscribe({
      next: (res) => {
        const live = res.data ?? [];
        if (live.length > 0) {
          this.tours.set(
            live.map((t) => {
              const price = Number(t.price);
              return {
                id: t.tourId,
                title: t.title,
                region: `${t.destination.name} · ${t.destination.district}`,
                duration: t.duration,
                departsFrom: t.meetingDetails || `${t.destination.district}, Sri Lanka`,
                priceLkr: price,
                priceLabel: `From LKR ${price.toLocaleString()}`,
                rating: 4.9,
                maxGuests: t.capacity,
                description: t.description,
                highlights: [
                  `Destination: ${t.destination.name}`,
                  `Duration: ${t.duration}`,
                  `Verified local guide · Max ${t.capacity} guests`,
                ],
                imageUrl: this.api.resolveImageUrl(
                  t.imageUrl || t.destination.images[0]?.imageUrl,
                  '/images/sigiriya.jpg'
                ),
                altText: t.title,
                keywords: [
                  t.title.toLowerCase(),
                  t.destination.name.toLowerCase(),
                  t.destination.district.toLowerCase(),
                ],
              };
            })
          );
        }
      },
    });

    // 4. Live Approved Local Guides
    this.api.get<LiveGuideDto[]>('/guides', { limit: 4 }).subscribe({
      next: (res) => {
        const live = res.data ?? [];
        if (live.length > 0) {
          this.featuredGuides.set(
            live.map((g) => ({
              id: g.guideId,
              name: g.user.fullName,
              serviceArea: g.serviceArea,
              languages: g.languages,
              experience: g.experience,
              dailyRateLkr: Number(g.dailyRate),
              rating: 4.9,
              bio: g.bio,
              imageUrl: this.api.resolveImageUrl(g.profileImage, '/images/local-guide-tour.jpg'),
              altText: g.user.fullName,
            }))
          );
        }
      },
    });

    // 5. Live Approved Reviews
    this.api.get<PublicReviewDto[]>('/reviews').subscribe({
      next: (res) => {
        const live = res.data ?? [];
        if (live.length > 0) {
          this.reviews.set(
            live.slice(0, 6).map((r) => ({
              id: r.reviewId,
              author: r.authorName,
              country: 'Verified Ceylora Traveller',
              serviceType:
                r.serviceType === 'HOTEL'
                  ? 'Hotel Stay'
                  : r.serviceType === 'TOUR'
                    ? 'Guided Tour'
                    : 'Local Guide',
              serviceName: r.serviceName,
              rating: r.rating,
              comment: r.comment,
              dateLabel: new Date(r.createdAt).toLocaleDateString(),
            }))
          );
        }
      },
    });
  }
}
