import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router} from '@angular/router';
import {ServiceItem} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {DesktopTopbar} from '../../shared/desktop-topbar';
import {ProviderCard} from '../../shared/provider-card';
import {ServiceCard} from '../../shared/service-card';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-service-listing-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, VokkoHeader, DesktopTopbar, ServiceCard, ProviderCard],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-12">
      <app-desktop-topbar />
      <app-vokko-header
        [title]="category()?.name ?? 'Services'"
        [subtitle]="category()?.shortDescription ?? ''"
        backRoute="/categories"
      />

      <main class="max-w-6xl mx-auto px-5 lg:px-8 py-5 space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center gap-3">
          <div class="relative flex-1">
            <mat-icon class="!text-[20px] !w-5 !h-5 text-[#5E5E64] absolute left-3.5 top-3.5">
              search
            </mat-icon>
            <input
              type="search"
              [formControl]="searchControl"
              [placeholder]="'Search in ' + (category()?.name ?? 'category')"
              class="w-full h-[48px] pl-10 pr-4 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
            />
          </div>

          <div class="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              (click)="verifiedOnly.set(!verifiedOnly())"
              class="h-10 px-3.5 rounded-full text-[13px] font-semibold border whitespace-nowrap shrink-0 transition-colors"
              [class]="
                verifiedOnly()
                  ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                  : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
              "
            >
              Verified providers
            </button>
            <button
              type="button"
              (click)="highRatingOnly.set(!highRatingOnly())"
              class="h-10 px-3.5 rounded-full text-[13px] font-semibold border whitespace-nowrap shrink-0 transition-colors"
              [class]="
                highRatingOnly()
                  ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                  : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
              "
            >
              Rating 4.8+
            </button>
            <button
              type="button"
              (click)="localAreaOnly.set(!localAreaOnly())"
              class="h-10 px-3.5 rounded-full text-[13px] font-semibold border whitespace-nowrap shrink-0 transition-colors"
              [class]="
                localAreaOnly()
                  ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                  : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
              "
            >
              Near {{ store.activeAddress()?.area ?? 'your area' }}
            </button>
          </div>
        </div>

        <section class="space-y-3.5">
          <h2 class="text-[18px] font-bold text-[#111113]">
            Available services ({{ filteredServices().length }})
          </h2>
          @if (filteredServices().length > 0) {
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              @for (service of filteredServices(); track service.id) {
                <app-service-card [service]="service" (book)="bookService($event)" />
              }
            </div>
          } @else {
            <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-6 text-center">
              <p class="text-[14px] text-[#5E5E64]">No services match your search in this category.</p>
            </div>
          }
        </section>

        <section class="space-y-3.5">
          <h2 class="text-[18px] font-bold text-[#111113]">
            Professionals for {{ category()?.name }} ({{ matchingProviders().length }})
          </h2>
          @if (matchingProviders().length > 0) {
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              @for (provider of matchingProviders(); track provider.id) {
                <app-provider-card
                  [provider]="provider"
                  [activeArea]="store.activeAddress()?.area ?? ''"
                  (selectProvider)="openProvider($event)"
                />
              }
            </div>
          } @else {
            <p class="text-[14px] text-[#5E5E64]">
              Adjust your filters to see more professionals serving this category.
            </p>
          }
        </section>
      </main>
    </div>
  `,
})
export class ServiceListingPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly categoryId = signal(this.route.snapshot.paramMap.get('categoryId') ?? 'home-cleaning');
  readonly searchControl = new FormControl('');
  readonly query = signal('');
  readonly verifiedOnly = signal(false);
  readonly highRatingOnly = signal(false);
  readonly localAreaOnly = signal(false);

  readonly category = computed(() => this.store.getCategory(this.categoryId()));

  readonly categoryServices = computed(() =>
    this.store.services().filter((s) => s.categoryId === this.categoryId()),
  );

  readonly filteredServices = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.categoryServices().filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.shortDescription.toLowerCase().includes(q),
    );
  });

  readonly matchingProviders = computed(() => {
    const serviceIds = new Set(this.categoryServices().map((s) => s.id));
    const area = this.store.activeAddress()?.area ?? '';
    return this.store.providers().filter((p) => {
      const offersService =
        p.mainCategoryId === this.categoryId() || p.serviceIds.some((id) => serviceIds.has(id));
      if (!offersService) return false;
      if (this.verifiedOnly() && !p.verified) return false;
      if (this.highRatingOnly() && p.rating < 4.8) return false;
      if (this.localAreaOnly() && area && !p.operatingAreas.includes(area)) return false;
      return true;
    });
  });

  constructor() {
    this.route.paramMap.subscribe((params) => {
      this.categoryId.set(params.get('categoryId') ?? 'home-cleaning');
    });
    this.searchControl.valueChanges.subscribe((v) => this.query.set(v ?? ''));
  }

  bookService(service: ServiceItem): void {
    this.store.initBookingDraft({
      categoryId: service.categoryId,
      serviceId: service.id,
    });
    this.router.navigateByUrl('/book?step=2');
  }

  openProvider(id: string): void {
    this.router.navigate(['/providers', id]);
  }
}
