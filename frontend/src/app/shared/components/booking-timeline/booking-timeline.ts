import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { ApiService } from '../../../core/services/api.service';
import { StatusBadge } from '../status-badge/status-badge';

interface BookingHistoryEntry {
  historyId: number;
  bookingReference: string;
  serviceType: string;
  previousStatus: string | null;
  newStatus: string;
  note: string | null;
  changedAt: string;
  changedByName: string;
  changedByRole: string | null;
}

@Component({
  selector: 'app-booking-timeline',
  imports: [DatePipe, StatusBadge],
  template: `
    <div class="timeline-box">
      <div class="timeline-box__head">
        <strong>Status Audit Timeline · {{ bookingReference() }}</strong>
        <small>Recorded timestamps (FR-13)</small>
      </div>

      @if (isLoading()) {
        <p class="timeline-box__msg">Loading status history...</p>
      } @else if (errorMessage()) {
        <p class="timeline-box__err">{{ errorMessage() }}</p>
      } @else {
        <ol class="timeline">
          @for (entry of entries(); track entry.historyId) {
            <li class="timeline__item">
              <span class="timeline__dot" aria-hidden="true"></span>
              <div class="timeline__content">
                <div class="timeline__row">
                  <div class="timeline__statuses">
                    @if (entry.previousStatus) {
                      <span class="timeline__prev">{{ entry.previousStatus }}</span>
                      <span aria-hidden="true">&rarr;</span>
                    }
                    <app-status-badge [status]="entry.newStatus" />
                  </div>
                  <time class="timeline__time">{{ entry.changedAt | date: 'medium' }}</time>
                </div>
                @if (entry.note) {
                  <p class="timeline__note">{{ entry.note }}</p>
                }
                <small class="timeline__actor">
                  By {{ entry.changedByName }}
                  @if (entry.changedByRole) {
                    ({{ entry.changedByRole.replace('_', ' ') }})
                  }
                </small>
              </div>
            </li>
          } @empty {
            <li class="timeline-box__msg">No status transitions recorded for this booking yet.</li>
          }
        </ol>
      }
    </div>
  `,
  styles: `
    .timeline-box {
      margin-top: 0.65rem;
      padding: 1rem 1.15rem;
      border-radius: 0.85rem;
      background: #f3f8f8;
      border: 1px solid #d7e7e8;
    }

    .timeline-box__head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      flex-wrap: wrap;
      margin-bottom: 0.85rem;
      padding-bottom: 0.55rem;
      border-bottom: 1px solid #dceaea;

      strong {
        font-size: 0.84rem;
        color: var(--color-primary-dark);
      }

      small {
        font-size: 0.72rem;
        color: var(--color-text-muted);
      }
    }

    .timeline {
      list-style: none;
      margin: 0;
      padding: 0 0 0 0.65rem;
      border-left: 2px solid var(--color-primary);
      display: grid;
      gap: 0.85rem;
    }

    .timeline__item {
      position: relative;
      padding-left: 0.85rem;
    }

    .timeline__dot {
      position: absolute;
      left: -1.07rem;
      top: 0.35rem;
      width: 11px;
      height: 11px;
      border-radius: 50%;
      background: var(--color-primary);
      border: 2px solid #ffffff;
      box-shadow: 0 0 0 2px rgba(15, 107, 116, 0.25);
    }

    .timeline__row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.65rem;
      flex-wrap: wrap;
    }

    .timeline__statuses {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      font-size: 0.76rem;
      color: var(--color-text-muted);
    }

    .timeline__prev {
      font-weight: 700;
      font-size: 0.72rem;
    }

    .timeline__time {
      font-size: 0.74rem;
      font-weight: 600;
      color: var(--color-text-muted);
    }

    .timeline__note {
      margin: 0.3rem 0 0.15rem;
      font-size: 0.83rem;
      color: var(--color-text);
    }

    .timeline__actor {
      font-size: 0.72rem;
      color: var(--color-primary);
      font-weight: 600;
    }

    .timeline-box__msg {
      margin: 0;
      font-size: 0.82rem;
      color: var(--color-text-muted);
    }

    .timeline-box__err {
      margin: 0;
      font-size: 0.82rem;
      color: #991b1b;
      font-weight: 600;
    }
  `,
})
export class BookingTimeline implements OnInit {
  private readonly api = inject(ApiService);
  readonly bookingReference = input.required<string>();

  protected readonly entries = signal<BookingHistoryEntry[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);

  ngOnInit(): void {
    this.api.get<BookingHistoryEntry[]>(`/bookings/${this.bookingReference()}/history`).subscribe({
      next: (res) => {
        this.entries.set(res.data ?? []);
        this.isLoading.set(false);
      },
      error: () => {
        this.errorMessage.set('Could not load status history for this booking.');
        this.isLoading.set(false);
      },
    });
  }
}
