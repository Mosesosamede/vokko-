import {ChangeDetectionStrategy, Component, computed, input, output, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {
  CategorySelectionSummary,
  formatServiceOperationLabel,
} from '../core/catalogue-variations';
import {ServiceOperation} from '../core/customer-api.models';
import {SelectedOrderItem, ServiceItem} from '../core/models';
import {QuantityStepper} from './quantity-stepper';

@Component({
  selector: 'app-category-item-selector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, QuantityStepper],
  template: `
    <div class="space-y-3">
      <!-- Search filter when category contains many catalogue items -->
      @if (items().length >= 6) {
        <div class="relative">
          <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#919198] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
            search
          </mat-icon>
          <label for="category-item-search" class="sr-only">Filter {{ categoryName() }} items</label>
          <input
            id="category-item-search"
            type="search"
            [value]="searchQuery()"
            (input)="onSearchInput($event)"
            [placeholder]="'Search ' + categoryName().toLowerCase() + ' items...'"
            class="w-full h-10 pl-9 pr-9 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] focus:bg-white focus:border-[#F5B800] focus:outline-none text-[13px] text-[#111113]"
          />
          @if (searchQuery().trim()) {
            <button
              type="button"
              (click)="searchQuery.set('')"
              aria-label="Clear search"
              class="w-7 h-7 flex items-center justify-center rounded-full text-[#5E5E64] hover:bg-[#E6E6DF]/50 absolute right-1.5 top-1/2 -translate-y-1/2"
            >
              <mat-icon class="!text-[16px] !w-4 !h-4">close</mat-icon>
            </button>
          }
        </div>
      }

      <!-- Loading / Error / Empty Catalogue States -->
      @if (catalogueStatus() === 'loading' && items().length === 0) {
        <div class="grid grid-cols-1 gap-2.5" aria-busy="true" aria-label="Loading items">
          @for (skeleton of [1, 2, 3, 4]; track skeleton) {
            <div class="h-[68px] rounded-[14px] border border-[#E6E6DF] bg-[#FAFAF7] animate-pulse px-4 flex items-center justify-between">
              <div class="space-y-2 w-1/2">
                <div class="h-3.5 bg-[#E6E6DF] rounded w-3/4"></div>
                <div class="h-2.5 bg-[#E6E6DF] rounded w-1/2"></div>
              </div>
              <div class="h-8 w-20 bg-[#E6E6DF] rounded-[10px]"></div>
            </div>
          }
        </div>
      } @else if (catalogueStatus() === 'error' && items().length === 0) {
        <div class="p-4 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] space-y-2.5">
          <p class="text-[13px] font-semibold text-[#D64545]">
            {{ catalogueError() || 'Unable to load items right now.' }}
          </p>
          <button
            type="button"
            (click)="retryLoad.emit()"
            class="min-h-[38px] px-4 rounded-[10px] bg-white border border-[#F5B7B7] text-[#D64545] text-[13px] font-semibold inline-flex items-center gap-1.5"
          >
            <mat-icon class="!text-[16px] !w-4 !h-4">refresh</mat-icon>
            <span>Try again</span>
          </button>
        </div>
      } @else if (filteredItems().length === 0) {
        <div class="p-5 rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF] text-center space-y-1.5">
          <p class="text-[13px] font-semibold text-[#111113]">
            @if (searchQuery().trim()) {
              No items matching "{{ searchQuery().trim() }}"
            } @else {
              No items available in {{ categoryName() }} yet
            }
          </p>
          @if (searchQuery().trim()) {
            <button
              type="button"
              (click)="searchQuery.set('')"
              class="text-[12px] font-semibold text-[#8A5E00] hover:underline"
            >
              Show all items
            </button>
          }
        </div>
      } @else {
        <!-- Selectable Catalogue Items -->
        <div class="space-y-2.5" role="list" [attr.aria-label]="categoryName() + ' items'">
          @for (svc of filteredItems(); track svc.id) {
            @let selected = selectedByServiceId().get(svc.id);
            @let totalQty = selected?.quantity ?? 0;
            @let hasVariations = (svc.variationGroup?.options?.length ?? 0) > 0;
            @let isExpanded = isVariationExpanded(svc.id, totalQty);

            <article
              role="listitem"
              [attr.data-item-id]="svc.id"
              class="rounded-[15px] border transition-colors"
              [class]="
                totalQty > 0
                  ? 'border-[1.5px] border-[#F5B800] bg-[#FEF6D8]/45'
                  : 'border-[#E6E6DF] bg-white hover:border-[#F5B800]/55'
              "
            >
              <div class="p-3.5 flex items-center justify-between gap-3">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2 flex-wrap">
                    <h3 class="text-[14px] font-bold text-[#111113] truncate">{{ svc.name }}</h3>
                    @if (totalQty > 0) {
                      <span
                        class="px-2 py-0.5 rounded-full bg-[#F5B800] text-black text-[11px] font-extrabold tabular-nums"
                      >
                        {{ totalQty }} selected
                      </span>
                    } @else if (hasVariations) {
                      <span class="px-2 py-0.5 rounded-full bg-[#FAFAF7] border border-[#E6E6DF] text-[#5E5E64] text-[11px] font-semibold">
                        {{ svc.variationGroup!.label }} options
                      </span>
                    }
                  </div>
                  <p class="text-[12px] text-[#5E5E64] mt-0.5 tabular-nums truncate">
                    @if (svc.startingPrice && svc.startingPrice > 0) {
                      From {{ formatNgn(svc.startingPrice) }}{{ svc.unitLabel ? ' / ' + svc.unitLabel : '' }}
                    } @else {
                      {{ svc.unitLabel ? 'Per ' + svc.unitLabel + ' · ' : '' }}Provider sets unit price
                    }
                  </p>
                </div>

                <!-- Controls for single-quantity items vs items with variations -->
                @if (!hasVariations) {
                  @if (totalQty > 0) {
                    <div class="flex items-center gap-1.5 shrink-0">
                      <app-quantity-stepper
                        [quantity]="totalQty"
                        [min]="0"
                        [max]="999"
                        [label]="svc.name"
                        [compact]="true"
                        (quantityChange)="onItemQtyChange(svc, $event)"
                      />
                      <button
                        type="button"
                        (click)="removeItem.emit(svc.id)"
                        [attr.aria-label]="'Remove ' + svc.name"
                        class="w-8 h-8 rounded-[10px] text-[#5E5E64] hover:text-[#D64545] hover:bg-[#FDECEC] flex items-center justify-center transition-colors"
                      >
                        <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">delete_outline</mat-icon>
                      </button>
                    </div>
                  } @else {
                    <button
                      type="button"
                      (click)="onItemQtyChange(svc, 1)"
                      [attr.aria-label]="'Add ' + svc.name"
                      class="min-h-[36px] px-3.5 rounded-[11px] bg-[#FAFAF7] hover:bg-[#FEF6D8] border border-[#E4DFC8] text-[#8A5E00] text-[13px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
                    >
                      <mat-icon class="!text-[16px] !w-4 !h-4">add</mat-icon>
                      <span>Add</span>
                    </button>
                  }
                } @else {
                  <div class="flex items-center gap-1.5 shrink-0">
                    @if (totalQty > 0) {
                      <button
                        type="button"
                        (click)="removeItem.emit(svc.id)"
                        [attr.aria-label]="'Remove all ' + svc.name"
                        class="w-8 h-8 rounded-[10px] text-[#5E5E64] hover:text-[#D64545] hover:bg-[#FDECEC] flex items-center justify-center transition-colors"
                      >
                        <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">delete_outline</mat-icon>
                      </button>
                    }
                    <button
                      type="button"
                      (click)="toggleVariationDrawer(svc.id)"
                      [attr.aria-expanded]="isExpanded"
                      class="min-h-[36px] px-3 rounded-[11px] border text-[12px] font-semibold inline-flex items-center gap-1 transition-colors"
                      [class]="
                        isExpanded
                          ? 'bg-[#111113] border-[#111113] text-white'
                          : 'bg-[#FAFAF7] hover:bg-[#FEF6D8] border-[#E4DFC8] text-[#8A5E00]'
                      "
                    >
                      <span>
                        {{
                          isExpanded
                            ? 'Hide'
                            : totalQty > 0
                              ? 'Edit ' + svc.variationGroup!.label.toLowerCase()
                              : 'Choose ' + svc.variationGroup!.label.toLowerCase()
                        }}
                      </span>
                      <mat-icon class="!text-[16px] !w-4 !h-4">
                        {{ isExpanded ? 'expand_less' : 'expand_more' }}
                      </mat-icon>
                    </button>
                  </div>
                }
              </div>

              <!-- Configurable Item Variations Panel (e.g. Shirts -> Black / White / Blue / Other colours) -->
              @if (hasVariations && isExpanded) {
                <div class="px-3.5 pb-3.5 pt-2.5 border-t border-[#E6E6DF]/80 space-y-2.5 bg-white/75 rounded-b-[14px]">
                  <div class="flex items-center justify-between gap-2">
                    <p class="text-[12px] font-semibold text-[#5E5E64]">
                      Select {{ svc.variationGroup!.label.toLowerCase() }} quantities for {{ svc.name }}
                    </p>
                    <p class="text-[12px] font-bold text-[#8A5E00] tabular-nums">
                      Total {{ svc.name.toLowerCase() }}: {{ totalQty }}
                    </p>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    @for (opt of svc.variationGroup!.options; track opt.id) {
                      @let optQty = selected?.variationQuantities?.[opt.id] ?? 0;
                      <div
                        [attr.data-variation-id]="svc.id + ':' + opt.id"
                        class="px-3 py-2 rounded-[12px] border flex items-center justify-between gap-2"
                        [class]="
                          optQty > 0
                            ? 'bg-[#FEF6D8]/70 border-[#F5B800]'
                            : 'bg-[#FAFAF7] border-[#E6E6DF]'
                        "
                      >
                        <div class="flex items-center gap-2 min-w-0">
                          @if (opt.swatchHex) {
                            <span
                              class="w-4 h-4 rounded-full border border-black/15 shrink-0"
                              [style.background-color]="opt.swatchHex"
                              aria-hidden="true"
                            ></span>
                          }
                          <span class="text-[13px] font-semibold text-[#111113] truncate">
                            {{ opt.label }}
                          </span>
                        </div>

                        <app-quantity-stepper
                          [quantity]="optQty"
                          [min]="0"
                          [max]="999"
                          [label]="opt.label + ' ' + svc.name"
                          [compact]="true"
                          (quantityChange)="onVariationQtyChange(svc, opt.id, $event)"
                        />
                      </div>
                    }
                  </div>
                </div>
              }

              <!-- Service Operation Selector when backend product supports multiple operations -->
              @if (totalQty > 0 && svc.supportedOperations && svc.supportedOperations.length > 1) {
                <div class="px-3.5 pb-3 pt-2 border-t border-[#E6E6DF]/70 flex items-center gap-1.5 flex-wrap">
                  <span class="text-[11px] font-semibold text-[#5E5E64] mr-1">Care:</span>
                  @for (op of svc.supportedOperations; track op) {
                    @let activeOp = selected?.serviceOperation ?? svc.supportedOperations[0];
                    <button
                      type="button"
                      (click)="operationChange.emit({service: svc, operation: op})"
                      class="h-7 px-2.5 rounded-full text-[11px] font-semibold border transition-colors"
                      [class]="
                        activeOp === op
                          ? 'bg-[#111113] border-[#111113] text-white'
                          : 'bg-white border-[#E6E6DF] text-[#5E5E64] hover:border-[#F5B800]'
                      "
                    >
                      {{ formatOperation(op) }}
                    </button>
                  }
                </div>
              }
            </article>
          }
        </div>
      }

      <!-- Live Selection Summary Panel -->
      @if (items().length > 0) {
        <section
          data-testid="selection-summary"
          class="rounded-[16px] border p-4 space-y-3"
          [class]="
            summary().totalItemCount > 0
              ? 'bg-[#FAFAF7] border-[#E4DFC8]'
              : 'bg-[#FAFAF7] border-[#E6E6DF]'
          "
        >
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="text-[13px] font-bold text-[#111113]">Selection summary</h3>
              <p class="text-[12px] text-[#5E5E64] tabular-nums">
                @if (summary().totalItemCount > 0) {
                  {{ summary().totalItemCount }}
                  {{ summary().totalItemCount === 1 ? 'item' : 'items' }} across
                  {{ summary().distinctItemCount }}
                  {{ summary().distinctItemCount === 1 ? 'type' : 'types' }}
                } @else {
                  No items selected yet
                }
              </p>
            </div>
            @if (summary().totalItemCount > 0) {
              <button
                type="button"
                (click)="clearCategory.emit()"
                class="text-[12px] font-semibold text-[#D64545] hover:underline"
              >
                Clear all
              </button>
            }
          </div>

          @if (summary().lines.length > 0) {
            <ul class="divide-y divide-[#E6E6DF]/80">
              @for (line of summary().lines; track line.item.serviceId) {
                <li class="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <p class="text-[13px] font-semibold text-[#111113] tabular-nums">
                      {{ line.item.productName }}
                      <span class="text-[#8A5E00] font-bold">× {{ line.quantity }}</span>
                      @if (line.operationLabel) {
                        <span class="text-[11px] font-medium text-[#5E5E64]">
                          · {{ line.operationLabel }}
                        </span>
                      }
                    </p>
                    @if (line.variations.length > 0) {
                      <p class="text-[12px] text-[#5E5E64] mt-0.5 tabular-nums">
                        @for (v of line.variations; track v.optionId; let last = $last) {
                          <span>{{ v.label }}: {{ v.quantity }}</span>@if (!last) {<span> · </span>}
                        }
                      </p>
                    }
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    @if (line.estimatedLineTotal !== null) {
                      <span class="text-[12px] font-bold text-[#111113] tabular-nums">
                        ~{{ formatNgn(line.estimatedLineTotal) }}
                      </span>
                    }
                    <button
                      type="button"
                      (click)="removeItem.emit(line.item.serviceId)"
                      [attr.aria-label]="'Remove ' + line.item.productName"
                      class="w-6 h-6 rounded-full text-[#919198] hover:text-[#D64545] flex items-center justify-center"
                    >
                      <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">close</mat-icon>
                    </button>
                  </div>
                </li>
              }
            </ul>

            <div class="pt-2.5 border-t border-[#E6E6DF] flex items-center justify-between gap-2 text-[13px]">
              <span class="font-semibold text-[#5E5E64]">
                @if (summary().estimatedSubtotal !== null) {
                  Estimated subtotal
                } @else {
                  Final total
                }
              </span>
              <span class="font-extrabold text-[#111113] tabular-nums">
                @if (summary().estimatedSubtotal !== null) {
                  From {{ formatNgn(summary().estimatedSubtotal!) }}
                } @else {
                  Calculated by provider
                }
              </span>
            </div>
            <p class="text-[11px] text-[#5E5E64]">
              Providers calculate exact order totals using their unit rates for your selected items.
            </p>
          }

          <button
            type="button"
            [disabled]="summary().totalItemCount === 0"
            (click)="continueRequested.emit()"
            class="w-full h-11 rounded-[13px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-45 transition-colors"
          >
            <span>Continue to location</span>
            <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">arrow_forward</mat-icon>
          </button>
        </section>
      }
    </div>
  `,
})
export class CategoryItemSelector {
  readonly categoryName = input<string>('Service');
  readonly items = input<ServiceItem[]>([]);
  readonly selectedItems = input<SelectedOrderItem[]>([]);
  readonly summary = input.required<CategorySelectionSummary>();
  readonly catalogueStatus = input<'idle' | 'loading' | 'ready' | 'error'>('ready');
  readonly catalogueError = input<string | null>(null);
  readonly preselectedServiceId = input<string | undefined>(undefined);

  readonly itemQuantityChange = output<{service: ServiceItem; quantity: number}>();
  readonly variationQuantityChange = output<{
    service: ServiceItem;
    optionId: string;
    quantity: number;
  }>();
  readonly operationChange = output<{service: ServiceItem; operation: ServiceOperation}>();
  readonly removeItem = output<string>();
  readonly clearCategory = output<void>();
  readonly retryLoad = output<void>();
  readonly continueRequested = output<void>();

  readonly searchQuery = signal('');
  private readonly expandedOverride = signal<Record<string, boolean>>({});

  readonly selectedByServiceId = computed(() => {
    const map = new Map<string, SelectedOrderItem>();
    for (const item of this.selectedItems()) {
      map.set(item.serviceId, item);
    }
    return map;
  });

  readonly filteredItems = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const list = this.items();
    if (!q) return list;
    return list.filter(
      (svc) =>
        svc.name.toLowerCase().includes(q) || svc.shortDescription.toLowerCase().includes(q),
    );
  });

  onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  isVariationExpanded(serviceId: string, totalQty: number): boolean {
    const override = this.expandedOverride()[serviceId];
    if (override !== undefined) return override;
    if (totalQty > 0) return true;
    return this.preselectedServiceId() === serviceId;
  }

  toggleVariationDrawer(serviceId: string): void {
    const selectedQty = this.selectedByServiceId().get(serviceId)?.quantity ?? 0;
    const current = this.isVariationExpanded(serviceId, selectedQty);
    this.expandedOverride.update((map) => ({
      ...map,
      [serviceId]: !current,
    }));
  }

  onItemQtyChange(service: ServiceItem, quantity: number): void {
    this.itemQuantityChange.emit({service, quantity});
  }

  onVariationQtyChange(service: ServiceItem, optionId: string, quantity: number): void {
    this.variationQuantityChange.emit({service, optionId, quantity});
  }

  formatOperation(op: ServiceOperation): string {
    return formatServiceOperationLabel(op);
  }

  formatNgn(amount: number): string {
    return `₦${Math.round(amount).toLocaleString('en-NG')}`;
  }
}
