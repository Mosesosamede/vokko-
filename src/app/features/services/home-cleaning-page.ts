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

interface HomeCleaningOption {
  slug: string;
  label: string;
  icon: string;
  keywords: string[];
}

const HOME_CLEANING_OPTIONS: HomeCleaningOption[] = [
  {slug: 'general', label: 'General House Cleaning', icon: 'cleaning_services', keywords: ['general', 'house', 'regular', 'standard', 'home']},
  {slug: 'bedroom', label: 'Bedroom Cleaning', icon: 'bed', keywords: ['bedroom']},
  {slug: 'bathroom', label: 'Bathroom Cleaning', icon: 'bathtub', keywords: ['bathroom', 'toilet', 'bath', 'restroom']},
  {slug: 'kitchen', label: 'Kitchen Cleaning', icon: 'kitchen', keywords: ['kitchen', 'oven', 'appliance']},
  {slug: 'living-room', label: 'Living Room Cleaning', icon: 'chair', keywords: ['living room', 'parlour', 'lounge']},
  {slug: 'floor', label: 'Floor Cleaning', icon: 'grid_view', keywords: ['floor', 'tile', 'mop', 'scrub']},
  {slug: 'window', label: 'Window Cleaning', icon: 'window', keywords: ['window', 'glass']},
  {slug: 'deep', label: 'Deep Cleaning', icon: 'auto_awesome', keywords: ['deep', 'thorough']},
  {slug: 'move-in', label: 'Move-In Cleaning', icon: 'login', keywords: ['move-in', 'move in']},
  {slug: 'move-out', label: 'Move-Out Cleaning', icon: 'logout', keywords: ['move-out', 'move out']},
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

        <!-- Cleaning type filter grid -->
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

        <!-- Database-driven tasks for Home Cleaning -->
        <section class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-[16px] font-bold text-[#111113]">
                {{ activeOption() ? activeOption()!.label + ' tasks' : 'Available cleaning tasks' }}
              </h2>
              <p class="text-[12px] text-[#5E5E64]">
                Units and options come directly from the live catalogue. Prices are calculated after provider matching.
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

          @if (store.catalogueStatus() === 'loading' && visibleTasks().length === 0) {
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3" aria-busy="true">
              @for (n of [1, 2, 3, 4]; track n) {
                <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 animate-pulse space-y-2">
                  <div class="h-4 w-2/3 bg-[#E6E6DF] rounded"></div>
                  <div class="h-3 w-1/3 bg-[#E6E6DF] rounded"></div>
                </div>
              }
            </div>
          } @else if (store.catalogueStatus() === 'error' && visibleTasks().length === 0) {
            <div class="bg-[#FDECEC] border border-[#F5B7B7] rounded-[18px] p-5 text-center space-y-2.5">
              <p class="text-[14px] font-bold text-[#D64545]">
                {{ store.catalogueError() || 'Unable to load home cleaning tasks right now.' }}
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
          } @else if (visibleTasks().length === 0) {
            <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-6 text-center space-y-2">
              <mat-icon class="!text-[30px] !w-[30px] !h-[30px] text-[#8A5E00]">cleaning_services</mat-icon>
              <p class="text-[14px] font-bold text-[#111113]">No matching tasks found</p>
              <p class="text-[12px] text-[#5E5E64] max-w-sm mx-auto">
                No active catalogue tasks matched your current filter. Show all tasks or refresh the catalogue.
              </p>
              <div class="flex items-center justify-center gap-2 pt-1">
                @if (activeOption() || searchQuery()) {
                  <button
                    type="button"
                    (click)="clearFilters()"
                    class="min-h-[38px] px-4 rounded-[10px] bg-[#F5B800] text-black text-[12px] font-bold"
                  >
                    Show all tasks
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
              @for (task of visibleTasks(); track task.id) {
                @let selected = getDraftItem(task.id);
                @let qty = getQty(task);
                @let imgSrc = productImageUrl(task);
                @let hasVariations = (task.variationGroup?.options?.length ?? 0) > 0;

                <div
                  class="bg-white rounded-[16px] p-3.5 border transition-all flex flex-col justify-between gap-3"
                  [class]="qty > 0 ? 'border-[#F5B800] bg-[#FEF6D8]/25 shadow-sm' : 'border-[#E6E6DF]'"
                >
                  <div class="flex items-start gap-3">
                    @if (imgSrc && !failedImages()[task.id]) {
                      <img
                        [src]="imgSrc"
                        [alt]="task.name"
                        referrerpolicy="no-referrer"
                        (error)="markImageFailed(task.id)"
                        class="w-12 h-12 rounded-[10px] border border-[#E6E6DF] object-cover shrink-0"
                      />
                    } @else {
                      <span class="w-12 h-12 rounded-[10px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                        <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">cleaning_services</mat-icon>
                      </span>
                    }

                    <div class="min-w-0 flex-1">
                      <div class="flex items-start justify-between gap-2">
                        <p class="text-[14px] font-bold text-[#111113] leading-snug">{{ task.name }}</p>
                        @if (qty > 0) {
                          <span class="px-2 py-0.5 rounded-lg bg-[#F5B800] text-black text-[11px] font-bold tabular-nums shrink-0">
                            ×{{ qty }}
                          </span>
                        }
                      </div>
                      @if (task.shortDescription && task.shortDescription !== 'Verified blimi service') {
                        <p class="text-[12px] text-[#5E5E64] mt-0.5 line-clamp-2">{{ task.shortDescription }}</p>
                      }
                      <p class="text-[12px] font-medium text-[#5E5E64] mt-1">
                        Priced by matched provider
                      </p>
                    </div>
                  </div>

                  <!-- Backend-supplied variations (rendered only when provided by catalogue) -->
                  @if (hasVariations) {
                    <div class="pt-2 border-t border-[#E6E6DF]/80 space-y-2">
                      <p class="text-[11px] font-semibold text-[#5E5E64]">{{ task.variationGroup!.label }}</p>
                      <div class="grid grid-cols-1 gap-1.5">
                        @for (opt of task.variationGroup!.options; track opt.id) {
                          @let optQty = selected?.variationQuantities?.[opt.id] ?? 0;
                          <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[10px] bg-[#FAFAF7] border border-[#E6E6DF]">
                            <span class="text-[12px] font-semibold text-[#111113] truncate">{{ opt.label }}</span>
                            <div class="inline-flex items-center gap-1">
                              <button
                                type="button"
                                (click)="adjustVariationQty(task, opt.id, -1)"
                                [disabled]="optQty === 0"
                                [attr.aria-label]="'Decrease ' + opt.label + ' ' + task.name"
                                class="w-7 h-7 rounded-[8px] border border-[#E6E6DF] bg-white disabled:opacity-40 flex items-center justify-center"
                              >
                                <mat-icon class="!text-[16px] !w-4 !h-4">remove</mat-icon>
                              </button>
                              <span class="w-6 text-center text-[12px] font-bold tabular-nums">{{ optQty }}</span>
                              <button
                                type="button"
                                (click)="adjustVariationQty(task, opt.id, 1)"
                                [attr.aria-label]="'Increase ' + opt.label + ' ' + task.name"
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
                        Unit: {{ task.unitLabel || 'Per task' }}
                      </span>
                      <div class="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          (click)="adjustQty(task, -1)"
                          [disabled]="qty === 0"
                          [attr.aria-label]="'Decrease ' + task.name"
                          class="w-9 h-9 rounded-[10px] border border-[#E6E6DF] bg-white disabled:opacity-40 flex items-center justify-center text-[#111113]"
                        >
                          <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">remove</mat-icon>
                        </button>
                        <span class="w-8 text-center text-[14px] font-bold tabular-nums">{{ qty }}</span>
                        <button
                          type="button"
                          (click)="adjustQty(task, 1)"
                          [attr.aria-label]="'Increase ' + task.name"
                          class="w-9 h-9 rounded-[10px] bg-[#111113] text-white flex items-center justify-center"
                        >
                          <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">add</mat-icon>
                        </button>
                      </div>
                    </div>
                  }

                  <!-- Supported operations (only when catalogue defines multiple options) -->
                  @if (qty > 0 && task.supportedOperations && task.supportedOperations.length > 1) {
                    <div class="pt-2 border-t border-[#E6E6DF]/70 flex items-center gap-1.5 flex-wrap">
                      <span class="text-[11px] font-semibold text-[#5E5E64]">Option:</span>
                      @for (op of task.supportedOperations; track op) {
                        @let activeOp = selected?.serviceOperation ?? task.supportedOperations[0];
                        <button
                          type="button"
                          (click)="setOperation(task, op)"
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
                        (input)="setNotes(task, $event)"
                        placeholder="Add instructions (optional)"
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
                {{ totalSelectedCount() }} {{ totalSelectedCount() === 1 ? 'task' : 'tasks' }} selected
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
export class HomeCleaningPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);

  readonly cleaningOptions = HOME_CLEANING_OPTIONS;
  readonly activeOption = signal<HomeCleaningOption | null>(null);
  readonly searchQuery = signal('');
  readonly failedImages = signal<Record<string, boolean>>({});
  readonly feedbackMessage = signal<string | null>(null);

  private feedbackTimer?: ReturnType<typeof setTimeout>;

  readonly targetCategoryId = computed(() => {
    const cats = this.store.categories();
    const homeCat = cats.find((c) => {
      const txt = `${c.id} ${c.slug ?? ''} ${c.name}`.toLowerCase();
      return (
        (txt.includes('home') || txt.includes('house') || txt.includes('clean')) &&
        !txt.includes('dry') &&
        !txt.includes('upholstery') &&
        !txt.includes('sofa') &&
        !txt.includes('rug')
      );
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

  readonly visibleTasks = computed<ServiceItem[]>(() => {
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

  selectOption(opt: HomeCleaningOption): void {
    this.activeOption.set(this.activeOption()?.slug === opt.slug ? null : opt);
  }

  clearFilters(): void {
    this.activeOption.set(null);
    this.searchQuery.set('');
  }

  onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement | null)?.value ?? '');
  }

  productImageUrl(task: ServiceItem): string | null {
    const first = task.imageUrls?.[0];
    if (first) return first;
    if (task.hasExplicitImage && task.image) return task.image;
    return null;
  }

  markImageFailed(id: string): void {
    this.failedImages.update((prev) => ({...prev, [id]: true}));
  }

  getDraftItem(taskId: string): SelectedOrderItem | undefined {
    return this.draftItems().find((i) => i.serviceId === taskId);
  }

  getQty(task: ServiceItem): number {
    const found = this.getDraftItem(task.id);
    return found ? sanitizeItemQuantity(found.quantity) : 0;
  }

  adjustQty(task: ServiceItem, delta: number): void {
    const curr = this.getQty(task);
    const next = sanitizeItemQuantity(curr + delta);
    this.store.setDraftItemQuantity(task, next, task.supportedOperations?.[0], {
      serviceOptionSlug: this.activeOption()?.slug,
      serviceGroupLabel: this.activeOption()?.label ?? 'Home Cleaning',
    });
    this.flashFeedback(next > 0 ? `Updated ${task.name} (×${next})` : `Removed ${task.name}`);
  }

  adjustVariationQty(task: ServiceItem, optionId: string, delta: number): void {
    const curr = this.getDraftItem(task.id)?.variationQuantities?.[optionId] ?? 0;
    const next = sanitizeItemQuantity(curr + delta);
    this.store.setDraftItemVariationQuantity(task, optionId, next, task.supportedOperations?.[0], {
      serviceOptionSlug: this.activeOption()?.slug,
      serviceGroupLabel: this.activeOption()?.label ?? 'Home Cleaning',
    });
    this.flashFeedback(`Updated ${task.name}`);
  }

  setOperation(task: ServiceItem, operation: ServiceOperation): void {
    this.store.setDraftItemOperation(task, operation);
    this.flashFeedback(`Updated option for ${task.name}`);
  }

  setNotes(task: ServiceItem, event: Event): void {
    const notes = (event.target as HTMLInputElement | null)?.value ?? '';
    this.store.setDraftItemNotes(task, notes);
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
    const catId = this.targetCategoryId();
    if (!catId || this.totalSelectedCount() === 0) return;
    void this.router.navigate(['/book'], {queryParams: {categoryId: catId}});
  }
}
