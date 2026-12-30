import {ChangeDetectionStrategy, Component, computed, input, output, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {formatServiceOperationLabel} from '../core/catalogue-variations';
import {ServiceOperation} from '../core/customer-api.models';
import {SelectedOrderItem, ServiceItem, ServiceSubcategory} from '../core/models';
import {QuantityStepper} from './quantity-stepper';

@Component({
  selector: 'app-subcategory-products-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, QuantityStepper],
  host: {
    '(document:keydown.escape)': 'closed.emit()',
  },
  template: `
    <div
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
    >
      <button
        type="button"
        aria-label="Close subcategory popup"
        (click)="closed.emit()"
        class="fixed inset-0 bg-black/55 backdrop-blur-sm cursor-default"
      ></button>

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="subcategory-modal-title"
        data-testid="subcategory-products-modal"
        class="relative z-10 w-full sm:max-w-2xl max-h-[88vh] bg-white rounded-t-[24px] sm:rounded-[24px] border border-[#E6E6DF] shadow-xl flex flex-col overflow-hidden"
      >
        <!-- Mobile grab affordance -->
        <div class="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
          <span class="w-10 h-1.5 rounded-full bg-[#DDDCD4]"></span>
        </div>

        <!-- Modal Header -->
        <header class="px-5 py-3.5 border-b border-[#E6E6DF] flex items-center justify-between gap-3 shrink-0">
          <div class="min-w-0">
            <h2 id="subcategory-modal-title" class="text-[17px] font-bold text-[#111113] truncate">
              {{ subcategory().name }}
            </h2>
            <p class="text-[12px] text-[#5E5E64] tabular-nums mt-0.5 truncate">
              <span>{{ items().length }} {{ items().length === 1 ? 'item' : 'items' }}</span>
              @if (subcategorySelectedCount() > 0) {
                <span aria-hidden="true"> · </span>
                <span class="font-semibold text-[#8A5E00]">{{ subcategorySelectedCount() }} selected</span>
              }
              @if (subcategory().shortDescription) {
                <span aria-hidden="true"> · </span>
                <span>{{ subcategory().shortDescription }}</span>
              }
            </p>
          </div>

          <button
            type="button"
            (click)="closed.emit()"
            aria-label="Close items popup"
            class="min-h-[44px] min-w-[44px] -mr-2 rounded-xl text-[#5E5E64] hover:text-[#111113] hover:bg-[#FAFAF7] flex items-center justify-center transition-colors shrink-0"
          >
            <mat-icon>close</mat-icon>
          </button>
        </header>

        <!-- Scrollable Products List -->
        <div class="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-[#FAFAF7]">
          @for (svc of items(); track svc.id) {
            @let selected = selectedByServiceId().get(svc.id);
            @let totalQty = selected?.quantity ?? 0;
            @let hasVariations = (svc.variationGroup?.options?.length ?? 0) > 0;
            @let isExpanded = isVariationExpanded(svc.id, totalQty);
            @let imgSrc = productImageUrl(svc);

            <article
              [attr.data-modal-item-id]="svc.id"
              class="rounded-[16px] border bg-white transition-colors"
              [class]="
                totalQty > 0
                  ? 'border-[1.5px] border-[#F5B800] bg-[#FEF6D8]/35'
                  : 'border-[#E6E6DF]'
              "
            >
              <div class="p-3.5 flex items-center justify-between gap-3">
                <!-- Thumbnail + Name / Pricing Info -->
                <div class="flex items-center gap-3 min-w-0 flex-1">
                  <div class="w-14 h-14 rounded-[12px] border border-[#E6E6DF] bg-[#FAFAF7] overflow-hidden flex items-center justify-center shrink-0">
                    @if (imgSrc && !failedImages()[svc.id]) {
                      <img
                        [src]="imgSrc"
                        [alt]="svc.name"
                        referrerpolicy="no-referrer"
                        (error)="markImageFailed(svc.id)"
                        class="w-full h-full object-cover"
                      />
                    } @else {
                      <mat-icon class="!text-[24px] !w-6 !h-6 text-[#8A5E00]" aria-hidden="true">
                        checkroom
                      </mat-icon>
                    }
                  </div>

                  <div class="min-w-0 flex-1">
                    <div class="flex items-baseline gap-2 flex-wrap">
                      <h3 class="text-[14px] font-bold text-[#111113] truncate">{{ svc.name }}</h3>
                      @if (totalQty > 0) {
                        <span class="text-[12px] font-bold text-[#8A5E00] tabular-nums shrink-0">
                          · {{ totalQty }} selected
                        </span>
                      }
                    </div>
                    <p class="text-[12px] text-[#5E5E64] mt-0.5 truncate">
                      {{ svc.unitLabel ? 'Per ' + svc.unitLabel + ' · ' : '' }}Priced by matched provider
                    </p>
                    @if (svc.shortDescription && svc.shortDescription !== 'Verified blimi service') {
                      <p class="text-[11px] text-[#71717A] mt-0.5 line-clamp-1">
                        {{ svc.shortDescription }}
                      </p>
                    }
                  </div>
                </div>

                <!-- Quantity / Variation Controls -->
                @if (!hasVariations) {
                  @if (totalQty > 0) {
                    <div class="flex items-center gap-1 shrink-0">
                      <app-quantity-stepper
                        [quantity]="totalQty"
                        [min]="0"
                        [max]="999"
                        [label]="svc.name"
                        [compact]="true"
                        (quantityChange)="itemQuantityChange.emit({service: svc, quantity: $event})"
                      />
                      <button
                        type="button"
                        (click)="removeItem.emit(svc.id)"
                        [attr.aria-label]="'Remove ' + svc.name"
                        class="min-h-[44px] min-w-[44px] -mr-2 rounded-[10px] text-[#5E5E64] hover:text-[#D64545] hover:bg-[#FDECEC] flex items-center justify-center transition-colors"
                      >
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">delete_outline</mat-icon>
                      </button>
                    </div>
                  } @else {
                    <button
                      type="button"
                      (click)="itemQuantityChange.emit({service: svc, quantity: 1})"
                      [attr.aria-label]="'Add ' + svc.name"
                      class="min-h-[44px] px-4 rounded-[12px] bg-[#FAFAF7] hover:bg-[#FEF6D8] border border-[#E4DFC8] text-[#8A5E00] text-[13px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors whitespace-nowrap"
                    >
                      <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">add</mat-icon>
                      <span>Add</span>
                    </button>
                  }
                } @else {
                  <div class="flex items-center gap-1 shrink-0">
                    @if (totalQty > 0) {
                      <button
                        type="button"
                        (click)="removeItem.emit(svc.id)"
                        [attr.aria-label]="'Remove all ' + svc.name"
                        class="min-h-[44px] min-w-[44px] rounded-[10px] text-[#5E5E64] hover:text-[#D64545] hover:bg-[#FDECEC] flex items-center justify-center transition-colors"
                      >
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">delete_outline</mat-icon>
                      </button>
                    }
                    <button
                      type="button"
                      (click)="toggleVariationDrawer(svc.id)"
                      [attr.aria-expanded]="isExpanded"
                      class="min-h-[44px] px-3.5 rounded-[12px] border text-[12px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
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

              <!-- Backend-Provided Variations (rendered only if backend includes variation options) -->
              @if (hasVariations && isExpanded) {
                <div class="px-3.5 pb-3.5 pt-2.5 border-t border-[#E6E6DF]/80 space-y-2.5 bg-white/80 rounded-b-[15px]">
                  <div class="flex items-center justify-between gap-2">
                    <p class="text-[12px] font-semibold text-[#5E5E64]">
                      {{ svc.variationGroup!.label }} options for {{ svc.name }}
                    </p>
                    <p class="text-[12px] font-bold text-[#8A5E00] tabular-nums">
                      Total: {{ totalQty }}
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
                          (quantityChange)="variationQuantityChange.emit({service: svc, optionId: opt.id, quantity: $event})"
                        />
                      </div>
                    }
                  </div>
                </div>
              }

              <!-- Supported Service Operations (only when multiple operations exist on backend product) -->
              @if (totalQty > 0 && svc.supportedOperations && svc.supportedOperations.length > 1) {
                <div class="px-3.5 pb-3 pt-2 border-t border-[#E6E6DF]/70 flex items-center gap-1.5 flex-wrap">
                  <span class="text-[11px] font-semibold text-[#5E5E64] mr-1">Care:</span>
                  @for (op of svc.supportedOperations; track op) {
                    @let activeOp = selected?.serviceOperation ?? svc.supportedOperations[0];
                    <button
                      type="button"
                      (click)="operationChange.emit({service: svc, operation: op})"
                      class="min-h-[34px] px-3 rounded-[10px] text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0"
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

              <!-- Customer notes for this selected item -->
              @if (totalQty > 0) {
                <div class="px-3.5 pb-3 pt-2 border-t border-[#E6E6DF]/70">
                  <label [attr.for]="'modal-notes-' + svc.id" class="block text-[11px] font-semibold text-[#5E5E64] mb-1">
                    Care instructions (optional)
                  </label>
                  <input
                    [id]="'modal-notes-' + svc.id"
                    type="text"
                    maxlength="300"
                    [value]="selected?.notes ?? ''"
                    (input)="onNotesInput(svc, $event)"
                    placeholder="e.g. Gentle wash, starch collar, stain on sleeve"
                    class="w-full h-9 px-3 rounded-[9px] bg-[#FAFAF7] border border-[#E6E6DF] focus:bg-white focus:border-[#F5B800] focus:outline-none text-[12px] text-[#111113]"
                  />
                </div>
              }
            </article>
          } @empty {
            <div class="p-6 rounded-[16px] bg-white border border-[#E6E6DF] text-center space-y-1">
              <p class="text-[14px] font-semibold text-[#111113]">No active items in {{ subcategory().name }}</p>
              <p class="text-[12px] text-[#5E5E64]">Select another clothing category or search directly.</p>
            </div>
          }
        </div>

        <!-- Footer -->
        <footer class="px-5 py-3.5 border-t border-[#E6E6DF] bg-white flex items-center justify-between gap-3 shrink-0 pb-safe">
          <div class="min-w-0">
            <p class="text-[12px] font-semibold text-[#5E5E64] truncate">
              {{ subcategory().name }}
            </p>
            <p class="text-[14px] font-bold text-[#111113] tabular-nums">
              {{ subcategorySelectedCount() }} {{ subcategorySelectedCount() === 1 ? 'item' : 'items' }} selected
            </p>
          </div>
          <button
            type="button"
            (click)="closed.emit()"
            class="min-h-[46px] px-6 rounded-[13px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Done</span>
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">check</mat-icon>
          </button>
        </footer>
      </div>
    </div>
  `,
})
export class SubcategoryProductsModal {
  readonly subcategory = input.required<ServiceSubcategory>();
  readonly items = input<ServiceItem[]>([]);
  readonly selectedItems = input<SelectedOrderItem[]>([]);
  readonly preselectedServiceId = input<string | undefined>(undefined);

  readonly closed = output<void>();
  readonly itemQuantityChange = output<{service: ServiceItem; quantity: number}>();
  readonly variationQuantityChange = output<{
    service: ServiceItem;
    optionId: string;
    quantity: number;
  }>();
  readonly operationChange = output<{service: ServiceItem; operation: ServiceOperation}>();
  readonly notesChange = output<{service: ServiceItem; notes: string}>();
  readonly removeItem = output<string>();

  private readonly expandedOverride = signal<Record<string, boolean>>({});
  readonly failedImages = signal<Record<string, boolean>>({});

  readonly selectedByServiceId = computed(() => {
    const map = new Map<string, SelectedOrderItem>();
    for (const item of this.selectedItems()) {
      map.set(item.serviceId, item);
    }
    return map;
  });

  readonly subcategorySelectedCount = computed(() => {
    const selectedMap = this.selectedByServiceId();
    return this.items().reduce((sum, svc) => sum + (selectedMap.get(svc.id)?.quantity ?? 0), 0);
  });

  productImageUrl(svc: ServiceItem): string | null {
    const first = svc.imageUrls?.[0];
    if (first) return first;
    if (svc.hasExplicitImage && svc.image) return svc.image;
    return null;
  }

  markImageFailed(serviceId: string): void {
    this.failedImages.update((prev) => ({...prev, [serviceId]: true}));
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

  onNotesInput(service: ServiceItem, event: Event): void {
    const value = (event.target as HTMLInputElement | null)?.value ?? '';
    this.notesChange.emit({service, notes: value});
  }

  formatOperation(op: ServiceOperation): string {
    return formatServiceOperationLabel(op);
  }
}
