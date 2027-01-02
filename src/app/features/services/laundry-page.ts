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
    <div class="min-h-screen bg-[#FAFAF7] pb-24 lg:pb-16">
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
                Choose a service to pick your items and quantities.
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

        <!-- Catalogue loading / error states -->
        @if (store.catalogueStatus() === 'loading' && store.categories().length === 0) {
          <div class="grid grid-cols-2 gap-3" aria-busy="true" aria-label="Loading laundry catalogue">
            @for (n of [1, 2, 3, 4]; track n) {
              <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 animate-pulse space-y-2 h-[108px]">
                <div class="w-9 h-9 bg-[#E6E6DF] rounded-[10px]"></div>
                <div class="h-3.5 w-2/3 bg-[#E6E6DF] rounded"></div>
              </div>
            }
          </div>
        } @else if (store.catalogueStatus() === 'error' && store.categories().length === 0) {
          <div class="bg-[#FDECEC] border border-[#F5B7B7] rounded-[16px] p-4 space-y-2.5">
            <p class="text-[13px] font-semibold text-[#D64545]">
              {{ store.catalogueError() || 'Unable to load laundry categories right now.' }}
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
        } @else if (topMode() === 'laundry') {
          <section class="space-y-2.5">
            <h2 class="text-[16px] font-bold text-[#111113]">Select laundry service</h2>
            <div class="grid grid-cols-2 gap-3">
              @for (svc of displayedLaundryServices(); track svc.slug) {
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
        } @else {
          <!-- Dry Cleaning database-driven subcategories -->
          <section class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h2 class="text-[16px] font-bold text-[#111113]">Dry Cleaning categories</h2>
                <p class="text-[12px] text-[#5E5E64]">
                  Choose a category from the live catalogue to add garments and quantities.
                </p>
              </div>
              <button
                type="button"
                (click)="openDryCleaningGenderModal()"
                class="min-h-[38px] px-3 rounded-[10px] bg-white border border-[#E6E6DF] hover:border-[#F5B800] text-[12px] font-semibold text-[#8A5E00] whitespace-nowrap shrink-0"
              >
                Browse all
              </button>
            </div>

            @if (dryCleaningSubcategories().length > 0) {
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-3" data-testid="dry-cleaning-subcategories">
                @for (sub of dryCleaningSubcategories(); track sub.id) {
                  <button
                    type="button"
                    [attr.data-subcategory-id]="sub.id"
                    (click)="openDryCleaningSubcategory(sub.id)"
                    class="text-left rounded-[16px] p-3.5 bg-white border border-[#E6E6DF] hover:border-[#F5B800] hover:bg-[#FEF6D8]/35 transition-all flex flex-col justify-between gap-2 min-h-[104px]"
                  >
                    <div class="flex items-start justify-between gap-2">
                      <span class="w-10 h-10 rounded-[11px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center overflow-hidden shrink-0">
                        @if (sub.image) {
                          <img [src]="sub.image" [alt]="sub.name" referrerpolicy="no-referrer" class="w-full h-full object-cover" />
                        } @else {
                          <mat-icon class="!text-[20px] !w-5 !h-5">checkroom</mat-icon>
                        }
                      </span>
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#919198]">chevron_right</mat-icon>
                    </div>
                    <div class="min-w-0">
                      <p class="text-[13px] font-bold text-[#111113] leading-snug line-clamp-2">{{ sub.name }}</p>
                      <p class="text-[11px] text-[#5E5E64] tabular-nums mt-0.5">
                        {{ subcategoryItemCount(sub.id) }} {{ subcategoryItemCount(sub.id) === 1 ? 'item' : 'items' }}
                      </p>
                    </div>
                  </button>
                }
              </div>
            } @else {
              <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 text-center space-y-2.5">
                <mat-icon class="!text-[28px] !w-7 !h-7 text-[#8A5E00]">dry_cleaning</mat-icon>
                <p class="text-[14px] font-bold text-[#111113]">No dry-cleaning subcategories returned yet</p>
                <p class="text-[12px] text-[#5E5E64] max-w-sm mx-auto">
                  You can still browse any available dry-cleaning items or refresh to reload the catalogue.
                </p>
                <div class="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    (click)="openDryCleaningGenderModal()"
                    class="min-h-[40px] px-4 rounded-[11px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[12px] font-bold"
                  >
                    Select dry cleaning items
                  </button>
                  <button
                    type="button"
                    (click)="retryLoad()"
                    class="min-h-[40px] px-4 rounded-[11px] bg-white border border-[#E6E6DF] text-[12px] font-semibold text-[#111113]"
                  >
                    Refresh
                  </button>
                </div>
              </div>
            }
          </section>
        }
      </main>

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
  readonly selectedDryCleaningSubcategoryId = signal<string | null>(null);
  readonly genderModalOpen = signal(false);

  readonly targetCategory = computed(() => {
    const cats = this.store.categories();
    if (this.topMode() === 'dry_cleaning') {
      const dryCat = cats.find((c) => {
        const txt = `${c.id} ${c.slug ?? ''} ${c.name}`.toLowerCase();
        return txt.includes('dry') && txt.includes('clean');
      });
      if (dryCat) return dryCat;
    }
    return cats.find((c) => {
      const txt = `${c.id} ${c.slug ?? ''} ${c.name}`.toLowerCase();
      return txt.includes('laundry') || txt.includes('dry');
    });
  });

  readonly targetCategoryId = computed(() => this.targetCategory()?.id ?? '');

  readonly displayedLaundryServices = computed<LaundryServiceOption[]>(() => {
    const groupId = this.targetCategory()?.serviceGroupId;
    const ops = this.store.getServiceOperationsForGroup(groupId);
    if (ops.length === 0) return LAUNDRY_SERVICES;

    const byNormSlug = new Map(
      ops.map((op) => [(op.slug ?? op.code ?? op.name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-'), op]),
    );

    const mappedDefaults = LAUNDRY_SERVICES.map((base) => {
      const matched =
        byNormSlug.get(base.slug) ??
        ops.find((op) => {
          const hay = `${op.slug ?? ''} ${op.code ?? ''} ${op.name ?? ''}`.toLowerCase();
          return base.keywords.some((kw) => hay.includes(kw));
        });
      if (!matched) return base;
      return {
        ...base,
        label: matched.name?.trim() || base.label,
        description: matched.description?.trim() || base.description,
      };
    });

    const knownSlugs = new Set(mappedDefaults.map((item) => item.slug));
    const extras: LaundryServiceOption[] = ops
      .filter((op) => {
        const norm = (op.slug ?? op.code ?? op.name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        if (!norm || knownSlugs.has(norm)) return false;
        const hay = `${op.slug ?? ''} ${op.code ?? ''} ${op.name ?? ''}`.toLowerCase();
        return !LAUNDRY_SERVICES.some((b) => b.keywords.some((kw) => hay.includes(kw))) && !hay.includes('dry');
      })
      .map((op) => ({
        slug: (op.slug ?? op.code ?? op.id).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        label: op.name?.trim() || 'Laundry Service',
        description: op.description?.trim() || 'Database-configured laundry operation.',
        icon: 'local_laundry_service',
        keywords: [op.name?.toLowerCase() ?? 'laundry'],
        skipGender: false,
      }));

    return [...mappedDefaults, ...extras];
  });

  readonly dryCleaningSubcategories = computed(() => {
    const catId = this.targetCategoryId();
    if (!catId) return [];
    return this.store.subcategories().filter((s) => s.categoryId === catId);
  });

  subcategoryItemCount(subcategoryId: string): number {
    return this.store.services().filter((s) => s.subcategoryId === subcategoryId).length;
  }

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
      this.selectedDryCleaningSubcategoryId.set(null);
    }
  }

  openDryCleaningGenderModal(): void {
    this.topMode.set('dry_cleaning');
    this.activeLaundryService.set(null);
    this.selectedDryCleaningSubcategoryId.set(null);
    this.genderModalOpen.set(true);
  }

  openDryCleaningSubcategory(subcategoryId: string): void {
    this.topMode.set('dry_cleaning');
    this.activeLaundryService.set(null);
    this.selectedDryCleaningSubcategoryId.set(subcategoryId);
    this.genderModalOpen.set(true);
  }

  chooseLaundryService(svc: LaundryServiceOption): void {
    this.activeLaundryService.set(svc);
    this.selectedDryCleaningSubcategoryId.set(null);
    if (svc.skipGender) {
      this.genderModalOpen.set(false);
      void this.navigateToBooking(svc.slug, svc.label, 'shared');
    } else {
      this.genderModalOpen.set(true);
    }
  }

  confirmGender(choice: GenderChoice): void {
    this.genderModalOpen.set(false);
    const serviceOption =
      this.topMode() === 'dry_cleaning'
        ? 'dry-cleaning'
        : (this.activeLaundryService()?.slug ?? 'laundry');
    const serviceLabel =
      this.topMode() === 'dry_cleaning'
        ? 'Dry Cleaning'
        : (this.activeLaundryService()?.label ?? 'Laundry');
    void this.navigateToBooking(
      serviceOption,
      serviceLabel,
      choice,
      this.selectedDryCleaningSubcategoryId() ?? undefined,
    );
  }

  private navigateToBooking(
    serviceOption: string,
    serviceLabel: string,
    gender: GenderChoice | 'shared',
    subcategoryId?: string,
  ): Promise<boolean> {
    const queryParams: Record<string, string> = {
      mode: this.topMode(),
      serviceOption,
      serviceLabel,
      gender,
    };
    const catId = this.targetCategoryId();
    if (catId) {
      queryParams['categoryId'] = catId;
    }
    if (subcategoryId) {
      queryParams['subcategoryId'] = subcategoryId;
    }
    return this.router.navigate(['/book'], {queryParams});
  }
}
