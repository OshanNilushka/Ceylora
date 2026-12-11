import { Component, input } from '@angular/core';

@Component({
  selector: 'app-status-badge',
  template: ` <span class="badge" [attr.data-status]="status()">{{ status() }}</span> `,
  styles: `
    .badge {
      display: inline-block;
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.03em;
      background: #e2e8f0;
      color: #1e293b;
    }

    .badge[data-status='CONFIRMED'],
    .badge[data-status='APPROVED'],
    .badge[data-status='PUBLISHED'],
    .badge[data-status='COMPLETED'] {
      background: #dcfce7;
      color: #166534;
    }

    .badge[data-status='PENDING'] {
      background: #fef9c3;
      color: #854d0e;
    }

    .badge[data-status='REJECTED'],
    .badge[data-status='CANCELLED'] {
      background: #fee2e2;
      color: #991b1b;
    }
  `,
})
export class StatusBadge {
  readonly status = input.required<string>();
}
