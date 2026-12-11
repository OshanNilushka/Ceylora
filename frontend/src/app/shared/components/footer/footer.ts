import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-footer',
  imports: [RouterLink],
  template: `
    <footer class="footer">
      <div class="container footer__grid">
        <div class="footer__brand">
          <div class="footer__logo">SRI LANKA <span>—</span></div>
          <p class="footer__sub">CEYLORA</p>
          <p class="footer__desc">
            A centralised full-stack Sri Lankan travel discovery and booking platform connecting
            travellers with verified hotels, curated tour packages, and local tour guides.
          </p>
        </div>

        <div>
          <h4>Explore</h4>
          <ul>
            <li><a routerLink="/destinations">Destinations</a></li>
            <li><a routerLink="/hotels">Hotels &amp; Stays</a></li>
            <li><a routerLink="/tours">Tour Packages</a></li>
            <li><a routerLink="/guides">Local Guides</a></li>
          </ul>
        </div>

        <div>
          <h4>Platform</h4>
          <ul>
            <li><a routerLink="/about">About Ceylora</a></li>
            <li><a routerLink="/auth/login">Customer Login</a></li>
            <li><a routerLink="/auth/register">Register Provider</a></li>
            <li><a routerLink="/dashboard/customer">My Bookings</a></li>
          </ul>
        </div>

        <div>
          <h4>Popular Regions</h4>
          <ul>
            <li><a routerLink="/destinations">Sigiriya &amp; Cultural Triangle</a></li>
            <li><a routerLink="/destinations">Ella &amp; Hill Country</a></li>
            <li><a routerLink="/destinations">Mirissa &amp; South Coast</a></li>
            <li><a routerLink="/destinations">Yala National Park</a></li>
          </ul>
        </div>
      </div>

      <div class="footer__bar">
        <div class="container footer__bar-inner">
          <span>&copy; 2026 Ceylora · Explore Sri Lanka. Experience More.</span>
          <span>Angular · Express · TypeScript · PostgreSQL</span>
        </div>
      </div>
    </footer>
  `,
  styles: `
    .footer {
      background: #062529;
      color: #d6e8ea;
      margin-top: auto;
    }

    .footer__grid {
      display: grid;
      grid-template-columns: 1.6fr repeat(3, 1fr);
      gap: 2rem;
      padding-block: 3.5rem 2.75rem;
    }

    .footer__logo {
      font-family: var(--font-display);
      font-size: 1rem;
      font-weight: 700;
      letter-spacing: 0.18em;
      color: #ffffff;
    }

    .footer__sub {
      margin: 0.2rem 0 0.9rem;
      font-size: 0.7rem;
      letter-spacing: 0.24em;
      color: var(--color-gold);
      font-weight: 700;
    }

    .footer__desc {
      margin: 0;
      font-size: 0.88rem;
      line-height: 1.6;
      max-width: 340px;
      color: rgba(214, 232, 234, 0.78);
    }

    h4 {
      margin: 0 0 0.85rem;
      font-size: 0.78rem;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: #ffffff;
    }

    ul {
      list-style: none;
      padding: 0;
      margin: 0;
      display: grid;
      gap: 0.5rem;
    }

    a {
      color: rgba(214, 232, 234, 0.8);
      text-decoration: none;
      font-size: 0.88rem;

      &:hover {
        color: var(--color-gold);
      }
    }

    .footer__bar {
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      padding-block: 1.15rem;
      font-size: 0.8rem;
      color: rgba(214, 232, 234, 0.65);
    }

    .footer__bar-inner {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }

    @media (max-width: 860px) {
      .footer__grid {
        grid-template-columns: 1fr 1fr;
      }
    }

    @media (max-width: 540px) {
      .footer__grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class Footer {}
