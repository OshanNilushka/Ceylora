import { Component, input } from '@angular/core';

@Component({
  selector: 'app-status-badge',
  template: `
    <span class="badge" [attr.data-status]="status()">
      <span class="badge__dot" aria-hidden="true"></span>
      {{ status() }}
    </span>
  `,
  styles: `
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.22rem 0.65rem;
      border-radius: 999px;
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      background: #e2e8f0;
      color: #334155;
      white-space: nowrap;
    }

    .badge__dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: currentColor;
    }

    .badge[data-status='CONFIRMED'],
    .badge[data-status='APPROVED'],
    .badge[data-status='PUBLISHED'],
    .badge[data-status='COMPLETED'],
    .badge[data-status='ACTIVE'] {
      background: #dcfce7;
      color: #166534;
    }

    .badge[data-status='PENDING'],
    .badge[data-status='DRAFT'] {
      background: #fef9c3;
      color: #854d0e;
    }

    .badge[data-status='REJECTED'],
    .badge[data-status='CANCELLED'],
    .badge[data-status='SUSPENDED'],
    .badge[data-status='ARCHIVED'] {
      background: #fee2e2;
      color: #991b1b;
    }
  `,
})
export class StatusBadge {
  readonly status = input.required<string>();
}
