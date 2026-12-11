import { Component, HostListener, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header class="navbar" [class.navbar--scrolled]="isScrolled()">
      <div class="navbar__inner container">
        <a routerLink="/" class="navbar__brand" aria-label="Ceylora Sri Lanka Home">
          <span class="navbar__brand-row">
            <span class="navbar__logo">SRI LANKA</span>
            <span class="navbar__line-h" aria-hidden="true"></span>
          </span>
          <span class="navbar__brand-sub">
            <span class="navbar__line-v" aria-hidden="true"></span>
            <span class="navbar__tagline">CEYLORA</span>
          </span>
        </a>

        <nav class="navbar__links" aria-label="Primary navigation">
          <a routerLink="/destinations" routerLinkActive="active">Destinations</a>
          <a routerLink="/hotels" routerLinkActive="active">Hotels</a>
          <a routerLink="/tours" routerLinkActive="active">Tours</a>
          <a routerLink="/guides" routerLinkActive="active">Local Guides</a>
          <a routerLink="/about" routerLinkActive="active">About</a>

          @if (auth.isAuthenticated()) {
            <a [routerLink]="auth.dashboardRoute()" routerLinkActive="active" class="navbar__cta">
              Dashboard
            </a>
            <button type="button" class="navbar__logout" (click)="auth.logout()">Logout</button>
          } @else {
            <a routerLink="/auth/login" routerLinkActive="active">Login</a>
            <a routerLink="/auth/register" routerLinkActive="active" class="navbar__cta">Join</a>
          }
        </nav>

        <button
          type="button"
          class="navbar__hamburger"
          [attr.aria-expanded]="mobileOpen()"
          aria-label="Toggle menu"
          (click)="mobileOpen.set(!mobileOpen())"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
      </div>

      @if (mobileOpen()) {
        <nav class="navbar__mobile" aria-label="Mobile navigation">
          <a routerLink="/" (click)="mobileOpen.set(false)">Home</a>
          <a routerLink="/destinations" (click)="mobileOpen.set(false)">Destinations</a>
          <a routerLink="/hotels" (click)="mobileOpen.set(false)">Hotels</a>
          <a routerLink="/tours" (click)="mobileOpen.set(false)">Tours</a>
          <a routerLink="/guides" (click)="mobileOpen.set(false)">Local Guides</a>
          <a routerLink="/about" (click)="mobileOpen.set(false)">About</a>

          @if (auth.isAuthenticated()) {
            <div class="navbar__mobile-actions">
              <a
                [routerLink]="auth.dashboardRoute()"
                class="btn btn--white-pill"
                (click)="mobileOpen.set(false)"
              >
                Dashboard
              </a>
              <button
                type="button"
                class="btn btn--outline"
                (click)="mobileOpen.set(false); auth.logout()"
              >
                Logout
              </button>
            </div>
          } @else {
            <div class="navbar__mobile-actions">
              <a routerLink="/auth/login" class="btn btn--outline" (click)="mobileOpen.set(false)">
                Login
              </a>
              <a
                routerLink="/auth/register"
                class="btn btn--white-pill"
                (click)="mobileOpen.set(false)"
              >
                Register
              </a>
            </div>
          }
        </nav>
      }
    </header>
  `,
  styles: `
    .navbar {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      z-index: 200;
      padding-block: 1.25rem;
      background: linear-gradient(to bottom, rgba(4, 24, 28, 0.72) 0%, rgba(4, 24, 28, 0) 100%);
      transition: background-color 0.25s ease, padding 0.25s ease, backdrop-filter 0.25s ease;
    }

    .navbar--scrolled {
      padding-block: 0.75rem;
      background: rgba(7, 36, 41, 0.9);
      backdrop-filter: blur(14px);
      border-bottom: 1px solid rgba(255, 255, 255, 0.12);
    }

    .navbar__inner {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1.5rem;
    }

    .navbar__brand {
      display: inline-flex;
      flex-direction: column;
      text-decoration: none;
      color: #ffffff;
    }

    .navbar__brand-row {
      display: inline-flex;
      align-items: center;
      gap: 0.75rem;
    }

    .navbar__logo {
      font-family: var(--font-display);
      font-size: 0.96rem;
      font-weight: 700;
      letter-spacing: 0.18em;
    }

    .navbar__line-h {
      width: 28px;
      height: 1px;
      background: rgba(255, 255, 255, 0.75);
    }

    .navbar__brand-sub {
      display: inline-flex;
      align-items: center;
      gap: 0.55rem;
      margin-top: 0.35rem;
      padding-left: 1.15rem;
    }

    .navbar__line-v {
      width: 1px;
      height: 18px;
      background: rgba(255, 255, 255, 0.65);
    }

    .navbar__tagline {
      font-size: 0.66rem;
      letter-spacing: 0.24em;
      color: rgba(255, 255, 255, 0.75);
      font-weight: 600;
    }

    .navbar__links {
      display: flex;
      align-items: center;
      gap: 1.5rem;
      padding-top: 0.15rem;

      a,
      .navbar__logout {
        color: rgba(255, 255, 255, 0.88);
        text-decoration: none;
        font-family: var(--font-display);
        font-weight: 600;
        font-size: 0.74rem;
        letter-spacing: 0.13em;
        text-transform: uppercase;
        padding-bottom: 0.25rem;
        border-bottom: 1.5px solid transparent;
        transition: color 0.18s ease, border-color 0.18s ease;
      }

      a:hover,
      a.active,
      .navbar__logout:hover {
        color: #ffffff;
        border-bottom-color: var(--color-gold);
      }
    }

    .navbar__logout {
      background: transparent;
      border: none;
      cursor: pointer;
    }

    .navbar__cta {
      padding: 0.42rem 1rem !important;
      border: 1px solid rgba(255, 255, 255, 0.65) !important;
      border-radius: 999px;

      &:hover {
        background: #ffffff;
        color: #111827 !important;
      }
    }

    .navbar__hamburger {
      display: none;
      flex-direction: column;
      justify-content: center;
      gap: 5px;
      width: 38px;
      height: 38px;
      background: transparent;
      border: none;
      cursor: pointer;
      padding: 6px;

      span {
        display: block;
        height: 2px;
        width: 100%;
        background: #ffffff;
        border-radius: 2px;
      }
    }

    .navbar__mobile {
      display: none;
    }

    @media (max-width: 960px) {
      .navbar__links {
        display: none;
      }

      .navbar__hamburger {
        display: flex;
      }

      .navbar__mobile {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        margin: 0.75rem 1.25rem 0;
        padding: 1.15rem;
        border-radius: 1rem;
        background: rgba(7, 36, 41, 0.94);
        backdrop-filter: blur(18px);
        border: 1px solid rgba(255, 255, 255, 0.14);

        > a {
          color: #ffffff;
          text-decoration: none;
          font-family: var(--font-display);
          font-size: 0.85rem;
          font-weight: 600;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          padding: 0.65rem 0.5rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }
      }

      .navbar__mobile-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.65rem;
        margin-top: 0.85rem;

        .btn--white-pill {
          padding: 0.62rem 1rem;
        }
      }
    }
  `,
})
export class Navbar {
  protected readonly auth = inject(AuthService);
  protected readonly isScrolled = signal(false);
  protected readonly mobileOpen = signal(false);

  @HostListener('window:scroll')
  onWindowScroll(): void {
    this.isScrolled.set(window.scrollY > 36);
  }
}
