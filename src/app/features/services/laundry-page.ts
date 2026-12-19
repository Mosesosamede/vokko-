import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {
  computeSelectedItemQuantity,
  sanitizeItemQuantity,
} from '../../core/catalogue-variations';
import {
  LaundryGenderGroup,
  SelectedOrderItem,
  ServiceItem,
} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {BottomNav} from '../../shared/bottom-nav';
import {DesktopTopbar} from '../../shared/desktop-topbar';

type LaundryTopMode = 'laundry' | 'dry_cleaning';
type GenderChoice = 'women' | 'men' | 'both';

interface LaundryServiceOption {
  slug: string;
  label: string;
  description: string;
  icon: string;
  keywords: string[];
  skipGender: boolean;
}

const LAUNDRY_SERVICES: LaundryServiceOption[] = [
  {
    slug: 'wash-and-fold',
    label: 'Wash & Fold',
    description: 'Everyday laundry washed, dried, and neatly folded.',
    icon: 'local_laundry_service',
    keywords: ['wash & fold', 'wash and fold', 'wash_fold', 'laundry', 'fold'],
    skipGender: false,
  },
  {
    slug: 'wash-and-iron',
    label: 'Wash & Iron',
    description: 'Fresh wash followed by crisp steam pressing.',
    icon: 'iron',
    keywords: ['wash & iron', 'wash and iron', 'wash_and_iron', 'laundry'],
    skipGender: false,
  },
  {
    slug: 'ironing-and-pressing',
    label: 'Ironing & Pressing',
    description: 'Press-only care for clean garments.',
    icon: 'checkroom',
    keywords: ['ironing', 'pressing', 'press', 'iron'],
    skipGender: false,
  },
  {
    slug: 'bedding-and-duvet',
    label: 'Bedding & Duvet Cleaning',
    description: 'Duvets, sheets, blankets, and pillowcases (Shared).',
    icon: 'bed',
    keywords: ['bedding', 'duvet', 'blanket', 'sheet', 'bedsheet', 'pillowcase'],
    skipGender: true,
  },
  {
    slug: 'wash-dry-and-iron',
    label: 'Wash, Dry & Iron',
    description: 'Full-cycle garment washing, drying, and ironing.',
    icon: 'dry_cleaning',
    keywords: ['wash, dry', 'wash dry', 'full', 'laundry'],
    skipGender: false,
  },
];

@Component({
  selector: 'app-laundry-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, BottomNav, DesktopTopbar],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-[156px] lg:pb-16">
      <app-desktop-topbar />

      <main class="max-w-4xl mx-auto px-4 sm:px-5 lg:px-8 pt-4 lg:pt-6 space-y-5">
        <!-- Header -->
        <header class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <a
              routerLink="/"
              aria-label="Back to home"
              class="w-10 h-10 rounded-[12px] bg-white border border-[#E6E6DF] flex items-center justify-center text-[#111113] hover:border-[#F5B800] shrink-0"
            >
              <mat-icon class="!text-[20px] !w-5 !h-5">arrow_back</mat-icon>
            </a>
            <div class="min-w-0">
              <h1 class="text-[20px] lg:text-[24px] font-bold text-[#111113] truncate">
                Laundry &amp; Dry Cleaning
              </h1>
              <p class="text-[12px] sm:text-[13px] text-[#5E5E64]">
                Choose a service, select items, and set quantities.
              </p>
            </div>
          </div>

          <button
            type="button"
            (click)="retryLoad()"
            class="min-h-[40px] px-3 rounded-[11px] bg-white border border-[#E6E6DF] hover:border-[#F5B800] text-[12px] font-semibold text-[#111113] inline-flex items-center gap-1.5 shrink-0"
          >
            <mat-icon class="!text-[16px] !w-4 !h-4">refresh</mat-icon>
            <span>Refresh</span>
          </button>
        </header>

        <!-- Offline / cache banner -->
        @if (store.isOffline() || store.catalogueUsingCache()) {
          <div class="bg-[#FEF6D8] border border-[#FDE68A] rounded-[14px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-[12px] text-[#6E4900]">
            <div class="flex items-center gap-2 min-w-0">
              <mat-icon class="!text-[17px] !w-[17px] !h-[17px] shrink-0">wifi_off</mat-icon>
              <span>
                {{ store.isOffline() ? 'You are offline. Showing saved catalogue and keeping your selections.' : 'Showing saved catalogue while reconnecting.' }}
              </span>
            </div>
            <button type="button" (click)="retryLoad()" class="font-bold underline shrink-0">Retry</button>
          </div>
        }

        <!-- Top Toggle: Laundry (default) | Dry Cleaning -->
        <div
          role="tablist"
          aria-label="Laundry or Dry Cleaning"
          class="grid grid-cols-2 gap-1.5 bg-white border border-[#E6E6DF] rounded-[16px] p-1.5"
        >
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="topMode() === 'laundry'"
            (click)="selectTopMode('laundry')"
            class="min-h-[44px] rounded-[12px] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-all"
            [class]="
              topMode() === 'laundry'
                ? 'bg-[#111113] text-white shadow-sm'
                : 'text-[#5E5E64] hover:text-[#111113] hover:bg-[#FAFAF7]'
            "
          >
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">local_laundry_service</mat-icon>
            <span>Laundry</span>
          </button>
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="topMode() === 'dry_cleaning'"
            (click)="selectTopMode('dry_cleaning')"
            class="min-h-[44px] rounded-[12px] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-all"
            [class]="
              topMode() === 'dry_cleaning'
                ? 'bg-[#111113] text-white shadow-sm'
                : 'text-[#5E5E64] hover:text-[#111113] hover:bg-[#FAFAF7]'
            "
          >
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">dry_cleaning</mat-icon>
            <span>Dry Cleaning</span>
          </button>
        </div>

        <!-- Laundry 5 Service Options (2-column grid) -->
        @if (topMode() === 'laundry') {
          <section class="space-y-2.5">
            <h2 class="text-[16px] font-bold text-[#111113]">Select laundry service</h2>
            <div class="grid grid-cols-2 gap-3">
              @for (svc of laundryServices; track svc.slug) {
                <button
                  type="button"
                  (click)="chooseLaundryService(svc)"
                  class="text-left rounded-[18px] p-3.5 sm:p-4 border transition-all flex flex-col justify-between gap-2 min-h-[112px]"
                  [class]="
                    activeLaundryService()?.slug === svc.slug
                      ? 'bg-[#FEF6D8]/70 border-[#F5B800] shadow-sm'
                      : 'bg-white border-[#E6E6DF] hover:border-[#F5B800]'
                  "
                >
                  <div class="flex items-start justify-between gap-2">
                    <span
                      class="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                      [class]="
                        activeLaundryService()?.slug === svc.slug
                          ? 'bg-[#F5B800] text-black'
                          : 'bg-[#FEF6D8] text-[#8A5E00]'
                      "
                    >
                      <mat-icon class="!text-[20px] !w-5 !h-5">{{ svc.icon }}</mat-icon>
                    </span>
                    @if (activeLaundryService()?.slug === svc.slug) {
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00]">check_circle</mat-icon>
                    }
                  </div>
                  <div>
                    <p class="text-[14px] font-bold text-[#111113] leading-snug">{{ svc.label }}</p>
                    <p class="text-[11px] sm:text-[12px] text-[#5E5E64] mt-0.5 line-clamp-2">{{ svc.description }}</p>
                  </div>
                </button>
              }
            </div>
          </section>
        }

        <!-- Active service header & Gender switcher tabs -->
        @if (activeServiceReady()) {
          <section class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="text-[16px] font-bold text-[#111113]">
                  {{ topMode() === 'dry_cleaning' ? 'Dry Cleaning catalogue' : activeLaundryService()?.label }}
                </h2>
                <p class="text-[12px] text-[#5E5E64]">
                  @if (isSharedOnly()) {
                    Shared bedding &amp; duvet catalogue
                  } @else {
                    Select items &amp; quantities · {{ genderSelectionLabel() }}
                  }
                </p>
              </div>
              @if (!isSharedOnly()) {
                <button
                  type="button"
                  (click)="genderModalOpen.set(true)"
                  class="min-h-[36px] px-3 rounded-[10px] bg-white border border-[#E6E6DF] hover:border-[#F5B800] text-[12px] font-semibold text-[#8A5E00] inline-flex items-center gap-1"
                >
                  <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">swap_horiz</mat-icon>
                  <span>Change section</span>
                </button>
              }
            </div>

            <!-- Search bar -->
            <div class="relative">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#5E5E64] absolute left-3.5 top-1/2 -translate-y-1/2">
                search
              </mat-icon>
              <input
                type="search"
                [value]="searchQuery()"
                (input)="onSearchInput($event)"
                placeholder="Search items in catalogue..."
                class="w-full h-[44px] pl-10 pr-4 rounded-[13px] bg-white border border-[#E6E6DF] focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113]"
              />
            </div>

            <!-- Women / Men tabs when Both selected (under search bar) -->
            @if (!isSharedOnly() && genderChoice() === 'both') {
              <div class="grid grid-cols-2 gap-2 bg-white border border-[#E6E6DF] rounded-[14px] p-1">
                <button
                  type="button"
                  (click)="activeGenderTab.set('men')"
                  class="min-h-[40px] rounded-[10px] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all"
                  [class]="activeGenderTab() === 'men' ? 'bg-[#F5B800] text-black' : 'text-[#5E5E64] hover:text-[#111113]'"
                >
                  <span>Men</span>
                  @if (menItemCount() > 0) {
                    <span class="px-1.5 py-0.5 rounded-md bg-black/10 text-[11px] font-bold tabular-nums">
                      {{ menItemCount() }}
                    </span>
                  }
                </button>
                <button
                  type="button"
                  (click)="activeGenderTab.set('women')"
                  class="min-h-[40px] rounded-[10px] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all"
                  [class]="activeGenderTab() === 'women' ? 'bg-[#F5B800] text-black' : 'text-[#5E5E64] hover:text-[#111113]'"
                >
                  <span>Women</span>
                  @if (womenItemCount() > 0) {
                    <span class="px-1.5 py-0.5 rounded-md bg-black/10 text-[11px] font-bold tabular-nums">
                      {{ womenItemCount() }}
                    </span>
                  }
                </button>
              </div>
            }

            <!-- Loading skeleton -->
            @if (store.catalogueStatus() === 'loading') {
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                @for (n of [1, 2, 3, 4]; track n) {
                  <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 animate-pulse space-y-2">
                    <div class="h-4 w-2/3 bg-[#E6E6DF] rounded"></div>
                    <div class="h-3 w-1/2 bg-[#E6E6DF] rounded"></div>
                    <div class="h-9 w-28 bg-[#E6E6DF] rounded-lg mt-2"></div>
                  </div>
                }
              </div>
            } @else if (store.catalogueStatus() === 'error' && visibleProducts().length === 0) {
              <div class="bg-white border border-[#F5C2C0] rounded-[18px] p-5 text-center space-y-2.5">
                <mat-icon class="!text-[28px] !w-7 !h-7 text-[#B42318]">cloud_off</mat-icon>
                <p class="text-[14px] font-bold text-[#111113]">Unable to load catalogue</p>
                <p class="text-[12px] text-[#5E5E64]">{{ store.catalogueError() }}</p>
                <button
                  type="button"
                  (click)="retryLoad()"
                  class="min-h-[40px] px-4 rounded-[11px] bg-[#F5B800] text-black text-[13px] font-semibold"
                >
                  Retry
                </button>
              </div>
            } @else if (visibleProducts().length === 0) {
              <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-6 text-center space-y-2">
                <mat-icon class="!text-[30px] !w-[30px] !h-[30px] text-[#8A5E00]">inventory_2</mat-icon>
                <p class="text-[14px] font-bold text-[#111113]">No active items returned yet</p>
                <p class="text-[12px] text-[#5E5E64] max-w-sm mx-auto">
                  This catalogue section has no active backend items matching your filter right now. We never display placeholder items or invented prices.
                </p>
                <div class="pt-1 flex justify-center gap-2">
                  @if (searchQuery()) {
                    <button
                      type="button"
                      (click)="searchQuery.set('')"
                      class="min-h-[38px] px-3.5 rounded-[10px] bg-[#FEF6D8] text-[#8A5E00] text-[12px] font-semibold"
                    >
                      Clear search
                    </button>
                  }
                  <button
                    type="button"
                    (click)="retryLoad()"
                    class="min-h-[38px] px-3.5 rounded-[10px] bg-white border border-[#E6E6DF] text-[12px] font-semibold text-[#111113]"
                  >
                    Refresh catalogue
                  </button>
                </div>
              </div>
            } @else {
              <!-- Grouped by backend subcategory -->
              <div class="space-y-4">
                @for (group of groupedProducts(); track group.key) {
                  <div class="space-y-2">
                    <h3 class="text-[13px] font-bold uppercase tracking-wide text-[#5E5E64]">
                      {{ group.label }}
                    </h3>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      @for (product of group.items; track product.id) {
                        <div
                          class="bg-white rounded-[16px] p-3.5 border transition-all space-y-3"
                          [class]="
                            getItemQty(product) > 0
                              ? 'border-[#F5B800] bg-[#FEF6D8]/25 shadow-sm'
                              : 'border-[#E6E6DF]'
                          "
                        >
                          <div class="flex items-start justify-between gap-2.5">
                            <div class="flex items-start gap-2.5 min-w-0">
                              @if (product.hasExplicitImage && product.image) {
                                <img
                                  [src]="product.image"
                                  [alt]="product.name"
                                  referrerpolicy="no-referrer"
                                  class="w-12 h-12 rounded-[10px] object-cover border border-[#E6E6DF] shrink-0"
                                />
                              } @else {
                                <span class="w-11 h-11 rounded-[10px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                                  <mat-icon class="!text-[20px] !w-5 !h-5">checkroom</mat-icon>
                                </span>
                              }
                              <div class="min-w-0">
                                <p class="text-[14px] font-bold text-[#111113] leading-snug">
                                  {{ product.name }}
                                </p>
                                @if (product.shortDescription) {
                                  <p class="text-[11px] text-[#5E5E64] line-clamp-1 mt-0.5">
                                    {{ product.shortDescription }}
                                  </p>
                                }
                                <p class="text-[12px] font-semibold mt-1" [class]="product.startingPrice ? 'text-[#8A5E00]' : 'text-[#5E5E64]'">
                                  @if (product.startingPrice) {
                                    From {{ store.formatNgn(product.startingPrice) }}
                                  } @else {
                                    Priced by matched provider
                                  }
                                </p>
                              </div>
                            </div>

                            @if (getItemQty(product) > 0) {
                              <span class="px-2 py-0.5 rounded-lg bg-[#F5B800] text-black text-[11px] font-bold tabular-nums shrink-0">
                                ×{{ getItemQty(product) }}
                              </span>
                            }
                          </div>

                          <!-- Backend variations if provided by API -->
                          @if (product.variationGroup; as vg) {
                            <div class="pt-2 border-t border-[#E6E6DF]/80 space-y-2">
                              <p class="text-[11px] font-semibold text-[#5E5E64]">{{ vg.label }}</p>
                              @for (opt of vg.options; track opt.id) {
                                <div class="flex items-center justify-between gap-2">
                                  <div class="flex items-center gap-2 min-w-0">
                                    @if (opt.swatchHex) {
                                      <span
                                        class="w-4 h-4 rounded-full border border-black/15 shrink-0"
                                        [style.background-color]="opt.swatchHex"
                                      ></span>
                                    }
                                    <span class="text-[13px] text-[#111113] truncate">{{ opt.label }}</span>
                                  </div>
                                  <div class="inline-flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      (click)="adjustVariationQty(product, opt.id, -1)"
                                      [disabled]="getVariationQty(product, opt.id) === 0"
                                      aria-label="Decrease quantity"
                                      class="w-8 h-8 rounded-[9px] border border-[#E6E6DF] bg-white disabled:opacity-40 flex items-center justify-center text-[#111113]"
                                    >
                                      <mat-icon class="!text-[16px] !w-4 !h-4">remove</mat-icon>
                                    </button>
                                    <span class="w-7 text-center text-[13px] font-bold tabular-nums">
                                      {{ getVariationQty(product, opt.id) }}
                                    </span>
                                    <button
                                      type="button"
                                      (click)="adjustVariationQty(product, opt.id, 1)"
                                      aria-label="Increase quantity"
                                      class="w-8 h-8 rounded-[9px] bg-[#111113] text-white flex items-center justify-center"
                                    >
                                      <mat-icon class="!text-[16px] !w-4 !h-4">add</mat-icon>
                                    </button>
                                  </div>
                                </div>
                              }
                            </div>
                          } @else {
                            <div class="flex items-center justify-between pt-2 border-t border-[#E6E6DF]/80">
                              <span class="text-[12px] text-[#5E5E64]">
                                {{ product.unitLabel || 'Per item' }}
                              </span>
                              <div class="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  (click)="adjustBaseQty(product, -1)"
                                  [disabled]="getItemQty(product) === 0"
                                  aria-label="Decrease quantity"
                                  class="w-9 h-9 rounded-[10px] border border-[#E6E6DF] bg-white disabled:opacity-40 flex items-center justify-center text-[#111113]"
                                >
                                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">remove</mat-icon>
                                </button>
                                <span class="w-8 text-center text-[14px] font-bold tabular-nums">
                                  {{ getItemQty(product) }}
                                </span>
                                <button
                                  type="button"
                                  (click)="adjustBaseQty(product, 1)"
                                  aria-label="Increase quantity"
                                  class="w-9 h-9 rounded-[10px] bg-[#111113] text-white flex items-center justify-center"
                                >
                                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">add</mat-icon>
                                </button>
                              </div>
                            </div>
                          }
                        </div>
                      }
                    </div>
                  </div>
                }
              </div>
            }
          </section>
        }

        <!-- Grouped Selection Summary -->
        @if (totalSelectedCount() > 0) {
          <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-4 space-y-3">
            <div class="flex items-center justify-between">
              <h2 class="text-[15px] font-bold text-[#111113]">Selection summary</h2>
              <button
                type="button"
                (click)="clearAll()"
                class="text-[12px] font-semibold text-[#B42318] hover:underline"
              >
                Clear all
              </button>
            </div>

            @for (section of summarySections(); track section.group) {
              <div class="space-y-1.5">
                <p class="text-[12px] font-bold text-[#8A5E00] uppercase tracking-wide">
                  {{ section.label }} ({{ section.count }})
                </p>
                @for (entry of section.items; track entry.key) {
                  <div class="flex items-center justify-between gap-2 text-[13px]">
                    <span class="text-[#111113] truncate">
                      {{ entry.item.productName }}
                      @if (entry.item.serviceGroupLabel) {
                        <span class="text-[#5E5E64]"> · {{ entry.item.serviceGroupLabel }}</span>
                      }
                    </span>
                    <span class="font-semibold tabular-nums shrink-0">×{{ entry.qty }}</span>
                  </div>
                }
              </div>
            }
          </section>
        }
      </main>

      <!-- Sticky Bottom Summary Bar -->
      <div class="fixed bottom-[70px] lg:bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-[#E6E6DF] px-4 py-3">
        <div class="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-[12px] text-[#5E5E64]">
              {{ totalSelectedCount() }} {{ totalSelectedCount() === 1 ? 'item' : 'items' }} selected
            </p>
            <p class="text-[14px] font-bold text-[#111113] tabular-nums truncate">
              @if (estimatedSubtotal() !== null) {
                Est. {{ store.formatNgn(estimatedSubtotal()!) }}
              } @else {
                Priced by matched providers
              }
            </p>
          </div>
          <button
            type="button"
            (click)="continueToBooking()"
            [disabled]="totalSelectedCount() === 0"
            class="min-h-[46px] px-5 rounded-[13px] bg-[#F5B800] hover:bg-[#E0A800] disabled:bg-[#E6E6DF] disabled:text-[#5E5E64] text-black text-[14px] font-bold inline-flex items-center gap-1.5 shrink-0"
          >
            <span>Continue</span>
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">arrow_forward</mat-icon>
          </button>
        </div>
      </div>

      <!-- Gender Selection Popup (skipped for Bedding & Duvet Cleaning) -->
      @if (genderModalOpen()) {
        <div
          class="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Select garment section"
          tabindex="-1"
          (click)="genderModalOpen.set(false)"
          (keydown.escape)="genderModalOpen.set(false)"
        >
          <div
            class="w-full max-w-md bg-white rounded-t-[24px] sm:rounded-[24px] p-5 space-y-4 shadow-xl"
            role="document"
            tabindex="0"
            (click)="$event.stopPropagation()"
            (keydown)="$event.stopPropagation()"
          >
            <div class="flex items-start justify-between gap-3">
              <div>
                <h2 class="text-[18px] font-bold text-[#111113]">Who are these clothes for?</h2>
                <p class="text-[13px] text-[#5E5E64] mt-0.5">
                  Choose a section. Selecting Both lets you switch between Women and Men tabs without losing selections.
                </p>
              </div>
              <button
                type="button"
                (click)="genderModalOpen.set(false)"
                aria-label="Close"
                class="w-9 h-9 rounded-full bg-[#FAFAF7] flex items-center justify-center text-[#111113]"
              >
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">close</mat-icon>
              </button>
            </div>

            <div class="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                (click)="confirmGender('women')"
                class="min-h-[54px] px-4 rounded-[14px] border border-[#E6E6DF] hover:border-[#F5B800] hover:bg-[#FEF6D8]/50 flex items-center justify-between text-left"
              >
                <div class="flex items-center gap-3">
                  <span class="w-9 h-9 rounded-[10px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center">
                    <mat-icon class="!text-[20px] !w-5 !h-5">female</mat-icon>
                  </span>
                  <div>
                    <p class="text-[14px] font-bold text-[#111113]">Women</p>
                    <p class="text-[12px] text-[#5E5E64]">Show women's garment items</p>
                  </div>
                </div>
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#5E5E64]">chevron_right</mat-icon>
              </button>

              <button
                type="button"
                (click)="confirmGender('men')"
                class="min-h-[54px] px-4 rounded-[14px] border border-[#E6E6DF] hover:border-[#F5B800] hover:bg-[#FEF6D8]/50 flex items-center justify-between text-left"
              >
                <div class="flex items-center gap-3">
                  <span class="w-9 h-9 rounded-[10px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center">
                    <mat-icon class="!text-[20px] !w-5 !h-5">male</mat-icon>
                  </span>
                  <div>
                    <p class="text-[14px] font-bold text-[#111113]">Men</p>
                    <p class="text-[12px] text-[#5E5E64]">Show men's garment items</p>
                  </div>
                </div>
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#5E5E64]">chevron_right</mat-icon>
              </button>

              <button
                type="button"
                (click)="confirmGender('both')"
                class="min-h-[54px] px-4 rounded-[14px] border border-[#F5B800] bg-[#FEF6D8]/45 hover:bg-[#FEF6D8]/80 flex items-center justify-between text-left"
              >
                <div class="flex items-center gap-3">
                  <span class="w-9 h-9 rounded-[10px] bg-[#F5B800] text-black flex items-center justify-center">
                    <mat-icon class="!text-[20px] !w-5 !h-5">people</mat-icon>
                  </span>
                  <div>
                    <p class="text-[14px] font-bold text-[#111113]">Both</p>
                    <p class="text-[12px] text-[#5E5E64]">Women &amp; Men tabs with preserved selections</p>
                  </div>
                </div>
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00]">chevron_right</mat-icon>
              </button>
            </div>
          </div>
        </div>
      }

      <app-bottom-nav />
    </div>
  `,
})
export class LaundryPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);

  readonly laundryServices = LAUNDRY_SERVICES;

  readonly topMode = signal<LaundryTopMode>('laundry');
  readonly activeLaundryService = signal<LaundryServiceOption | null>(null);
  readonly genderChoice = signal<GenderChoice | null>(null);
  readonly activeGenderTab = signal<'women' | 'men'>('men');
  readonly genderModalOpen = signal(false);
  readonly searchQuery = signal('');

  readonly isSharedOnly = computed(
    () => this.topMode() === 'laundry' && Boolean(this.activeLaundryService()?.skipGender),
  );

  readonly activeServiceReady = computed(() => {
    if (this.topMode() === 'dry_cleaning') {
      return this.genderChoice() !== null;
    }
    const svc = this.activeLaundryService();
    if (!svc) return false;
    if (svc.skipGender) return true;
    return this.genderChoice() !== null;
  });

  readonly currentGenderGroup = computed<LaundryGenderGroup>(() => {
    if (this.isSharedOnly()) return 'shared';
    const choice = this.genderChoice();
    if (choice === 'men') return 'men';
    if (choice === 'women') return 'women';
    return this.activeGenderTab();
  });

  readonly genderSelectionLabel = computed(() => {
    const choice = this.genderChoice();
    if (choice === 'women') return 'Women';
    if (choice === 'men') return 'Men';
    if (choice === 'both') return 'Women & Men';
    return 'Select section';
  });

  readonly targetCategoryId = computed(() => {
    const cats = this.store.categories();
    if (this.topMode() === 'dry_cleaning') {
      const dryCat = cats.find((c) => {
        const txt = `${c.id} ${c.slug ?? ''} ${c.name}`.toLowerCase();
        return txt.includes('dry') && txt.includes('clean');
      });
      if (dryCat) return dryCat.id;
    }
    const laundryCat = cats.find((c) => {
      const txt = `${c.id} ${c.slug ?? ''} ${c.name}`.toLowerCase();
      return txt.includes('laundry') || txt.includes('dry');
    });
    return laundryCat?.id ?? '';
  });

  private readonly draftItemsForCategory = computed<SelectedOrderItem[]>(() => {
    const catId = this.targetCategoryId();
    if (!catId) return [];
    return this.store.bookingDraft().selectedItemsByCategory[catId] ?? [];
  });

  readonly womenItemCount = computed(() =>
    this.draftItemsForCategory()
      .filter((i) => i.genderGroup === 'women')
      .reduce((sum, i) => sum + this.resolveQty(i), 0),
  );

  readonly menItemCount = computed(() =>
    this.draftItemsForCategory()
      .filter((i) => i.genderGroup === 'men')
      .reduce((sum, i) => sum + this.resolveQty(i), 0),
  );

  readonly totalSelectedCount = computed(() =>
    this.draftItemsForCategory().reduce((sum, i) => sum + this.resolveQty(i), 0),
  );

  readonly estimatedSubtotal = computed<number | null>(() => {
    const items = this.draftItemsForCategory();
    if (items.length === 0) return null;
    let total = 0;
    let hasAnyPrice = false;
    for (const item of items) {
      const qty = this.resolveQty(item);
      if (qty > 0 && typeof item.estimatedUnitPrice === 'number' && item.estimatedUnitPrice > 0) {
        total += item.estimatedUnitPrice * qty;
        hasAnyPrice = true;
      }
    }
    return hasAnyPrice ? total : null;
  });

  readonly visibleProducts = computed<ServiceItem[]>(() => {
    const catId = this.targetCategoryId();
    const all = this.store.services().filter((s) => !catId || s.categoryId === catId);
    const mode = this.topMode();
    const svcOpt = this.activeLaundryService();
    const query = this.searchQuery().trim().toLowerCase();

    const filteredByService = all.filter((item) => {
      const text = `${item.name} ${item.subcategoryName ?? ''} ${item.shortDescription ?? ''} ${item.slug ?? ''}`.toLowerCase();
      if (mode === 'dry_cleaning') {
        const hasSeparateDryCat = this.store.categories().some((c) =>
          `${c.slug ?? ''} ${c.name}`.toLowerCase().includes('dry'),
        );
        return hasSeparateDryCat ? true : text.includes('dry');
      }
      if (svcOpt?.skipGender) {
        return svcOpt.keywords.some((kw) => text.includes(kw));
      }
      // Show active items from the laundry category matching non-bedding when not in bedding service
      return true;
    });

    if (!query) return filteredByService;
    return filteredByService.filter((item) =>
      `${item.name} ${item.subcategoryName ?? ''} ${item.shortDescription ?? ''}`
        .toLowerCase()
        .includes(query),
    );
  });

  readonly groupedProducts = computed(() => {
    const map = new Map<string, {key: string; label: string; items: ServiceItem[]}>();
    for (const product of this.visibleProducts()) {
      const key = product.subcategoryId ?? product.subcategoryName ?? 'items';
      const label = product.subcategoryName ?? 'Catalogue items';
      const existing = map.get(key);
      if (existing) {
        existing.items.push(product);
      } else {
        map.set(key, {key, label, items: [product]});
      }
    }
    return Array.from(map.values());
  });

  readonly summarySections = computed(() => {
    const items = this.draftItemsForCategory();
    const order: {group: LaundryGenderGroup; label: string}[] = [
      {group: 'women', label: 'Women'},
      {group: 'men', label: 'Men'},
      {group: 'shared', label: 'Shared'},
    ];
    return order
      .map((sec) => {
        const secItems = items
          .filter((i) => (i.genderGroup ?? 'shared') === sec.group)
          .map((item) => ({
            key: `${item.serviceId}:${item.genderGroup ?? 'shared'}:${item.serviceOptionSlug ?? ''}`,
            item,
            qty: this.resolveQty(item),
          }))
          .filter((x) => x.qty > 0);
        return {
          ...sec,
          count: secItems.reduce((s, x) => s + x.qty, 0),
          items: secItems,
        };
      })
      .filter((s) => s.items.length > 0);
  });

  ngOnInit(): void {
    void this.store.ensureCatalogueLoaded();
  }

  retryLoad(): void {
    void this.store.ensureCatalogueLoaded(true);
  }

  selectTopMode(mode: LaundryTopMode): void {
    if (this.topMode() === mode) return;
    this.topMode.set(mode);
    if (mode === 'dry_cleaning') {
      this.activeLaundryService.set(null);
      if (!this.genderChoice()) {
        this.genderModalOpen.set(true);
      }
    }
  }

  chooseLaundryService(svc: LaundryServiceOption): void {
    this.activeLaundryService.set(svc);
    if (svc.skipGender) {
      this.genderModalOpen.set(false);
    } else {
      this.genderModalOpen.set(true);
    }
  }

  confirmGender(choice: GenderChoice): void {
    this.genderChoice.set(choice);
    if (choice === 'women') {
      this.activeGenderTab.set('women');
    } else {
      this.activeGenderTab.set('men');
    }
    this.genderModalOpen.set(false);
  }

  onSearchInput(event: Event): void {
    const val = (event.target as HTMLInputElement | null)?.value ?? '';
    this.searchQuery.set(val);
  }

  private matchKey(item: SelectedOrderItem, product: ServiceItem): boolean {
    return (
      item.serviceId === product.id &&
      (item.genderGroup ?? 'shared') === this.currentGenderGroup() &&
      (item.serviceOptionSlug ?? '') === this.currentServiceSlug()
    );
  }

  private currentServiceSlug(): string {
    return this.topMode() === 'dry_cleaning'
      ? 'dry-cleaning'
      : this.activeLaundryService()?.slug ?? 'laundry';
  }

  private currentServiceLabel(): string {
    return this.topMode() === 'dry_cleaning'
      ? 'Dry Cleaning'
      : this.activeLaundryService()?.label ?? 'Laundry';
  }

  private resolveQty(item: SelectedOrderItem): number {
    const svc = this.store.getService(item.serviceId);
    return computeSelectedItemQuantity(item, svc?.variationGroup);
  }

  getItemQty(product: ServiceItem): number {
    const found = this.draftItemsForCategory().find((i) => this.matchKey(i, product));
    return found ? computeSelectedItemQuantity(found, product.variationGroup) : 0;
  }

  getVariationQty(product: ServiceItem, optionId: string): number {
    const found = this.draftItemsForCategory().find((i) => this.matchKey(i, product));
    return sanitizeItemQuantity(found?.variationQuantities?.[optionId] ?? 0);
  }

  adjustBaseQty(product: ServiceItem, delta: number): void {
    const catId = this.targetCategoryId() || product.categoryId;
    if (!catId) return;
    const currentList = [...(this.store.bookingDraft().selectedItemsByCategory[catId] ?? [])];
    const idx = currentList.findIndex((i) => this.matchKey(i, product));
    const currentQty = idx >= 0 ? sanitizeItemQuantity(currentList[idx].quantity) : 0;
    const nextQty = sanitizeItemQuantity(currentQty + delta);

    if (nextQty === 0) {
      if (idx >= 0) currentList.splice(idx, 1);
    } else if (idx >= 0) {
      currentList[idx] = {...currentList[idx], quantity: nextQty};
    } else {
      currentList.push({
        serviceId: product.id,
        productId: product.backendProductId ?? product.id,
        categoryId: catId,
        subcategoryId: product.backendSubcategoryId ?? product.subcategoryId,
        subcategoryName: product.subcategoryName,
        productName: product.name,
        unitLabel: product.unitLabel,
        estimatedUnitPrice: product.startingPrice,
        serviceOperation:
          this.topMode() === 'dry_cleaning' ? 'dry_clean' : product.supportedOperations?.[0],
        quantity: nextQty,
        variationQuantities: {},
        genderGroup: this.currentGenderGroup(),
        serviceOptionSlug: this.currentServiceSlug(),
        serviceGroupLabel: this.currentServiceLabel(),
      });
    }

    this.saveCategoryItems(catId, currentList);
  }

  adjustVariationQty(product: ServiceItem, optionId: string, delta: number): void {
    const catId = this.targetCategoryId() || product.categoryId;
    if (!catId) return;
    const currentList = [...(this.store.bookingDraft().selectedItemsByCategory[catId] ?? [])];
    const idx = currentList.findIndex((i) => this.matchKey(i, product));
    const existingVars = idx >= 0 ? {...currentList[idx].variationQuantities} : {};
    const nextOptQty = sanitizeItemQuantity((existingVars[optionId] ?? 0) + delta);
    if (nextOptQty === 0) {
      delete existingVars[optionId];
    } else {
      existingVars[optionId] = nextOptQty;
    }
    const total = Object.values(existingVars).reduce((s, q) => s + sanitizeItemQuantity(q), 0);

    if (total === 0) {
      if (idx >= 0) currentList.splice(idx, 1);
    } else if (idx >= 0) {
      currentList[idx] = {
        ...currentList[idx],
        quantity: total,
        variationQuantities: existingVars,
      };
    } else {
      currentList.push({
        serviceId: product.id,
        productId: product.backendProductId ?? product.id,
        categoryId: catId,
        subcategoryId: product.backendSubcategoryId ?? product.subcategoryId,
        subcategoryName: product.subcategoryName,
        productName: product.name,
        unitLabel: product.unitLabel,
        estimatedUnitPrice: product.startingPrice,
        serviceOperation:
          this.topMode() === 'dry_cleaning' ? 'dry_clean' : product.supportedOperations?.[0],
        quantity: total,
        variationQuantities: existingVars,
        genderGroup: this.currentGenderGroup(),
        serviceOptionSlug: this.currentServiceSlug(),
        serviceGroupLabel: this.currentServiceLabel(),
      });
    }

    this.saveCategoryItems(catId, currentList);
  }

  private saveCategoryItems(categoryId: string, items: SelectedOrderItem[]): void {
    const currentMap = {...this.store.bookingDraft().selectedItemsByCategory};
    if (items.length === 0) {
      delete currentMap[categoryId];
    } else {
      currentMap[categoryId] = items;
    }
    this.store.updateBookingDraft({
      categoryId,
      selectedItemsByCategory: currentMap,
      fulfilmentMode: 'pickup_delivery',
    });
  }

  clearAll(): void {
    const catId = this.targetCategoryId();
    if (!catId) return;
    this.saveCategoryItems(catId, []);
  }

  continueToBooking(): void {
    const catId = this.targetCategoryId();
    if (!catId || this.totalSelectedCount() === 0) return;
    void this.router.navigate(['/book'], {queryParams: {categoryId: catId}});
  }
}
