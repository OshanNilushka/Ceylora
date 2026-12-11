import { Component, computed, input, output } from '@angular/core';

export interface PaginationMeta extends Record<string, unknown> {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

@Component({
  selector: 'app-pagination',
  template: `
    @if (total() > 0) {
      <nav class="pager" aria-label="Pagination">
        <div class="pager__summary">
          Showing page <strong>{{ page() }}</strong> of <strong>{{ totalPages() }}</strong>
          <span>({{ total() }} {{ total() === 1 ? 'result' : 'results' }})</span>
        </div>

        <div class="pager__controls">
          <label class="pager__size">
            <span>Per page</span>
            <select [value]="limit()" (change)="onLimitChange($event)" aria-label="Items per page">
              @for (opt of pageSizeOptions(); track opt) {
                <option [value]="opt">{{ opt }}</option>
              }
            </select>
          </label>

          <button
            type="button"
            class="pager__btn"
            [disabled]="!hasPrev()"
            (click)="goTo(page() - 1)"
          >
            &larr; Prev
          </button>

          @for (p of pages(); track p) {
            <button
              type="button"
              class="pager__num"
              [class.pager__num--active]="p === page()"
              [attr.aria-current]="p === page() ? 'page' : null"
              (click)="goTo(p)"
            >
              {{ p }}
            </button>
          }

          <button
            type="button"
            class="pager__btn"
            [disabled]="!hasNext()"
            (click)="goTo(page() + 1)"
          >
            Next &rarr;
          </button>
        </div>
      </nav>
    }
  `,
  styles: `
    .pager {
      margin-top: 2rem;
      padding-top: 1.25rem;
      border-top: 1px solid var(--color-border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .pager__summary {
      font-size: 0.86rem;
      color: var(--color-text-muted);

      strong {
        color: var(--color-primary-dark);
      }
    }

    .pager__controls {
      display: flex;
      align-items: center;
      gap: 0.45rem;
      flex-wrap: wrap;
    }

    .pager__size {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      margin-right: 0.5rem;
      font-size: 0.8rem;
      color: var(--color-text-muted);

      select {
        padding: 0.36rem 0.55rem;
        border-radius: 0.5rem;
        border: 1px solid var(--color-border);
        background: var(--color-surface);
        color: var(--color-text);
        font-weight: 600;
        font-size: 0.82rem;
      }
    }

    .pager__btn,
    .pager__num {
      height: 36px;
      min-width: 36px;
      padding: 0 0.75rem;
      border-radius: 999px;
      border: 1px solid var(--color-border);
      background: var(--color-surface);
      color: var(--color-text);
      font-size: 0.82rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s ease;

      &:hover:not(:disabled) {
        border-color: var(--color-primary);
        color: var(--color-primary);
      }

      &:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
    }

    .pager__num--active {
      background: var(--color-primary);
      border-color: var(--color-primary);
      color: #ffffff !important;
    }
  `,
})
export class Pagination {
  readonly page = input<number>(1);
  readonly limit = input<number>(6);
  readonly total = input<number>(0);
  readonly totalPages = input<number>(1);
  readonly hasPrev = input<boolean>(false);
  readonly hasNext = input<boolean>(false);
  readonly pageSizeOptions = input<number[]>([3, 6, 12]);

  readonly pageChange = output<number>();
  readonly limitChange = output<number>();

  protected readonly pages = computed(() => {
    const count = Math.max(1, this.totalPages());
    return Array.from({ length: count }, (_, i) => i + 1);
  });

  protected goTo(target: number): void {
    if (target >= 1 && target <= this.totalPages() && target !== this.page()) {
      this.pageChange.emit(target);
    }
  }

  protected onLimitChange(event: Event): void {
    const nextLimit = Number((event.target as HTMLSelectElement).value);
    if (nextLimit > 0) {
      this.limitChange.emit(nextLimit);
    }
  }
}
