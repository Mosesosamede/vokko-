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
import {sanitizeItemQuantity} from '../../core/catalogue-variations';
import {SelectedOrderItem, ServiceItem} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {BottomNav} from '../../shared/bottom-nav';
import {DesktopTopbar} from '../../shared/desktop-topbar';

interface HomeCleaningOption {
  slug: string;
  label: string;
  icon: string;
  keywords: string[];
}

const HOME_CLEANING_OPTIONS: HomeCleaningOption[] = [
  {slug: 'regular', label: 'Regular Home Cleaning', icon: 'cleaning_services', keywords: ['regular', 'standard', 'home']},
  {slug: 'deep', label: 'Deep Home Cleaning', icon: 'auto_awesome', keywords: ['deep', 'thorough']},
  {slug: 'move-in', label: 'Move-In Cleaning', icon: 'login', keywords: ['move-in', 'move in']},
  {slug: 'move-out', label: 'Move-Out Cleaning', icon: 'logout', keywords: ['move-out', 'move out']},
  {slug: 'post-construction', label: 'Post-Construction Cleaning', icon: 'construction', keywords: ['construction', 'renovation', 'after build']},
  {slug: 'kitchen', label: 'Kitchen Cleaning', icon: 'kitchen', keywords: ['kitchen', 'oven', 'appliance']},
  {slug: 'bathroom', label: 'Bathroom & Toilet Cleaning', icon: 'bathtub', keywords: ['bathroom', 'toilet', 'bath', 'restroom']},
  {slug: 'bedroom', label: 'Bedroom Cleaning', icon: 'bed', keywords: ['bedroom']},
  {slug: 'living-room', label: 'Living Room Cleaning', icon: 'chair', keywords: ['living room', 'parlour', 'lounge']},
  {slug: 'office', label: 'Office Cleaning', icon: 'business_center', keywords: ['office', 'workspace', 'commercial']},
];

@Component({
  selector: 'app-home-cleaning-page',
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
                Home Cleaning
              </h1>
              <p class="text-[12px] sm:text-[13px] text-[#5E5E64]">
                Select a cleaning type and add tasks with their quantities.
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

        <!-- 10 Cleaning Services in 2-column grid -->
        <section class="space-y-2.5">
          <h2 class="text-[16px] font-bold text-[#111113]">Choose cleaning service</h2>
          <div class="grid grid-cols-2 gap-3">
            @for (opt of cleaningOptions; track opt.slug) {
              <button
                type="button"
                (click)="selectOption(opt)"
                class="text-left rounded-[16px] p-3.5 border transition-all flex items-center gap-2.5 min-h-[72px]"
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

        <!-- Backend tasks for Home Cleaning -->
        <section class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-[16px] font-bold text-[#111113]">
                {{ activeOption() ? activeOption()!.label + ' tasks' : 'Available cleaning tasks' }}
              </h2>
              <p class="text-[12px] text-[#5E5E64]">
                Measurement units are loaded directly from the backend catalogue.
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
              placeholder="Search cleaning tasks..."
              class="w-full h-[44px] pl-10 pr-4 rounded-[13px] bg-white border border-[#E6E6DF] focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113]"
            />
          </div>

          @if (store.catalogueStatus() === 'loading') {
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              @for (n of [1, 2, 3, 4]; track n) {
                <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 animate-pulse space-y-2">
                  <div class="h-4 w-2/3 bg-[#E6E6DF] rounded"></div>
                  <div class="h-3 w-1/3 bg-[#E6E6DF] rounded"></div>
                </div>
              }
            </div>
          } @else if (visibleTasks().length === 0) {
            <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-6 text-center space-y-2">
              <mat-icon class="!text-[30px] !w-[30px] !h-[30px] text-[#8A5E00]">cleaning_services</mat-icon>
              <p class="text-[14px] font-bold text-[#111113]">No active tasks returned yet</p>
              <p class="text-[12px] text-[#5E5E64] max-w-sm mx-auto">
                No backend catalogue tasks matched this cleaning service. Try switching services or refreshing.
              </p>
              <button
                type="button"
                (click)="retryLoad()"
                class="min-h-[38px] px-4 rounded-[10px] bg-white border border-[#E6E6DF] text-[12px] font-semibold text-[#111113]"
              >
                Refresh catalogue
              </button>
            </div>
          } @else {
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              @for (task of visibleTasks(); track task.id) {
                <div
                  class="bg-white rounded-[16px] p-3.5 border transition-all flex flex-col justify-between gap-3"
                  [class]="getQty(task) > 0 ? 'border-[#F5B800] bg-[#FEF6D8]/25 shadow-sm' : 'border-[#E6E6DF]'"
                >
                  <div>
                    <div class="flex items-start justify-between gap-2">
                      <p class="text-[14px] font-bold text-[#111113] leading-snug">{{ task.name }}</p>
                      @if (getQty(task) > 0) {
                        <span class="px-2 py-0.5 rounded-lg bg-[#F5B800] text-black text-[11px] font-bold tabular-nums shrink-0">
                          ×{{ getQty(task) }}
                        </span>
                      }
                    </div>
                    @if (task.shortDescription) {
                      <p class="text-[12px] text-[#5E5E64] mt-0.5 line-clamp-2">{{ task.shortDescription }}</p>
                    }
                    <p class="text-[12px] font-semibold mt-1" [class]="task.startingPrice ? 'text-[#8A5E00]' : 'text-[#5E5E64]'">
                      @if (task.startingPrice) {
                        From {{ store.formatNgn(task.startingPrice) }}
                      } @else {
                        Priced by matched provider
                      }
                    </p>
                  </div>

                  <div class="flex items-center justify-between pt-2 border-t border-[#E6E6DF]/80">
                    <span class="text-[12px] font-medium text-[#5E5E64]">
                      Unit: {{ task.unitLabel || 'Per task' }}
                    </span>
                    <div class="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        (click)="adjustQty(task, -1)"
                        [disabled]="getQty(task) === 0"
                        aria-label="Decrease quantity"
                        class="w-9 h-9 rounded-[10px] border border-[#E6E6DF] bg-white disabled:opacity-40 flex items-center justify-center text-[#111113]"
                      >
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">remove</mat-icon>
                      </button>
                      <span class="w-8 text-center text-[14px] font-bold tabular-nums">{{ getQty(task) }}</span>
                      <button
                        type="button"
                        (click)="adjustQty(task, 1)"
                        aria-label="Increase quantity"
                        class="w-9 h-9 rounded-[10px] bg-[#111113] text-white flex items-center justify-center"
                      >
                        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">add</mat-icon>
                      </button>
                    </div>
                  </div>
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
            <p class="text-[12px] text-[#5E5E64]">
              {{ totalSelectedCount() }} {{ totalSelectedCount() === 1 ? 'task' : 'tasks' }} selected
            </p>
            <p class="text-[14px] font-bold text-[#111113] tabular-nums">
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
export class HomeCleaningPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);

  readonly cleaningOptions = HOME_CLEANING_OPTIONS;
  readonly activeOption = signal<HomeCleaningOption | null>(null);
  readonly searchQuery = signal('');

  readonly targetCategoryId = computed(() => {
    const cats = this.store.categories();
    const homeCat = cats.find((c) => {
      const txt = `${c.id} ${c.slug ?? ''} ${c.name}`.toLowerCase();
      return (txt.includes('home') || txt.includes('house') || txt.includes('clean')) && !txt.includes('dry') && !txt.includes('upholstery') && !txt.includes('sofa') && !txt.includes('rug');
    });
    return homeCat?.id ?? '';
  });

  private readonly draftItems = computed<SelectedOrderItem[]>(() => {
    const catId = this.targetCategoryId();
    if (!catId) return [];
    return this.store.bookingDraft().selectedItemsByCategory[catId] ?? [];
  });

  readonly totalSelectedCount = computed(() =>
    this.draftItems().reduce((sum, i) => sum + sanitizeItemQuantity(i.quantity), 0),
  );

  readonly estimatedSubtotal = computed<number | null>(() => {
    const items = this.draftItems();
    let total = 0;
    let hasPrice = false;
    for (const item of items) {
      if (item.quantity > 0 && typeof item.estimatedUnitPrice === 'number' && item.estimatedUnitPrice > 0) {
        total += item.estimatedUnitPrice * item.quantity;
        hasPrice = true;
      }
    }
    return hasPrice ? total : null;
  });

  readonly visibleTasks = computed<ServiceItem[]>(() => {
    const catId = this.targetCategoryId();
    const opt = this.activeOption();
    const q = this.searchQuery().trim().toLowerCase();
    const base = this.store.services().filter((s) => !catId || s.categoryId === catId);

    const byOpt = opt
      ? base.filter((s) => {
          const text = `${s.name} ${s.subcategoryName ?? ''} ${s.shortDescription ?? ''}`.toLowerCase();
          return opt.keywords.some((kw) => text.includes(kw));
        })
      : base;

    const candidates = byOpt.length > 0 ? byOpt : base;
    if (!q) return candidates;
    return candidates.filter((s) =>
      `${s.name} ${s.subcategoryName ?? ''} ${s.shortDescription ?? ''}`.toLowerCase().includes(q),
    );
  });

  ngOnInit(): void {
    void this.store.ensureCatalogueLoaded();
  }

  retryLoad(): void {
    void this.store.ensureCatalogueLoaded(true);
  }

  selectOption(opt: HomeCleaningOption): void {
    this.activeOption.set(this.activeOption()?.slug === opt.slug ? null : opt);
  }

  onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  getQty(task: ServiceItem): number {
    const found = this.draftItems().find((i) => i.serviceId === task.id);
    return found ? sanitizeItemQuantity(found.quantity) : 0;
  }

  adjustQty(task: ServiceItem, delta: number): void {
    const catId = this.targetCategoryId() || task.categoryId;
    if (!catId) return;
    const list = [...(this.store.bookingDraft().selectedItemsByCategory[catId] ?? [])];
    const idx = list.findIndex((i) => i.serviceId === task.id);
    const curr = idx >= 0 ? sanitizeItemQuantity(list[idx].quantity) : 0;
    const next = sanitizeItemQuantity(curr + delta);
    if (next === 0) {
      if (idx >= 0) list.splice(idx, 1);
    } else if (idx >= 0) {
      list[idx] = {...list[idx], quantity: next};
    } else {
      list.push({
        serviceId: task.id,
        productId: task.backendProductId ?? task.id,
        categoryId: catId,
        subcategoryId: task.backendSubcategoryId ?? task.subcategoryId,
        subcategoryName: task.subcategoryName,
        productName: task.name,
        unitLabel: task.unitLabel,
        estimatedUnitPrice: task.startingPrice,
        serviceOperation: task.supportedOperations?.[0] ?? 'standard',
        quantity: next,
        variationQuantities: {},
        serviceOptionSlug: this.activeOption()?.slug,
        serviceGroupLabel: this.activeOption()?.label ?? 'Home Cleaning',
      });
    }
    const nextMap = {...this.store.bookingDraft().selectedItemsByCategory};
    if (list.length === 0) {
      delete nextMap[catId];
    } else {
      nextMap[catId] = list;
    }
    this.store.updateBookingDraft({
      categoryId: catId,
      selectedItemsByCategory: nextMap,
      fulfilmentMode: 'self_dropoff',
    });
  }

  continueToBooking(): void {
    const catId = this.targetCategoryId();
    if (!catId || this.totalSelectedCount() === 0) return;
    void this.router.navigate(['/book'], {queryParams: {categoryId: catId}});
  }
}
