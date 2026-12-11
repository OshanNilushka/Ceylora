import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

interface SidebarSectionItem {
  id: string;
  label: string;
}

@Component({
  selector: 'app-dashboard-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="dashboard">
      <aside class="dashboard__sidebar">
        <div class="sidebar__top">
          <div class="sidebar__banner">
            <img
              src="/images/aerial-sri-lanka-coast.jpg"
              alt="Sri Lankan coastline"
              class="sidebar__banner-img"
            />
            <div class="sidebar__banner-scrim"></div>
            <div class="sidebar__banner-brand">
              <a routerLink="/" class="dashboard__brand">SRI LANKA —</a>
              <p class="dashboard__sub">CEYLORA</p>
            </div>
          </div>

          @if (auth.currentUser(); as user) {
            <a routerLink="/dashboard/profile" class="dashboard__user" title="Open My Profile">
              <div class="dashboard__avatar">{{ initials() }}</div>
              <div class="dashboard__user-meta">
                <strong>{{ user.fullName }}</strong>
                <span>{{ user.email }}</span>
                <span class="dashboard__role">{{ user.role.replace('_', ' ') }}</span>
              </div>
            </a>
          }

          <p class="dashboard__section-label">{{ menuHeading() }}</p>
          <nav class="dashboard__nav" aria-label="Dashboard sections">
            @for (item of sectionLinks(); track item.id) {
              <button
                type="button"
                class="dashboard__nav-btn"
                [class.active]="activeSection() === item.id && !isOnProfilePage()"
                (click)="scrollToSection(item.id)"
              >
                <span>{{ item.label }}</span>
              </button>
            }

            <a
              routerLink="/dashboard/profile"
              routerLinkActive="active"
              (click)="activeSection.set('profile')"
            >
              My Profile &amp; Security
            </a>
          </nav>

          @if (auth.currentRole() === 'ADMIN') {
            <p class="dashboard__section-label">Role Views</p>
            <nav class="dashboard__nav" aria-label="Switch admin view">
              <a routerLink="/dashboard/admin" routerLinkActive="active">Admin Console</a>
              <a routerLink="/dashboard/hotel-owner" routerLinkActive="active">Hotel Owner View</a>
              <a routerLink="/dashboard/guide" routerLinkActive="active">Guide View</a>
              <a routerLink="/dashboard/customer" routerLinkActive="active">Customer View</a>
            </nav>
          }
        </div>

        <div class="sidebar__footer">
          <button type="button" class="btn btn--outline dashboard__logout" (click)="auth.logout()">
            Sign Out
          </button>
        </div>
      </aside>

      <main class="dashboard__content">
        <router-outlet />
      </main>
    </div>
  `,
  styles: `
    .dashboard {
      min-height: 100vh;
      display: grid;
      grid-template-columns: 280px 1fr;
    }

    .dashboard__sidebar {
      background: #062529;
      color: #ffffff;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border-right: 1px solid rgba(255, 255, 255, 0.08);
      position: sticky;
      top: 0;
      height: 100vh;
      overflow-y: auto;
    }

    .sidebar__banner {
      position: relative;
      height: 112px;
      padding: 1.25rem 1.35rem;
      display: flex;
      align-items: flex-end;
      overflow: hidden;
    }

    .sidebar__banner-img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .sidebar__banner-scrim {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, #062529 0%, rgba(6, 37, 41, 0.45) 100%);
    }

    .sidebar__banner-brand {
      position: relative;
      z-index: 1;
    }

    .dashboard__brand {
      font-family: var(--font-display);
      font-size: 0.98rem;
      font-weight: 700;
      letter-spacing: 0.16em;
      color: #ffffff;
      text-decoration: none;
    }

    .dashboard__sub {
      margin: 0.2rem 0 0;
      font-size: 0.66rem;
      letter-spacing: 0.24em;
      color: var(--color-gold);
      font-weight: 700;
    }

    .dashboard__user {
      margin: 1rem 1.15rem 1.25rem;
      padding: 0.85rem;
      border-radius: 0.85rem;
      background: rgba(255, 255, 255, 0.07);
      border: 1px solid rgba(255, 255, 255, 0.12);
      display: flex;
      align-items: center;
      gap: 0.75rem;
      color: #ffffff;
      text-decoration: none;
      transition: background-color 0.18s ease, border-color 0.18s ease;

      &:hover {
        background: rgba(255, 255, 255, 0.13);
        border-color: rgba(245, 209, 66, 0.45);
      }
    }

    .dashboard__avatar {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      background: var(--color-primary);
      color: #ffffff;
      font-family: var(--font-display);
      font-weight: 800;
      font-size: 0.88rem;
      display: grid;
      place-items: center;
      flex-shrink: 0;
      border: 1.5px solid rgba(245, 209, 66, 0.55);
    }

    .dashboard__user-meta {
      min-width: 0;

      strong {
        display: block;
        font-size: 0.88rem;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      span {
        display: block;
        font-size: 0.74rem;
        opacity: 0.75;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }

    .dashboard__role {
      display: inline-block !important;
      margin-top: 0.35rem;
      padding: 0.14rem 0.55rem;
      border-radius: 999px;
      background: rgba(245, 209, 66, 0.18);
      color: var(--color-gold);
      font-size: 0.64rem !important;
      font-weight: 700;
      letter-spacing: 0.08em;
      opacity: 1 !important;
    }

    .dashboard__section-label {
      margin: 1.15rem 1.35rem 0.5rem;
      font-size: 0.68rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: rgba(255, 255, 255, 0.45);
    }

    .dashboard__nav {
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
      padding-inline: 0.85rem;

      a,
      .dashboard__nav-btn {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        text-align: left;
        background: transparent;
        border: none;
        border-left: 3px solid transparent;
        color: #d9efef;
        text-decoration: none;
        padding: 0.64rem 0.85rem;
        border-radius: 0.6rem;
        font-family: inherit;
        font-size: 0.88rem;
        font-weight: 500;
        cursor: pointer;
        transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;

        &:hover,
        &.active {
          background: rgba(255, 255, 255, 0.12);
          color: #ffffff;
        }

        &.active {
          border-left-color: var(--color-gold);
          font-weight: 600;
        }
      }
    }

    .sidebar__footer {
      padding: 1.25rem;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }

    .dashboard__logout {
      width: 100%;
    }

    .dashboard__content {
      padding: clamp(1.25rem, 2.5vw, 2.25rem);
      background: var(--color-bg);
      min-width: 0;
    }

    @media (max-width: 900px) {
      .dashboard {
        grid-template-columns: 1fr;
      }

      .dashboard__sidebar {
        position: static;
        height: auto;
      }
    }
  `,
})
export class DashboardLayout {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly activeSection = signal('overview');

  protected readonly menuHeading = computed(() => {
    switch (this.auth.currentRole()) {
      case 'HOTEL_OWNER':
        return 'Hotel Management';
      case 'GUIDE':
        return 'Guide Workspace';
      case 'ADMIN':
        return 'Admin Controls';
      case 'CUSTOMER':
      default:
        return 'Customer Dashboard';
    }
  });

  protected readonly sectionLinks = computed<SidebarSectionItem[]>(() => {
    switch (this.auth.currentRole()) {
      case 'HOTEL_OWNER':
        return [
          { id: 'overview', label: 'Overview & KPIs' },
          { id: 'reservations', label: 'Booking Requests' },
          { id: 'properties', label: 'My Hotels & Rooms' },
        ];
      case 'GUIDE':
        return [
          { id: 'overview', label: 'Overview & KPIs' },
          { id: 'enquiries', label: 'Booking Requests' },
          { id: 'tours', label: 'My Tour Packages' },
          { id: 'guide-profile', label: 'Public Guide Listing' },
        ];
      case 'ADMIN':
        return [
          { id: 'overview', label: 'Platform Overview' },
          { id: 'approvals', label: 'Listing Approvals' },
          { id: 'bookings', label: 'Bookings Monitor' },
          { id: 'users', label: 'User Accounts' },
          { id: 'reviews', label: 'Review Moderation' },
          { id: 'destinations', label: 'Destinations' },
        ];
      case 'CUSTOMER':
      default:
        return [
          { id: 'overview', label: 'Overview & Stats' },
          { id: 'explore', label: 'Explore & Book' },
          { id: 'bookings', label: 'My Bookings' },
          { id: 'wishlists', label: 'Saved Wishlists' },
        ];
    }
  });

  protected readonly initials = computed(() => {
    const name = this.auth.currentUser()?.fullName?.trim() ?? 'CY';
    const parts = name.split(/\s+/);
    return parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
  });

  protected isOnProfilePage(): boolean {
    return this.router.url.startsWith('/dashboard/profile');
  }

  protected scrollToSection(sectionId: string): void {
    this.activeSection.set(sectionId);
    const targetRoute = this.auth.dashboardRoute();

    if (this.isOnProfilePage()) {
      void this.router.navigate([targetRoute]).then(() => {
        setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      });
      return;
    }

    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
