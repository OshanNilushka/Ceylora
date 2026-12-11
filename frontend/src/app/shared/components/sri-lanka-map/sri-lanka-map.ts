import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import * as L from 'leaflet';

export interface SriLankaMapPin {
  id: number;
  name: string;
  district: string;
  category: string;
  lat: number;
  lng: number;
  imageUrl?: string;
}

@Component({
  selector: 'app-sri-lanka-map',
  template: `
    <div
      #mapContainer
      class="ceylora-map"
      [style.height]="height()"
      role="region"
      aria-label="Interactive OpenStreetMap of Sri Lankan destinations"
    ></div>
  `,
  styles: `
    .ceylora-map {
      width: 100%;
      border-radius: 0.9rem;
      overflow: hidden;
      border: 1px solid var(--color-border);
      background: #e9f2f2;
      z-index: 1;
    }

    :host ::ng-deep .ceylora-pin {
      background: transparent;
      border: none;
    }

    :host ::ng-deep .ceylora-pin__marker {
      width: 34px;
      height: 34px;
      border-radius: 50% 50% 50% 0;
      background: #0d5c63;
      border: 3px solid #f4c469;
      transform: rotate(-45deg);
      box-shadow: 0 8px 18px rgba(6, 35, 40, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    :host ::ng-deep .ceylora-pin__dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: #ffffff;
      transform: rotate(45deg);
    }

    :host ::ng-deep .ceylora-popup {
      font-family: inherit;
      min-width: 195px;

      img {
        width: 100%;
        height: 95px;
        object-fit: cover;
        border-radius: 0.45rem;
        margin-bottom: 0.45rem;
        display: block;
      }

      strong {
        display: block;
        color: #073338;
        font-size: 0.92rem;
        margin-bottom: 0.15rem;
      }

      span {
        display: block;
        color: #5b6e71;
        font-size: 0.76rem;
        margin-bottom: 0.45rem;
      }

      button {
        border: none;
        background: #0d5c63;
        color: #ffffff;
        padding: 0.35rem 0.7rem;
        border-radius: 999px;
        font-size: 0.74rem;
        font-weight: 600;
        cursor: pointer;
      }
    }
  `,
})
export class SriLankaMap implements AfterViewInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly mapContainer = viewChild.required<ElementRef<HTMLDivElement>>('mapContainer');

  readonly pins = input<SriLankaMapPin[]>([]);
  readonly height = input<string>('380px');
  readonly singleZoom = input<number>(13);
  readonly showLinkButton = input<boolean>(false);

  private map: L.Map | null = null;
  private markersLayer: L.LayerGroup | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    effect(() => {
      const currentPins = this.pins();
      const zoom = this.singleZoom();
      const showBtn = this.showLinkButton();
      if (this.map && this.markersLayer) {
        this.renderPins(currentPins, zoom, showBtn);
      }
    });
  }

  ngAfterViewInit(): void {
    const container = this.mapContainer().nativeElement;

    this.map = L.map(container, {
      center: [7.8731, 80.7718], // Central Sri Lanka
      zoom: 7,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(this.map);

    this.markersLayer = L.layerGroup().addTo(this.map);
    this.renderPins(this.pins(), this.singleZoom(), this.showLinkButton());

    // Keep tiles aligned whenever the container resizes or finishes rendering
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.map?.invalidateSize();
      });
      this.resizeObserver.observe(container);
    }
    setTimeout(() => this.map?.invalidateSize(), 150);
    setTimeout(() => this.map?.invalidateSize(), 450);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }

  private renderPins(pins: SriLankaMapPin[], singleZoom: number, showLinkButton: boolean): void {
    if (!this.map || !this.markersLayer) return;

    this.markersLayer.clearLayers();
    const validPins = pins.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));

    if (validPins.length === 0) {
      this.map.setView([7.8731, 80.7718], 7);
      return;
    }

    const pinIcon = L.divIcon({
      className: 'ceylora-pin',
      html: '<div class="ceylora-pin__marker"><div class="ceylora-pin__dot"></div></div>',
      iconSize: [34, 34],
      iconAnchor: [17, 34],
      popupAnchor: [0, -32],
    });

    const bounds: L.LatLngTuple[] = [];
    const createdMarkers: L.Marker[] = [];

    for (const pin of validPins) {
      bounds.push([pin.lat, pin.lng]);
      const marker = L.marker([pin.lat, pin.lng], { icon: pinIcon });

      const wrapper = document.createElement('div');
      wrapper.className = 'ceylora-popup';

      if (pin.imageUrl) {
        const img = document.createElement('img');
        img.src = pin.imageUrl;
        img.alt = pin.name;
        wrapper.appendChild(img);
      }

      const title = document.createElement('strong');
      title.textContent = pin.name;
      wrapper.appendChild(title);

      const meta = document.createElement('span');
      meta.textContent = `${pin.district} District · ${pin.category}`;
      wrapper.appendChild(meta);

      if (showLinkButton) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'View Destination →';
        btn.addEventListener('click', () => {
          void this.router.navigate(['/destinations', pin.id]);
        });
        wrapper.appendChild(btn);
      }

      marker.bindPopup(wrapper);
      marker.addTo(this.markersLayer);
      createdMarkers.push(marker);
    }

    if (validPins.length === 1) {
      this.map.setView([validPins[0].lat, validPins[0].lng], singleZoom);
      createdMarkers[0]?.openPopup();
    } else {
      this.map.fitBounds(bounds, { padding: [36, 36], maxZoom: 11 });
    }
  }
}
