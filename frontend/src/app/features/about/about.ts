import { Component } from '@angular/core';

@Component({
  selector: 'app-about',
  template: `
    <section class="page-banner">
      <img
        src="/images/mirissa-beach.jpg"
        alt="Mirissa Beach palm headland at golden sunset in Sri Lanka"
        class="page-banner__img"
      />
      <div class="page-banner__overlay"></div>
      <div class="container page-banner__content">
        <p class="page-banner__eyebrow">Our Vision</p>
        <h1>About Ceylora</h1>
        <p>Bringing Sri Lankan destinations, verified stays, tours, and local guides into one trusted platform.</p>
      </div>
    </section>

    <section class="container page about-grid">
      <div>
        <h2>One Platform for Exploring Sri Lanka</h2>
        <p>
          Ceylora connects local and international travellers with Sri Lanka’s rich cultural heritage,
          hill-country landscapes, tropical beaches, and wildlife parks — while giving independent
          hotels and licensed local guides a structured dashboard to manage listings and booking requests.
        </p>
      </div>
      <div class="about-gallery">
        <img src="/images/sigiriya.jpg" alt="Sigiriya Rock Fortress at sunrise" loading="lazy" />
        <img src="/images/yala-safari.jpg" alt="Wild Sri Lankan elephant in Yala National Park" loading="lazy" />
      </div>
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
      background: linear-gradient(to top, rgba(7, 45, 50, 0.88), rgba(7, 45, 50, 0.3));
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
        max-width: 600px;
        opacity: 0.92;
      }
    }

    .page-banner__eyebrow {
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #fde68a;
    }

    .about-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 2rem;
      align-items: center;

      h2 {
        margin-top: 0;
        color: var(--color-primary-dark);
      }

      p {
        color: var(--color-text-muted);
        line-height: 1.7;
      }
    }

    .about-gallery {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;

      img {
        width: 100%;
        aspect-ratio: 4 / 3;
        object-fit: cover;
        border-radius: 0.85rem;
        box-shadow: 0 10px 24px rgba(10, 70, 77, 0.12);
      }
    }
  `,
})
export class About {}
