import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {debounceTime, distinctUntilChanged} from 'rxjs';
import {
  CategorySelectionSummary,
  formatServiceOperationLabel,
  matchesCatalogueSearchQuery,
  OrderSummaryLineItem,
} from '../core/catalogue-variations';
import {ServiceOperation} from '../core/customer-api.models';
import {
  LaundryGenderGroup,
  SelectedOrderItem,
  ServiceItem,
  ServiceSubcategory,
} from '../core/models';
import {QuantityStepper} from './quantity-stepper';
import {SubcategoryProductsModal} from './subcategory-products-modal';

@Component({
  selector: 'app-category-item-selector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, QuantityStepper, SubcategoryProductsModal],
  template: `
    <div class="space-y-3.5">
      <!-- Offline / Cached Catalogue Notice -->
      @if ((usingCache() || isOffline()) && items().length > 0) {
        <div
          role="status"
          class="px-3.5 py-2.5 rounded-[12px] bg-[#FEF6D8] border border-[#EED9A5] flex items-center justify-between gap-2 text-[12px]"
        >
          <span class="text-[#6E4900] font-medium">
            {{
              isOffline()
                ? 'Offline mode · Showing saved catalogue items'
                : 'Showing saved catalogue · Tap refresh for latest items'
            }}
          </span>
          <button
            type="button"
            (click)="retryLoad.emit()"
            class="min-h-[32px] px-2.5 rounded-[8px] bg-white border border-[#E4DFC8] text-[#8A5E00] font-semibold shrink-0 whitespace-nowrap"
          >
            Refresh
          </button>
        </div>
      }

      <!-- Catalogue Search Input (always available for quick lookup across subcategories) -->
      @if (items().length > 0 || subcategories().length > 0) {
        <div class="relative">
          <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#919198] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
            search
          </mat-icon>
          <label for="category-item-search" class="sr-only">
            Search {{ categoryName() }} items
          </label>
          <input
            id="category-item-search"
            type="search"
            [formControl]="searchControl"
            placeholder="Search clothes, e.g. Agbada"
            class="w-full h-11 pl-9 pr-11 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] focus:bg-white focus:border-[#F5B800] focus:outline-none text-[13px] text-[#111113]"
          />
          @if (liveQuery().trim()) {
            <button
              type="button"
              (click)="clearSearch()"
              aria-label="Clear search"
              class="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-[#5E5E64] hover:bg-[#E6E6DF]/50 absolute right-1.5 top-1/2 -translate-y-1/2"
            >
              <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">close</mat-icon>
            </button>
          }
        </div>
      }

      <!-- Men / Women Gender Switcher (directly under search bar when Both is selected) -->
      @if (genderChoice() === 'both') {
        <div
          role="tablist"
          aria-label="Switch garment section"
          data-testid="gender-switcher"
          class="grid grid-cols-2 gap-2 bg-[#FAFAF7] border border-[#E6E6DF] rounded-[14px] p-1"
        >
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="activeGenderTab() === 'men'"
            (click)="activeGenderTabChange.emit('men')"
            class="min-h-[40px] rounded-[10px] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all"
            [class]="
              activeGenderTab() === 'men'
                ? 'bg-[#F5B800] text-black shadow-sm'
                : 'text-[#5E5E64] hover:text-[#111113]'
            "
          >
            <span>Men</span>
            @if (menCount() > 0) {
              <span class="px-1.5 py-0.5 rounded-md bg-black/10 text-[11px] font-bold tabular-nums">
                {{ menCount() }}
              </span>
            }
          </button>
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="activeGenderTab() === 'women'"
            (click)="activeGenderTabChange.emit('women')"
            class="min-h-[40px] rounded-[10px] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all"
            [class]="
              activeGenderTab() === 'women'
                ? 'bg-[#F5B800] text-black shadow-sm'
                : 'text-[#5E5E64] hover:text-[#111113]'
            "
          >
            <span>Women</span>
            @if (womenCount() > 0) {
              <span class="px-1.5 py-0.5 rounded-md bg-black/10 text-[11px] font-bold tabular-nums">
                {{ womenCount() }}
              </span>
            }
          </button>
        </div>
      }

      <!-- Loading / Error / Empty Catalogue States -->
      @if (catalogueStatus() === 'loading' && items().length === 0 && subcategories().length === 0) {
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5" aria-busy="true" aria-label="Loading items">
          @for (skeleton of [1, 2, 3, 4, 5, 6]; track skeleton) {
            <div class="h-[112px] rounded-[15px] border border-[#E6E6DF] bg-[#FAFAF7] animate-pulse p-3.5 flex flex-col justify-between">
              <div class="w-10 h-10 rounded-[10px] bg-[#E6E6DF]"></div>
              <div class="space-y-1.5">
                <div class="h-3.5 bg-[#E6E6DF] rounded w-3/4"></div>
                <div class="h-2.5 bg-[#E6E6DF] rounded w-1/2"></div>
              </div>
            </div>
          }
        </div>
      } @else if (catalogueStatus() === 'error' && items().length === 0 && subcategories().length === 0) {
        <div class="p-4 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] space-y-2.5">
          <p class="text-[13px] font-semibold text-[#D64545]">
            {{ catalogueError() || 'Unable to load items right now.' }}
          </p>
          <button
            type="button"
            (click)="retryLoad.emit()"
            class="min-h-[44px] px-4 rounded-[10px] bg-white border border-[#F5B7B7] text-[#D64545] text-[13px] font-semibold inline-flex items-center gap-1.5"
          >
            <mat-icon class="!text-[16px] !w-4 !h-4">refresh</mat-icon>
            <span>Try again</span>
          </button>
        </div>
      } @else if (isSearching()) {
        <!-- Search Results View with Parent Subcategory Identification & Direct Selection -->
        @if (searchingRemote() && searchMatches().length === 0) {
          <div class="p-5 rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF] text-center text-[13px] text-[#5E5E64]">
            Searching {{ categoryName() }} catalogue...
          </div>
        } @else if (searchMatches().length === 0) {
          <div class="p-5 rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF] text-center space-y-2">
            <p class="text-[13px] font-semibold text-[#111113]">
              No matching items found for "{{ liveQuery().trim() }}"
            </p>
            <p class="text-[12px] text-[#5E5E64]">
              Try another garment name or browse categories below.
            </p>
            <button
              type="button"
              (click)="clearSearch()"
              class="min-h-[36px] px-3 text-[12px] font-semibold text-[#8A5E00] hover:underline"
            >
              Show all categories
            </button>
          </div>
        } @else {
          <div class="space-y-2" role="list" aria-label="Search results">
            <p class="text-[12px] font-medium text-[#5E5E64] tabular-nums">
              {{ searchMatches().length }} {{ searchMatches().length === 1 ? 'result' : 'results' }} for "{{ liveQuery().trim() }}"
            </p>

            @for (svc of searchMatches(); track svc.id) {
              @let selected = selectedByServiceId().get(svc.id);
              @let totalQty = selected?.quantity ?? 0;
              @let hasVariations = (svc.variationGroup?.options?.length ?? 0) > 0;
              @let isExpanded = isVariationExpanded(svc.id, totalQty);
              @let parentSub = parentSubcategoryName(svc);
              @let imgSrc = productImageUrl(svc);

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
                  <div class="flex items-center gap-3 min-w-0 flex-1">
                    <div class="w-12 h-12 rounded-[11px] border border-[#E6E6DF] bg-[#FAFAF7] overflow-hidden flex items-center justify-center shrink-0">
                      @if (imgSrc && !failedProductImages()[svc.id]) {
                        <img
                          [src]="imgSrc"
                          [alt]="svc.name"
                          referrerpolicy="no-referrer"
                          (error)="markProductImageFailed(svc.id)"
                          class="w-full h-full object-cover"
                        />
                      } @else {
                        <mat-icon class="!text-[20px] !w-5 !h-5 text-[#8A5E00]" aria-hidden="true">
                          checkroom
                        </mat-icon>
                      }
                    </div>

                    <div class="min-w-0 flex-1">
                      <div class="flex items-baseline gap-2 flex-wrap">
                        <h3 class="text-[14px] font-bold text-[#111113] truncate">{{ svc.name }}</h3>
                        @if (parentSub) {
                          <span class="text-[11px] font-medium text-[#5E5E64] truncate">
                            · {{ parentSub }}
                          </span>
                        }
                        @if (totalQty > 0) {
                          <span class="text-[12px] font-bold text-[#8A5E00] tabular-nums shrink-0">
                            · {{ totalQty }} selected
                          </span>
                        }
                      </div>
                      <p class="text-[12px] text-[#5E5E64] mt-0.5 truncate">
                        {{ svc.unitLabel ? 'Per ' + svc.unitLabel + ' · ' : '' }}Priced by matched provider
                      </p>
                    </div>
                  </div>

                  @if (!hasVariations) {
                    @if (totalQty > 0) {
                      <div class="flex items-center gap-1 shrink-0">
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
                          (click)="onRemoveService(svc.id)"
                          [attr.aria-label]="'Remove ' + svc.name"
                          class="min-w-[40px] min-h-[40px] rounded-[10px] text-[#5E5E64] hover:text-[#D64545] hover:bg-[#FDECEC] flex items-center justify-center transition-colors"
                        >
                          <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">delete_outline</mat-icon>
                        </button>
                      </div>
                    } @else {
                      <button
                        type="button"
                        (click)="onItemQtyChange(svc, 1)"
                        [attr.aria-label]="'Add ' + svc.name"
                        class="min-h-[40px] px-3.5 rounded-[11px] bg-[#FAFAF7] hover:bg-[#FEF6D8] border border-[#E4DFC8] text-[#8A5E00] text-[13px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors whitespace-nowrap"
                      >
                        <mat-icon class="!text-[16px] !w-4 !h-4">add</mat-icon>
                        <span>Add</span>
                      </button>
                    }
                  } @else {
                    <div class="flex items-center gap-1 shrink-0">
                      @if (totalQty > 0) {
                        <button
                          type="button"
                          (click)="onRemoveService(svc.id)"
                          [attr.aria-label]="'Remove all ' + svc.name"
                          class="min-w-[40px] min-h-[40px] rounded-[10px] text-[#5E5E64] hover:text-[#D64545] hover:bg-[#FDECEC] flex items-center justify-center transition-colors"
                        >
                          <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">delete_outline</mat-icon>
                        </button>
                      }
                      <button
                        type="button"
                        (click)="toggleVariationDrawer(svc.id)"
                        [attr.aria-expanded]="isExpanded"
                        class="min-h-[40px] px-3 rounded-[11px] border text-[12px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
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

                @if (hasVariations && isExpanded) {
                  <div class="px-3.5 pb-3.5 pt-2.5 border-t border-[#E6E6DF]/80 space-y-2.5 bg-white/75 rounded-b-[14px]">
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
                            (quantityChange)="onVariationQtyChange(svc, opt.id, $event)"
                          />
                        </div>
                      }
                    </div>
                  </div>
                }

                @if (totalQty > 0 && svc.supportedOperations && svc.supportedOperations.length > 1) {
                  <div class="px-3.5 pb-3 pt-2 border-t border-[#E6E6DF]/70 flex items-center gap-1.5 flex-wrap">
                    <span class="text-[11px] font-semibold text-[#5E5E64] mr-1">Care:</span>
                    @for (op of svc.supportedOperations; track op) {
                      @let activeOp = selected?.serviceOperation ?? svc.supportedOperations[0];
                      <button
                        type="button"
                        (click)="operationChange.emit({service: svc, operation: op})"
                        class="min-h-[32px] px-2.5 rounded-[9px] text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0"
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

                @if (totalQty > 0) {
                  <div class="px-3.5 pb-3 pt-2 border-t border-[#E6E6DF]/70">
                    <label [attr.for]="'search-notes-' + svc.id" class="block text-[11px] font-semibold text-[#5E5E64] mb-1">
                      Care instructions (optional)
                    </label>
                    <input
                      [id]="'search-notes-' + svc.id"
                      type="text"
                      maxlength="300"
                      [value]="selected?.notes ?? ''"
                      (input)="onNotesInput(svc, $event)"
                      placeholder="e.g. Gentle wash, starch collar"
                      class="w-full h-9 px-3 rounded-[9px] bg-[#FAFAF7] border border-[#E6E6DF] focus:bg-white focus:border-[#F5B800] focus:outline-none text-[12px] text-[#111113]"
                    />
                  </div>
                }
              </article>
            }
          </div>
        }
      } @else {
        <!-- Visual Subcategory Grid (Main Browse Experience) -->
        @if (subcategories().length > 0) {
          <div class="space-y-2">
            <div class="flex items-center justify-between gap-2">
              <p class="text-[12px] font-semibold text-[#5E5E64]">
                Select a clothing category to add items
              </p>
              <span class="text-[12px] text-[#5E5E64] tabular-nums">
                {{ subcategories().length }} categories
              </span>
            </div>

            <div
              data-testid="subcategory-grid"
              class="grid grid-cols-2 sm:grid-cols-3 gap-2.5"
            >
              @for (sub of subcategoryCards(); track sub.subcategory.id) {
                <button
                  type="button"
                  [attr.data-subcategory-id]="sub.subcategory.id"
                  (click)="openSubcategory(sub.subcategory.id)"
                  class="min-h-[116px] p-3 rounded-[15px] border text-left flex flex-col justify-between gap-2.5 transition-colors"
                  [class]="
                    sub.selectedQty > 0
                      ? 'border-[1.5px] border-[#F5B800] bg-[#FEF6D8]/50'
                      : 'border-[#E6E6DF] bg-white hover:border-[#F5B800]/65 hover:bg-[#FAFAF7]'
                  "
                >
                  <div class="flex items-start justify-between gap-2 w-full">
                    <div class="w-11 h-11 rounded-[11px] border border-[#E6E6DF] bg-[#FAFAF7] overflow-hidden flex items-center justify-center shrink-0">
                      @if (sub.imageUrl && !failedSubcategoryImages()[sub.subcategory.id]) {
                        <img
                          [src]="sub.imageUrl"
                          [alt]="sub.subcategory.name"
                          referrerpolicy="no-referrer"
                          (error)="markSubcategoryImageFailed(sub.subcategory.id)"
                          class="w-full h-full object-cover"
                        />
                      } @else {
                        <mat-icon class="!text-[22px] !w-[22px] !h-[22px] text-[#8A5E00]" aria-hidden="true">
                          checkroom
                        </mat-icon>
                      }
                    </div>
                    <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-[#919198]" aria-hidden="true">
                      chevron_right
                    </mat-icon>
                  </div>

                  <div class="min-w-0 w-full">
                    <h3 class="text-[14px] font-bold text-[#111113] truncate">
                      {{ sub.subcategory.name }}
                    </h3>
                    <p class="text-[12px] text-[#5E5E64] tabular-nums truncate mt-0.5">
                      <span>{{ sub.itemCount }} {{ sub.itemCount === 1 ? 'item' : 'items' }}</span>
                      @if (sub.selectedQty > 0) {
                        <span aria-hidden="true"> · </span>
                        <span class="font-bold text-[#8A5E00]">{{ sub.selectedQty }} selected</span>
                      }
                    </p>
                  </div>
                </button>
              }
            </div>
          </div>
        }

        <!-- Direct Items (when category has no subcategories or has uncategorized products) -->
        @if (directVisibleItems().length > 0) {
          <div class="space-y-2.5" role="list" [attr.aria-label]="categoryName() + ' items'">
            @if (subcategories().length > 0) {
              <p class="text-[12px] font-semibold text-[#5E5E64] pt-1">
                Other {{ categoryName().toLowerCase() }} items
              </p>
            }
            @for (svc of directVisibleItems(); track svc.id) {
              @let selected = selectedByServiceId().get(svc.id);
              @let totalQty = selected?.quantity ?? 0;
              @let hasVariations = (svc.variationGroup?.options?.length ?? 0) > 0;
              @let isExpanded = isVariationExpanded(svc.id, totalQty);
              @let imgSrc = productImageUrl(svc);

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
                  <div class="flex items-center gap-3 min-w-0 flex-1">
                    <div class="w-11 h-11 rounded-[10px] border border-[#E6E6DF] bg-[#FAFAF7] overflow-hidden flex items-center justify-center shrink-0">
                      @if (imgSrc && !failedProductImages()[svc.id]) {
                        <img
                          [src]="imgSrc"
                          [alt]="svc.name"
                          referrerpolicy="no-referrer"
                          (error)="markProductImageFailed(svc.id)"
                          class="w-full h-full object-cover"
                        />
                      } @else {
                        <mat-icon class="!text-[20px] !w-5 !h-5 text-[#8A5E00]" aria-hidden="true">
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
                    </div>
                  </div>

                  @if (!hasVariations) {
                    @if (totalQty > 0) {
                      <div class="flex items-center gap-1 shrink-0">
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
                          (click)="onRemoveService(svc.id)"
                          [attr.aria-label]="'Remove ' + svc.name"
                          class="min-w-[40px] min-h-[40px] rounded-[10px] text-[#5E5E64] hover:text-[#D64545] hover:bg-[#FDECEC] flex items-center justify-center transition-colors"
                        >
                          <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">delete_outline</mat-icon>
                        </button>
                      </div>
                    } @else {
                      <button
                        type="button"
                        (click)="onItemQtyChange(svc, 1)"
                        [attr.aria-label]="'Add ' + svc.name"
                        class="min-h-[40px] px-3.5 rounded-[11px] bg-[#FAFAF7] hover:bg-[#FEF6D8] border border-[#E4DFC8] text-[#8A5E00] text-[13px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors whitespace-nowrap"
                      >
                        <mat-icon class="!text-[16px] !w-4 !h-4">add</mat-icon>
                        <span>Add</span>
                      </button>
                    }
                  } @else {
                    <div class="flex items-center gap-1 shrink-0">
                      @if (totalQty > 0) {
                        <button
                          type="button"
                          (click)="onRemoveService(svc.id)"
                          [attr.aria-label]="'Remove all ' + svc.name"
                          class="min-w-[40px] min-h-[40px] rounded-[10px] text-[#5E5E64] hover:text-[#D64545] hover:bg-[#FDECEC] flex items-center justify-center transition-colors"
                        >
                          <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">delete_outline</mat-icon>
                        </button>
                      }
                      <button
                        type="button"
                        (click)="toggleVariationDrawer(svc.id)"
                        [attr.aria-expanded]="isExpanded"
                        class="min-h-[40px] px-3 rounded-[11px] border text-[12px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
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

                @if (hasVariations && isExpanded) {
                  <div class="px-3.5 pb-3.5 pt-2.5 border-t border-[#E6E6DF]/80 space-y-2.5 bg-white/75 rounded-b-[14px]">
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
                            (quantityChange)="onVariationQtyChange(svc, opt.id, $event)"
                          />
                        </div>
                      }
                    </div>
                  </div>
                }

                @if (totalQty > 0 && svc.supportedOperations && svc.supportedOperations.length > 1) {
                  <div class="px-3.5 pb-3 pt-2 border-t border-[#E6E6DF]/70 flex items-center gap-1.5 flex-wrap">
                    <span class="text-[11px] font-semibold text-[#5E5E64] mr-1">Care:</span>
                    @for (op of svc.supportedOperations; track op) {
                      @let activeOp = selected?.serviceOperation ?? svc.supportedOperations[0];
                      <button
                        type="button"
                        (click)="operationChange.emit({service: svc, operation: op})"
                        class="min-h-[32px] px-2.5 rounded-[9px] text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0"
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

                @if (totalQty > 0) {
                  <div class="px-3.5 pb-3 pt-2 border-t border-[#E6E6DF]/70">
                    <label [attr.for]="'direct-notes-' + svc.id" class="block text-[11px] font-semibold text-[#5E5E64] mb-1">
                      Care instructions (optional)
                    </label>
                    <input
                      [id]="'direct-notes-' + svc.id"
                      type="text"
                      maxlength="300"
                      [value]="selected?.notes ?? ''"
                      (input)="onNotesInput(svc, $event)"
                      placeholder="e.g. Gentle wash, starch collar"
                      class="w-full h-9 px-3 rounded-[9px] bg-[#FAFAF7] border border-[#E6E6DF] focus:bg-white focus:border-[#F5B800] focus:outline-none text-[12px] text-[#111113]"
                    />
                  </div>
                }
              </article>
            }
          </div>
        } @else if (subcategories().length === 0) {
          <div class="p-5 rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF] text-center space-y-1.5">
            <p class="text-[13px] font-semibold text-[#111113]">
              No items available in {{ categoryName() }} yet
            </p>
          </div>
        }
      }

      <!-- Live Selection Summary Panel -->
      @if (items().length > 0 || summary().totalItemCount > 0) {
        <section
          data-testid="selection-summary"
          class="rounded-[16px] border p-4 space-y-3 bg-[#FAFAF7]"
          [class]="
            summary().totalItemCount > 0 ? 'border-[#E4DFC8]' : 'border-[#E6E6DF]'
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
                class="min-h-[36px] px-2 text-[12px] font-semibold text-[#D64545] hover:underline"
              >
                Clear all
              </button>
            }
          </div>

          @if (summary().lines.length > 0) {
            @if (shouldGroupSummaryByGender()) {
              <div class="space-y-3">
                @for (section of groupedSummarySections(); track section.group) {
                  <div class="space-y-1.5">
                    <p class="text-[11px] font-bold uppercase tracking-wide text-[#8A5E00]">
                      {{ section.label }} ({{ section.count }})
                    </p>
                    <ul class="divide-y divide-[#E6E6DF]/80">
                      @for (line of section.lines; track lineKey(line)) {
                        <li class="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                          <div class="min-w-0">
                            <p class="text-[13px] font-semibold text-[#111113] tabular-nums">
                              @if (line.subcategoryName) {
                                <span class="text-[#5E5E64] font-medium">{{ line.subcategoryName }} · </span>
                              }
                              <span>{{ line.item.productName }}</span>
                              <span class="text-[#8A5E00] font-bold"> × {{ line.quantity }}</span>
                              @if (line.item.serviceGroupLabel) {
                                <span class="text-[11px] font-medium text-[#5E5E64]">
                                  · {{ line.item.serviceGroupLabel }}
                                </span>
                              } @else if (line.operationLabel) {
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
                            @if (line.item.notes?.trim()) {
                              <p class="text-[11px] text-[#5E5E64] mt-0.5 italic truncate">
                                Note: {{ line.item.notes }}
                              </p>
                            }
                          </div>
                          <div class="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              (click)="onRemoveSummaryLine(line)"
                              [attr.aria-label]="'Remove ' + line.item.productName"
                              class="w-7 h-7 rounded-full text-[#919198] hover:text-[#D64545] flex items-center justify-center"
                            >
                              <mat-icon class="!text-[16px] !w-4 !h-4">close</mat-icon>
                            </button>
                          </div>
                        </li>
                      }
                    </ul>
                  </div>
                }
              </div>
            } @else {
              <ul class="divide-y divide-[#E6E6DF]/80">
                @for (line of summary().lines; track lineKey(line)) {
                  <li class="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                    <div class="min-w-0">
                      <p class="text-[13px] font-semibold text-[#111113] tabular-nums">
                        @if (line.subcategoryName) {
                          <span class="text-[#5E5E64] font-medium">{{ line.subcategoryName }} · </span>
                        }
                        <span>{{ line.item.productName }}</span>
                        <span class="text-[#8A5E00] font-bold"> × {{ line.quantity }}</span>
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
                      @if (line.item.notes?.trim()) {
                        <p class="text-[11px] text-[#5E5E64] mt-0.5 italic truncate">
                          Note: {{ line.item.notes }}
                        </p>
                      }
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        (click)="onRemoveSummaryLine(line)"
                        [attr.aria-label]="'Remove ' + line.item.productName"
                        class="w-7 h-7 rounded-full text-[#919198] hover:text-[#D64545] flex items-center justify-center"
                      >
                        <mat-icon class="!text-[16px] !w-4 !h-4">close</mat-icon>
                      </button>
                    </div>
                  </li>
                }
              </ul>
            }

            <div class="pt-2.5 border-t border-[#E6E6DF] flex items-center justify-between gap-2 text-[13px]">
              <span class="font-semibold text-[#5E5E64]">Pricing</span>
              <span class="font-bold text-[#111113]">Calculated after matching</span>
            </div>
            <p class="text-[11px] text-[#5E5E64]">
              Matched providers return verified item prices and platform fees before checkout. Your cart draft is saved on this device.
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

      <!-- Subcategory Products Selection Popup -->
      @if (activeSubcategory(); as activeSub) {
        <app-subcategory-products-modal
          [subcategory]="activeSub"
          [items]="activeSubcategoryItems()"
          [selectedItems]="selectedItemsForActiveScope()"
          [preselectedServiceId]="preselectedServiceId()"
          (closed)="activeSubcategoryId.set(null)"
          (itemQuantityChange)="onItemQtyChange($event.service, $event.quantity)"
          (variationQuantityChange)="onVariationQtyChange($event.service, $event.optionId, $event.quantity)"
          (operationChange)="operationChange.emit($event)"
          (notesChange)="notesChange.emit($event)"
          (removeItem)="onRemoveService($event)"
        />
      }

      @if (cartFeedback()) {
        <p role="status" aria-live="polite" class="sr-only">{{ cartFeedback() }}</p>
      }
    </div>
  `,
})
export class CategoryItemSelector implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  readonly categoryName = input<string>('Service');
  readonly subcategories = input<ServiceSubcategory[]>([]);
  readonly items = input<ServiceItem[]>([]);
  readonly selectedItems = input<SelectedOrderItem[]>([]);
  readonly summary = input.required<CategorySelectionSummary>();
  readonly catalogueStatus = input<'idle' | 'loading' | 'ready' | 'error'>('ready');
  readonly catalogueError = input<string | null>(null);
  readonly usingCache = input<boolean>(false);
  readonly isOffline = input<boolean>(false);
  readonly preselectedServiceId = input<string | undefined>(undefined);
  readonly initialSubcategoryId = input<string | undefined>(undefined);
  readonly searchProducts = input<((query: string) => Promise<ServiceItem[]>) | undefined>(
    undefined,
  );
  readonly genderChoice = input<'women' | 'men' | 'both' | 'shared' | null>(null);
  readonly activeGenderTab = input<'men' | 'women'>('men');
  readonly menCount = input<number>(0);
  readonly womenCount = input<number>(0);
  readonly serviceOptionSlug = input<string | undefined>(undefined);

  readonly itemQuantityChange = output<{service: ServiceItem; quantity: number}>();
  readonly variationQuantityChange = output<{
    service: ServiceItem;
    optionId: string;
    quantity: number;
  }>();
  readonly operationChange = output<{service: ServiceItem; operation: ServiceOperation}>();
  readonly notesChange = output<{service: ServiceItem; notes: string}>();
  readonly removeItem = output<string>();
  readonly removeEntry = output<{
    serviceId: string;
    genderGroup?: LaundryGenderGroup;
    serviceOptionSlug?: string;
  }>();
  readonly activeGenderTabChange = output<'men' | 'women'>();
  readonly clearCategory = output<void>();
  readonly retryLoad = output<void>();
  readonly continueRequested = output<void>();
  readonly productInspect = output<string>();

  readonly searchControl = new FormControl('', {nonNullable: true});
  readonly liveQuery = signal('');
  readonly remoteResults = signal<ServiceItem[] | null>(null);
  readonly searchingRemote = signal(false);
  readonly activeSubcategoryId = signal<string | null>(null);
  readonly failedSubcategoryImages = signal<Record<string, boolean>>({});
  readonly failedProductImages = signal<Record<string, boolean>>({});
  readonly cartFeedback = signal<string | null>(null);

  private readonly expandedOverride = signal<Record<string, boolean>>({});
  private remoteSearchSeq = 0;
  private feedbackTimer?: ReturnType<typeof setTimeout>;

  readonly isSearching = computed(() => this.liveQuery().trim().length > 0);

  readonly activeGenderGroup = computed<LaundryGenderGroup | null>(() => {
    const choice = this.genderChoice();
    if (choice === 'shared') return 'shared';
    if (choice === 'men' || choice === 'women') return choice;
    if (choice === 'both') return this.activeGenderTab();
    return null;
  });

  readonly selectedItemsForActiveScope = computed<SelectedOrderItem[]>(() => {
    const activeGroup = this.activeGenderGroup();
    const slug = this.serviceOptionSlug();
    const all = this.selectedItems();
    if (!activeGroup) return all;
    return all.filter((item) => {
      if ((item.genderGroup ?? 'shared') !== activeGroup) return false;
      if (slug && (item.serviceOptionSlug ?? '') !== slug) return false;
      return true;
    });
  });

  readonly shouldGroupSummaryByGender = computed(() => {
    const lines = this.summary().lines;
    if (lines.length === 0) return false;
    if (this.genderChoice() !== null) return true;
    return lines.some((l) => Boolean(l.item.genderGroup));
  });

  readonly groupedSummarySections = computed(() => {
    const lines = this.summary().lines;
    const order: {group: LaundryGenderGroup; label: string}[] = [
      {group: 'women', label: 'Women'},
      {group: 'men', label: 'Men'},
      {group: 'shared', label: 'Shared'},
    ];
    return order
      .map((sec) => {
        const secLines = lines.filter((l) => (l.item.genderGroup ?? 'shared') === sec.group);
        return {
          ...sec,
          count: secLines.reduce((sum, l) => sum + l.quantity, 0),
          lines: secLines,
        };
      })
      .filter((s) => s.lines.length > 0);
  });

  readonly selectedByServiceId = computed(() => {
    const map = new Map<string, SelectedOrderItem>();
    for (const item of this.selectedItemsForActiveScope()) {
      map.set(item.serviceId, item);
    }
    return map;
  });

  readonly subcategoryById = computed(() => {
    const map = new Map<string, ServiceSubcategory>();
    for (const sub of this.subcategories()) {
      map.set(sub.id, sub);
    }
    return map;
  });

  readonly subcategoryCards = computed(() => {
    const subs = this.subcategories();
    const list = this.items();
    const selectedMap = this.selectedByServiceId();

    return subs.map((sub) => {
      const matchingItems = list.filter((item) => item.subcategoryId === sub.id);
      const selectedQty = matchingItems.reduce(
        (sum, item) => sum + (selectedMap.get(item.id)?.quantity ?? 0),
        0,
      );
      const fallbackProdImg = matchingItems.find((i) => i.hasExplicitImage && i.image)?.image;
      const imageUrl = sub.image ?? fallbackProdImg ?? null;
      return {
        subcategory: sub,
        itemCount: matchingItems.length,
        selectedQty,
        imageUrl,
      };
    });
  });

  readonly directVisibleItems = computed(() => {
    const subs = this.subcategories();
    const list = this.items();
    if (subs.length === 0) return list;
    const knownSubIds = new Set(subs.map((s) => s.id));
    return list.filter((item) => !item.subcategoryId || !knownSubIds.has(item.subcategoryId));
  });

  readonly activeSubcategory = computed(() => {
    const id = this.activeSubcategoryId();
    if (!id) return null;
    return this.subcategoryById().get(id) ?? null;
  });

  readonly activeSubcategoryItems = computed(() => {
    const id = this.activeSubcategoryId();
    if (!id) return [];
    return this.items().filter((item) => item.subcategoryId === id);
  });

  readonly searchMatches = computed(() => {
    const q = this.liveQuery().trim();
    if (!q) return [];
    const localMatches = this.items().filter((svc) => matchesCatalogueSearchQuery(svc, q));
    const remote = this.remoteResults();
    if (!remote || remote.length === 0) {
      return localMatches;
    }
    const merged = new Map<string, ServiceItem>();
    for (const item of remote) {
      merged.set(item.id, item);
    }
    for (const item of localMatches) {
      if (!merged.has(item.id)) {
        merged.set(item.id, item);
      }
    }
    return Array.from(merged.values());
  });

  ngOnInit(): void {
    const initialSub = this.initialSubcategoryId();
    if (initialSub) {
      this.activeSubcategoryId.set(initialSub);
    }
    this.searchControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((val) => {
        this.liveQuery.set(val);
        this.remoteSearchSeq++;
        this.remoteResults.set(null);
        this.searchingRemote.set(false);
      });

    this.searchControl.valueChanges
      .pipe(debounceTime(280), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((val) => {
        const clean = val.trim();
        const searchFn = this.searchProducts();
        if (!clean || !searchFn) return;
        const seq = ++this.remoteSearchSeq;
        this.searchingRemote.set(true);
        void searchFn(clean)
          .then((res) => {
            if (seq !== this.remoteSearchSeq) return;
            this.remoteResults.set(res);
          })
          .catch(() => {
            if (seq !== this.remoteSearchSeq) return;
            this.remoteResults.set(null);
          })
          .finally(() => {
            if (seq === this.remoteSearchSeq) {
              this.searchingRemote.set(false);
            }
          });
      });
  }

  openSubcategory(subcategoryId: string): void {
    this.activeSubcategoryId.set(subcategoryId);
  }

  clearSearch(): void {
    this.searchControl.setValue('');
    this.liveQuery.set('');
    this.remoteResults.set(null);
    this.searchingRemote.set(false);
    this.remoteSearchSeq++;
  }

  parentSubcategoryName(svc: ServiceItem): string | undefined {
    if (svc.subcategoryName) return svc.subcategoryName;
    if (svc.subcategoryId) {
      return this.subcategoryById().get(svc.subcategoryId)?.name;
    }
    return undefined;
  }

  productImageUrl(svc: ServiceItem): string | null {
    const first = svc.imageUrls?.[0];
    if (first) return first;
    if (svc.hasExplicitImage && svc.image) return svc.image;
    return null;
  }

  markSubcategoryImageFailed(subId: string): void {
    this.failedSubcategoryImages.update((prev) => ({...prev, [subId]: true}));
  }

  markProductImageFailed(serviceId: string): void {
    this.failedProductImages.update((prev) => ({...prev, [serviceId]: true}));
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
    if (!current) {
      this.productInspect.emit(serviceId);
    }
    this.expandedOverride.update((map) => ({
      ...map,
      [serviceId]: !current,
    }));
  }

  onItemQtyChange(service: ServiceItem, quantity: number): void {
    this.itemQuantityChange.emit({service, quantity});
    this.announceFeedback(quantity > 0 ? `Updated ${service.name} to ${quantity}` : `Removed ${service.name}`);
  }

  onVariationQtyChange(service: ServiceItem, optionId: string, quantity: number): void {
    this.variationQuantityChange.emit({service, optionId, quantity});
    this.announceFeedback(`Updated ${service.name} selection`);
  }

  onNotesInput(service: ServiceItem, event: Event): void {
    const notes = (event.target as HTMLInputElement | null)?.value ?? '';
    this.notesChange.emit({service, notes});
  }

  private announceFeedback(message: string): void {
    this.cartFeedback.set(message);
    if (this.feedbackTimer) clearTimeout(this.feedbackTimer);
    this.feedbackTimer = setTimeout(() => this.cartFeedback.set(null), 2000);
  }

  onRemoveService(serviceId: string): void {
    const activeGroup = this.activeGenderGroup();
    if (activeGroup !== null) {
      this.removeEntry.emit({
        serviceId,
        genderGroup: activeGroup,
        serviceOptionSlug: this.serviceOptionSlug(),
      });
    } else {
      this.removeItem.emit(serviceId);
    }
    this.announceFeedback('Item removed from selection');
  }

  onRemoveSummaryLine(line: OrderSummaryLineItem): void {
    if (this.genderChoice() !== null || line.item.genderGroup) {
      this.removeEntry.emit({
        serviceId: line.item.serviceId,
        genderGroup: line.item.genderGroup ?? 'shared',
        serviceOptionSlug: line.item.serviceOptionSlug,
      });
    } else {
      this.removeItem.emit(line.item.serviceId);
    }
    this.announceFeedback(`Removed ${line.item.productName}`);
  }

  lineKey(line: OrderSummaryLineItem): string {
    return `${line.item.serviceId}:${line.item.genderGroup ?? ''}:${line.item.serviceOptionSlug ?? ''}`;
  }

  formatOperation(op: ServiceOperation): string {
    return formatServiceOperationLabel(op);
  }
}
