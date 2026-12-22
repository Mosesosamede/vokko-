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

        <!-- Dry Cleaning entry card -->
        @if (topMode() === 'dry_cleaning') {
          <section class="space-y-2.5">
            <h2 class="text-[16px] font-bold text-[#111113]">Dry Cleaning service</h2>
            <button
              type="button"
              (click)="openDryCleaningGenderModal()"
              class="w-full text-left rounded-[18px] p-4 sm:p-5 bg-white border border-[#E6E6DF] hover:border-[#F5B800] hover:bg-[#FEF6D8]/35 transition-all flex items-center justify-between gap-3"
            >
              <div class="flex items-center gap-3.5 min-w-0">
                <span class="w-11 h-11 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center shrink-0">
                  <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">dry_cleaning</mat-icon>
                </span>
                <div class="min-w-0">
                  <p class="text-[15px] font-bold text-[#111113]">Select dry cleaning items</p>
                  <p class="text-[12px] sm:text-[13px] text-[#5E5E64] mt-0.5">
                    Choose Women, Men, or Both, then pick items and quantities on the request page.
                  </p>
                </div>
              </div>
              <mat-icon class="!text-[20px] !w-5 !h-5 text-[#8A5E00] shrink-0">arrow_forward</mat-icon>
            </button>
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
  readonly genderModalOpen = signal(false);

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
      this.genderModalOpen.set(true);
    }
  }

  openDryCleaningGenderModal(): void {
    this.topMode.set('dry_cleaning');
    this.activeLaundryService.set(null);
    this.genderModalOpen.set(true);
  }

  chooseLaundryService(svc: LaundryServiceOption): void {
    this.activeLaundryService.set(svc);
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
    void this.navigateToBooking(serviceOption, serviceLabel, choice);
  }

  private navigateToBooking(
    serviceOption: string,
    serviceLabel: string,
    gender: GenderChoice | 'shared',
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
    return this.router.navigate(['/book'], {queryParams});
  }
}
