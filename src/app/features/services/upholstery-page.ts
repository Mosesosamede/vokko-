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
  formatServiceOperationLabel,
  sanitizeItemQuantity,
} from '../../core/catalogue-variations';
import {ServiceOperation} from '../../core/customer-api.models';
import {SelectedOrderItem, ServiceItem} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {BottomNav} from '../../shared/bottom-nav';
import {DesktopTopbar} from '../../shared/desktop-topbar';

interface UpholsteryOption {
  slug: string;
  label: string;
  icon: string;
  keywords: string[];
}

const UPHOLSTERY_OPTIONS: UpholsteryOption[] = [
  {slug: 'sofa', label: 'Sofas', icon: 'weekend', keywords: ['sofa', 'couch', 'sectional', 'loveseat']},
  {slug: 'rug', label: 'Rugs', icon: 'texture', keywords: ['rug', 'runner']},
  {slug: 'carpet', label: 'Carpets', icon: 'layers', keywords: ['carpet', 'floor mat']},
  {slug: 'mattress', label: 'Mattresses', icon: 'bed', keywords: ['mattress', 'bed']},
  {slug: 'chair', label: 'Chairs', icon: 'chair', keywords: ['chair', 'armchair', 'recliner', 'dining']},
  {slug: 'upholstered-furniture', label: 'Upholstered Furniture', icon: 'king_bed', keywords: ['upholster', 'furniture', 'ottoman', 'headboard', 'bench']},
  {slug: 'curtains', label: 'Curtains & Blinds', icon: 'curtains', keywords: ['curtain', 'blind', 'drape']},
  {slug: 'cushions', label: 'Cushions & Pillows', icon: 'crop_square', keywords: ['cushion', 'pillow', 'throw']},
  {slug: 'car', label: 'Car Upholstery', icon: 'directions_car', keywords: ['car', 'vehicle', 'auto', 'seat']},
  {slug: 'outdoor', label: 'Outdoor Upholstery', icon: 'deck', keywords: ['outdoor', 'patio', 'garden']},
];

@Component({
  selector: 'app-upholstery-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, BottomNav, DesktopTopbar],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-[156px] lg:pb-16">
      <app-desktop-topbar />

      <main class="max-w-4xl mx-auto px-4 sm:px-5 lg:px-8 pt-4 lg:pt-6 space-y-5">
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
                Sofa &amp; Rug Cleaning
              </h1>
              <p class="text-[12px] sm:text-[13px] text-[#5E5E64]">
                General Upholstery Cleaning — select items and quantities.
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

        @if (store.isOffline() || store.catalogueUsingCache()) {
          <div class="bg-[#FEF6D8] border border-[#FDE68A] rounded-[14px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-[12px] text-[#6E4900]">
            <div class="flex items-center gap-2 min-w-0">
              <mat-icon class="!text-[17px] !w-[17px] !h-[17px] shrink-0">wifi_off</mat-icon>
              <span>Showing saved catalogue while offline. Selections are preserved.</span>
            </div>
            <button type="button" (click)="retryLoad()" class="font-bold underline shrink-0">Retry</button>
          </div>
        }

        <!-- Upholstery areas -->
        <section class="space-y-2.5">
          <h2 class="text-[16px] font-bold text-[#111113]">Upholstery areas</h2>
          <div class="grid grid-cols-2 gap-3">
            @for (opt of upholsteryOptions; track opt.slug) {
              <button
                type="button"
                (click)="selectOption(opt)"
                class="text-left rounded-[16px] p-3.5 border transition-all flex items-center gap-2.5 min-h-[70px]"
                [class]="
                  activeOption()?.slug === opt.slug
                    ? 'bg-[#FEF6D8]/75 border-[#F5B800] shadow-sm'
                    : 'bg-white border-[#E6E6DF] hover:border-[#F5B800]'
                "
              >
                <span
                  class="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                  [class]="
                    activeOption()?.slug === opt.slug
                      ? 'bg-[#F5B800] text-black'
                      : 'bg-[#FEF6D8] text-[#8A5E00]'
                  "
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5">{{ opt.icon }}</mat-icon>
                </span>
                <span class="text-[13px] font-bold text-[#111113] leading-snug line-clamp-2">
                  {{ opt.label }}
                </span>
              </button>
            }
          </div>
        </section>

        <!-- Database-driven upholstery items -->
        <section class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-[16px] font-bold text-[#111113]">
                {{ activeOption() ? activeOption()!.label : 'All upholstery items' }}
              </h2>
              <p class="text-[12px] text-[#5E5E64]">
                Size and material options appear only when provided by the catalogue. Prices are calculated after matching.
              </p>
            </div>
            @if (activeOption()) {
              <button
                type="button"
                (click)="activeOption.set(null)"
                class="text-[12px] font-semibold text-[#8A5E00] hover:underline shrink-0"
              >
                Show all
              </button>
            }
          </div>

          <div class="relative">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#5E5E64] absolute left-3.5 top-1/2 -translate-y-1/2">
              search
            </mat-icon>
            <input
              type="search"
              [value]="searchQuery()"
              (input)="onSearch($event)"
              placeholder="Search sofa, rug, carpet, mattress..."
              class="w-full h-[44px] pl-10 pr-4 rounded-[13px] bg-white border border-[#E6E6DF] focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113]"
            />
          </div>

          @if (store.catalogueStatus() === 'loading' && visibleItems().length === 0) {
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3" aria-busy="true">
              @for (n of [1, 2, 3, 4]; track n) {
                <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 animate-pulse space-y-2">
                  <div class="h-4 w-2/3 bg-[#E6E6DF] rounded"></div>
                  <div class="h-3 w-1/3 bg-[#E6E6DF] rounded"></div>
                </div>
              }
            </div>
          } @else if (store.catalogueStatus() === 'error' && visibleItems().length === 0) {
            <div class="bg-[#FDECEC] border border-[#F5B7B7] rounded-[18px] p-5 text-center space-y-2.5">
              <p class="text-[14px] font-bold text-[#D64545]">
                {{ store.catalogueError() || 'Unable to load upholstery items right now.' }}
              </p>
              <button
                type="button"
                (click)="retryLoad()"
                class="min-h-[40px] px-4 rounded-[10px] bg-white border border-[#F5B7B7] text-[#D64545] text-[12px] font-semibold inline-flex items-center gap-1.5"
              >
                <mat-icon class="!text-[16px] !w-4 !h-4">refresh</mat-icon>
                <span>Try again</span>
              </button>
            </div>
          } @else if (visibleItems().length === 0) {
            <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-6 text-center space-y-2">
              <mat-icon class="!text-[30px] !w-[30px] !h-[30px] text-[#8A5E00]">weekend</mat-icon>
              <p class="text-[14px] font-bold text-[#111113]">No matching upholstery items found</p>
              <p class="text-[12px] text-[#5E5E64] max-w-sm mx-auto">
                No active catalogue products matched this upholstery filter. Show all items or refresh the catalogue.
              </p>
              <div class="flex items-center justify-center gap-2 pt-1">
                @if (activeOption() || searchQuery()) {
                  <button
                    type="button"
                    (click)="clearFilters()"
                    class="min-h-[38px] px-4 rounded-[10px] bg-[#F5B800] text-black text-[12px] font-bold"
                  >
                    Show all items
                  </button>
                }
                <button
                  type="button"
                  (click)="retryLoad()"
                  class="min-h-[38px] px-4 rounded-[10px] bg-white border border-[#E6E6DF] text-[12px] font-semibold text-[#111113]"
                >
                  Refresh catalogue
                </button>
              </div>
            </div>
          } @else {
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              @for (item of visibleItems(); track item.id) {
                @let selected = getDraftItem(item.id);
                @let qty = getQty(item);
                @let imgSrc = productImageUrl(item);
                @let hasVariations = (item.variationGroup?.options?.length ?? 0) > 0;

                <div
                  class="bg-white rounded-[16px] p-3.5 border transition-all flex flex-col justify-between gap-3"
                  [class]="qty > 0 ? 'border-[#F5B800] bg-[#FEF6D8]/25 shadow-sm' : 'border-[#E6E6DF]'"
                >
                  <div class="flex items-start gap-3">
                    @if (imgSrc && !failedImages()[item.id]) {
                      <img
                        [src]="imgSrc"
                        [alt]="item.name"
                        referrerpolicy="no-referrer"
                        (error)="markImageFailed(item.id)"
                        class="w-12 h-12 rounded-[10px] border border-[#E6E6DF] object-cover shrink-0"
                      />
                    } @else {
                      <span class="w-12 h-12 rounded-[10px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                        <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">weekend</mat-icon>
                      </span>
                    }

                    <div class="min-w-0 flex-1">
                      <div class="flex items-start justify-between gap-2">
                        <p class="text-[14px] font-bold text-[#111113] leading-snug">{{ item.name }}</p>
                        @if (qty > 0) {
                          <span class="px-2 py-0.5 rounded-lg bg-[#F5B800] text-black text-[11px] font-bold tabular-nums shrink-0">
                            ×{{ qty }}
                          </span>
                        }
                      </div>
                      @if (item.shortDescription && item.shortDescription !== 'Verified blimi service') {
                        <p class="text-[12px] text-[#5E5E64] mt-0.5 line-clamp-2">{{ item.shortDescription }}</p>
                      }
                      <p class="text-[12px] font-medium text-[#5E5E64] mt-1">
                        Priced by matched provider
                      </p>
                    </div>
                  </div>

                  <!-- Backend-supplied variations (only when provided by catalogue) -->
                  @if (hasVariations) {
                    <div class="pt-2 border-t border-[#E6E6DF]/80 space-y-2">
                      <p class="text-[11px] font-semibold text-[#5E5E64]">{{ item.variationGroup!.label }}</p>
                      <div class="grid grid-cols-1 gap-1.5">
                        @for (opt of item.variationGroup!.options; track opt.id) {
                          @let optQty = selected?.variationQuantities?.[opt.id] ?? 0;
                          <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[10px] bg-[#FAFAF7] border border-[#E6E6DF]">
                            <span class="text-[12px] font-semibold text-[#111113] truncate">{{ opt.label }}</span>
                            <div class="inline-flex items-center gap-1">
                              <button
                                type="button"
                                (click)="adjustVariationQty(item, opt.id, -1)"
                                [disabled]="optQty === 0"
                                [attr.aria-label]="'Decrease ' + opt.label + ' ' + item.name"
                                class="w-7 h-7 rounded-[8px] border border-[#E6E6DF] bg-white disabled:opacity-40 flex items-center justify-center"
                              >
                                <mat-icon class="!text-[16px] !w-4 !h-4">remove</mat-icon>
                              </button>
                              <span class="w-6 text-center text-[12px] font-bold tabular-nums">{{ optQty }}</span>
                              <button
                                type="button"
                                (click)="adjustVariationQty(item, opt.id, 1)"
                                [attr.aria-label]="'Increase ' + opt.label + ' ' + item.name"
                                class="w-7 h-7 rounded-[8px] bg-[#111113] text-white flex items-center justify-center"
                              >
                                <mat-icon class="!text-[16px] !w-4 !h-4">add</mat-icon>
                              </button>
                            </div>
                          </div>
                        }
                      </div>
                    </div>
                  } @else {
                    <div class="flex items-center justify-between pt-2 border-t border-[#E6E6DF]/80">
                      <span class="text-[12px] font-medium text-[#5E5E64]">
                        {{ item.unitLabel || 'Per item' }}
                      </span>
                      <div class="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          (click)="adjustQty(item, -1)"
                          [disabled]="qty === 0"
                          [attr.aria-label]="'Decrease ' + item.name"
                          class="w-9 h-9 rounded-[10px] border border-[#E6E6DF] bg-white disabled:opacity-40 flex items-center justify-center text-[#111113]"
                        >
                          <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">remove</mat-icon>
                        </button>
                        <span class="w-8 text-center text-[14px] font-bold tabular-nums">{{ qty }}</span>
                        <button
                          type="button"
                          (click)="adjustQty(item, 1)"
                          [attr.aria-label]="'Increase ' + item.name"
                          class="w-9 h-9 rounded-[10px] bg-[#111113] text-white flex items-center justify-center"
                        >
                          <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">add</mat-icon>
                        </button>
                      </div>
                    </div>
                  }

                  <!-- Supported operations (only when catalogue supplies multiple options) -->
                  @if (qty > 0 && item.supportedOperations && item.supportedOperations.length > 1) {
                    <div class="pt-2 border-t border-[#E6E6DF]/70 flex items-center gap-1.5 flex-wrap">
                      <span class="text-[11px] font-semibold text-[#5E5E64]">Option:</span>
                      @for (op of item.supportedOperations; track op) {
                        @let activeOp = selected?.serviceOperation ?? item.supportedOperations[0];
                        <button
                          type="button"
                          (click)="setOperation(item, op)"
                          class="min-h-[30px] px-2.5 rounded-[8px] text-[11px] font-semibold border transition-colors"
                          [class]="
                            activeOp === op
                              ? 'bg-[#111113] border-[#111113] text-white'
                              : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
                          "
                        >
                          {{ formatOp(op) }}
                        </button>
                      }
                    </div>
                  }

                  <!-- Customer notes (when selected) -->
                  @if (qty > 0) {
                    <div class="pt-2 border-t border-[#E6E6DF]/70">
                      <input
                        type="text"
                        maxlength="300"
                        [value]="selected?.notes ?? ''"
                        (input)="setNotes(item, $event)"
                        placeholder="Add material or stain notes (optional)"
                        class="w-full h-9 px-3 rounded-[9px] bg-[#FAFAF7] border border-[#E6E6DF] focus:bg-white focus:border-[#F5B800] focus:outline-none text-[12px] text-[#111113]"
                      />
                    </div>
                  }
                </div>
              }
            </div>
          }
        </section>
      </main>

      <!-- Sticky bottom bar -->
      <div class="fixed bottom-[70px] lg:bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-[#E6E6DF] px-4 py-3">
        <div class="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div>
            <p class="text-[12px] text-[#5E5E64]" aria-live="polite">
              @if (feedbackMessage()) {
                <span class="font-semibold text-[#8A5E00]">{{ feedbackMessage() }}</span>
              } @else {
                {{ totalSelectedCount() }} {{ totalSelectedCount() === 1 ? 'item' : 'items' }} selected
              }
            </p>
            <p class="text-[14px] font-bold text-[#111113]">
              Pricing calculated after matching
            </p>
          </div>
          <button
            type="button"
            (click)="continueToBooking()"
            [disabled]="totalSelectedCount() === 0"
            class="min-h-[46px] px-5 rounded-[13px] bg-[#F5B800] hover:bg-[#E0A800] disabled:bg-[#E6E6DF] disabled:text-[#5E5E64] text-black text-[14px] font-bold inline-flex items-center gap-1.5"
          >
            <span>Continue</span>
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">arrow_forward</mat-icon>
          </button>
        </div>
      </div>

      <app-bottom-nav />
    </div>
  `,
})
export class UpholsteryPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);

  readonly upholsteryOptions = UPHOLSTERY_OPTIONS;
  readonly activeOption = signal<UpholsteryOption | null>(null);
  readonly searchQuery = signal('');
  readonly failedImages = signal<Record<string, boolean>>({});
  readonly feedbackMessage = signal<string | null>(null);

  private feedbackTimer?: ReturnType<typeof setTimeout>;

  readonly targetCategoryId = computed(() => {
    const cats = this.store.categories();
    const match = cats.find((c) => {
      const txt = `${c.id} ${c.slug ?? ''} ${c.name}`.toLowerCase();
      return (
        txt.includes('upholstery') ||
        txt.includes('sofa') ||
        txt.includes('rug') ||
        txt.includes('carpet') ||
        txt.includes('furniture')
      );
    });
    return match?.id ?? '';
  });

  private readonly draftItems = computed<SelectedOrderItem[]>(() => {
    const catId = this.targetCategoryId();
    if (!catId) return [];
    return this.store.bookingDraft().selectedItemsByCategory[catId] ?? [];
  });

  readonly totalSelectedCount = computed(() =>
    this.draftItems().reduce((sum, i) => sum + sanitizeItemQuantity(i.quantity), 0),
  );

  readonly visibleItems = computed<ServiceItem[]>(() => {
    const catId = this.targetCategoryId();
    const opt = this.activeOption();
    const q = this.searchQuery().trim().toLowerCase();
    const base = this.store.services().filter((s) => (catId ? s.categoryId === catId : false));

    const byOpt = opt
      ? base.filter((s) => {
          const text = `${s.name} ${s.subcategoryName ?? ''} ${s.shortDescription ?? ''}`.toLowerCase();
          return opt.keywords.some((kw) => text.includes(kw));
        })
      : base;

    if (!q) return byOpt;
    return byOpt.filter((s) =>
      `${s.name} ${s.subcategoryName ?? ''} ${s.shortDescription ?? ''}`.toLowerCase().includes(q),
    );
  });

  ngOnInit(): void {
    void this.store.ensureCatalogueLoaded();
  }

  retryLoad(): void {
    void this.store.ensureCatalogueLoaded(true);
  }

  selectOption(opt: UpholsteryOption): void {
    this.activeOption.set(this.activeOption()?.slug === opt.slug ? null : opt);
  }

  clearFilters(): void {
    this.activeOption.set(null);
    this.searchQuery.set('');
  }

  onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  productImageUrl(item: ServiceItem): string | null {
    const first = item.imageUrls?.[0];
    if (first) return first;
    if (item.hasExplicitImage && item.image) return item.image;
    return null;
  }

  markImageFailed(id: string): void {
    this.failedImages.update((prev) => ({...prev, [id]: true}));
  }

  getDraftItem(itemId: string): SelectedOrderItem | undefined {
    return this.draftItems().find((i) => i.serviceId === itemId);
  }

  getQty(item: ServiceItem): number {
    const found = this.getDraftItem(item.id);
    return found ? sanitizeItemQuantity(found.quantity) : 0;
  }

  adjustQty(item: ServiceItem, delta: number): void {
    const curr = this.getQty(item);
    const next = sanitizeItemQuantity(curr + delta);
    this.store.setDraftItemQuantity(item, next, item.supportedOperations?.[0], {
      serviceOptionSlug: this.activeOption()?.slug,
      serviceGroupLabel: this.activeOption()?.label ?? 'Sofa & Rug Cleaning',
    });
    this.flashFeedback(next > 0 ? `Updated ${item.name} (×${next})` : `Removed ${item.name}`);
  }

  adjustVariationQty(item: ServiceItem, optionId: string, delta: number): void {
    const curr = this.getDraftItem(item.id)?.variationQuantities?.[optionId] ?? 0;
    const next = sanitizeItemQuantity(curr + delta);
    this.store.setDraftItemVariationQuantity(item, optionId, next, item.supportedOperations?.[0], {
      serviceOptionSlug: this.activeOption()?.slug,
      serviceGroupLabel: this.activeOption()?.label ?? 'Sofa & Rug Cleaning',
    });
    this.flashFeedback(`Updated ${item.name}`);
  }

  setOperation(item: ServiceItem, operation: ServiceOperation): void {
    this.store.setDraftItemOperation(item, operation);
    this.flashFeedback(`Updated option for ${item.name}`);
  }

  setNotes(item: ServiceItem, event: Event): void {
    const notes = (event.target as HTMLInputElement | null)?.value ?? '';
    this.store.setDraftItemNotes(item, notes);
  }

  formatOp(op: ServiceOperation): string {
    return formatServiceOperationLabel(op);
  }

  private flashFeedback(msg: string): void {
    this.feedbackMessage.set(msg);
    if (this.feedbackTimer) clearTimeout(this.feedbackTimer);
    this.feedbackTimer = setTimeout(() => this.feedbackMessage.set(null), 1800);
  }

  continueToBooking(): void {
    const catId = this.targetCategoryId() || this.visibleItems()[0]?.categoryId;
    if (!catId || this.totalSelectedCount() === 0) return;
    void this.router.navigate(['/book'], {queryParams: {categoryId: catId}});
  }
}
