import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import {
  LKR_PER_USD,
  SHOWCASE_DESTINATIONS,
  SHOWCASE_GUIDES,
  SHOWCASE_HOTELS,
  SHOWCASE_REVIEWS,
  SHOWCASE_TOURS,
  type ShowcaseTour,
} from '../../shared/data/showcase-data';

type PlannerTab = 'hotels' | 'tours' | 'guides';
type Currency = 'LKR' | 'USD';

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

  protected readonly featuredHotels = SHOWCASE_HOTELS;
  protected readonly featuredGuides = SHOWCASE_GUIDES;
  protected readonly reviews = SHOWCASE_REVIEWS;

  protected readonly matchingTours = computed(() => {
    const query = this.heroQuery().trim().toLowerCase();
    if (!query) {
      return SHOWCASE_TOURS.slice(0, 2);
    }

    return SHOWCASE_TOURS.filter(
      (tour) =>
        tour.title.toLowerCase().includes(query) ||
        tour.region.toLowerCase().includes(query) ||
        tour.departsFrom.toLowerCase().includes(query) ||
        tour.keywords.some((kw) => kw.includes(query))
    ).slice(0, 2);
  });

  protected readonly filteredDestinations = computed(() => {
    const category = this.selectedCategory();
    if (category === 'All') {
      return SHOWCASE_DESTINATIONS;
    }
    return SHOWCASE_DESTINATIONS.filter((d) => d.category === category);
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
    if (this.auth.currentRole() === 'CUSTOMER') {
      this.api.get<{ destinationId: number }[]>('/wishlists').subscribe({
        next: (res) => {
          this.wishlistIds.set((res.data ?? []).map((w) => w.destinationId));
        },
      });
    }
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
}
