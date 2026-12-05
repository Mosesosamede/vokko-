import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {ServiceItem} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {ProviderCard} from '../../shared/provider-card';
import {ServiceCard} from '../../shared/service-card';

@Component({
  selector: 'app-search-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, RouterLink, ServiceCard, ProviderCard],
  template: `
    <div class="min-h-screen bg-[#F8FAF9]">
      <header class="sticky top-0 z-30 bg-white border-b border-[#E8EEEB]">
        <div class="max-w-5xl mx-auto px-5 py-3 flex items-center gap-2.5">
          <a
            routerLink="/"
            aria-label="Back to home"
            class="-ml-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#17211D] hover:bg-[#E6F4EF]"
          >
            <mat-icon>arrow_back</mat-icon>
          </a>

          <div class="relative flex-1">
            <mat-icon class="!text-[20px] !w-5 !h-5 text-[#75827C] absolute left-3.5 top-3.5">
              search
            </mat-icon>
            <input
              type="search"
              [formControl]="searchControl"
              placeholder="Search services or providers"
              class="w-full h-[48px] pl-10 pr-4 rounded-[12px] bg-[#F8FAF9] border border-[#E1E9E5] focus:bg-white focus:border-[#087F5B] focus:outline-none text-[14px]"
            />
          </div>

          <button
            type="button"
            (click)="showFilters.set(!showFilters())"
            aria-label="Toggle search filters"
            class="min-h-[48px] min-w-[48px] rounded-[12px] border border-[#E8EEEB] flex items-center justify-center transition-colors"
            [class]="showFilters() ? 'bg-[#E6F4EF] text-[#087F5B] border-[#087F5B]' : 'bg-white text-[#17211D]'"
          >
            <mat-icon>tune</mat-icon>
          </button>
        </div>

        @if (showFilters()) {
          <div class="max-w-5xl mx-auto px-5 pb-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              (click)="verifiedOnly.set(!verifiedOnly())"
              class="h-9 px-3.5 rounded-full text-[12px] font-semibold border transition-colors"
              [class]="
                verifiedOnly()
                  ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                  : 'bg-white border-[#E8EEEB] text-[#75827C]'
              "
            >
              Verified providers only
            </button>
            <button
              type="button"
              (click)="highRatedOnly.set(!highRatedOnly())"
              class="h-9 px-3.5 rounded-full text-[12px] font-semibold border transition-colors"
              [class]="
                highRatedOnly()
                  ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                  : 'bg-white border-[#E8EEEB] text-[#75827C]'
              "
            >
              Rating 4.8+
            </button>
          </div>
        }
      </header>

      <main class="max-w-5xl mx-auto px-5 py-6 space-y-7">
        @if (!query().trim()) {
          @if (store.recentSearches().length > 0) {
            <section class="space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="text-[16px] font-semibold text-[#17211D]">Recent searches</h2>
                <button
                  type="button"
                  (click)="store.clearRecentSearches()"
                  class="min-h-[44px] px-2 text-[13px] font-semibold text-[#75827C] hover:text-[#17211D]"
                >
                  Clear
                </button>
              </div>
              <div class="flex flex-wrap gap-2">
                @for (term of store.recentSearches(); track term) {
                  <button
                    type="button"
                    (click)="applyTerm(term)"
                    class="h-10 px-3.5 rounded-full bg-white border border-[#E8EEEB] text-[13px] text-[#17211D] hover:border-[#087F5B] inline-flex items-center gap-1.5"
                  >
                    <mat-icon class="!text-[16px] !w-4 !h-4 text-[#75827C]">history</mat-icon>
                    <span>{{ term }}</span>
                  </button>
                }
              </div>
            </section>
          }

          <section class="space-y-3">
            <h2 class="text-[16px] font-semibold text-[#17211D]">Popular searches</h2>
            <div class="flex flex-wrap gap-2">
              @for (term of store.popularSearches(); track term) {
                <button
                  type="button"
                  (click)="applyTerm(term)"
                  class="h-10 px-3.5 rounded-full bg-white border border-[#E8EEEB] text-[13px] text-[#17211D] hover:border-[#087F5B]"
                >
                  {{ term }}
                </button>
              }
            </div>
          </section>

          <section class="space-y-3">
            <h2 class="text-[16px] font-semibold text-[#17211D]">Suggested categories</h2>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
              @for (cat of store.categories(); track cat.id) {
                <a
                  [routerLink]="['/categories', cat.id]"
                  class="bg-white border border-[#E8EEEB] hover:border-[#087F5B] rounded-[14px] p-3.5 flex items-center gap-3"
                >
                  <div class="w-10 h-10 rounded-[10px] bg-[#E6F4EF] text-[#087F5B] flex items-center justify-center shrink-0">
                    <mat-icon class="!text-[20px] !w-5 !h-5">{{ cat.icon }}</mat-icon>
                  </div>
                  <span class="text-[13px] font-semibold text-[#17211D]">{{ cat.name }}</span>
                </a>
              }
            </div>
          </section>
        } @else {
          <!-- Matching Categories -->
          @if (matchingCategories().length > 0) {
            <section class="space-y-3">
              <h2 class="text-[16px] font-semibold text-[#17211D]">Categories</h2>
              <div class="flex flex-wrap gap-2.5">
                @for (cat of matchingCategories(); track cat.id) {
                  <a
                    [routerLink]="['/categories', cat.id]"
                    class="h-11 px-4 rounded-[12px] bg-white border border-[#E8EEEB] hover:border-[#087F5B] inline-flex items-center gap-2 text-[14px] font-semibold text-[#17211D]"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#087F5B]">{{ cat.icon }}</mat-icon>
                    <span>{{ cat.name }}</span>
                  </a>
                }
              </div>
            </section>
          }

          <!-- Matching Services -->
          <section class="space-y-3">
            <h2 class="text-[16px] font-semibold text-[#17211D]">
              Services ({{ matchingServices().length }})
            </h2>
            @if (matchingServices().length > 0) {
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                @for (service of matchingServices(); track service.id) {
                  <app-service-card [service]="service" (book)="bookService($event)" />
                }
              </div>
            } @else {
              <p class="text-[14px] text-[#75827C]">No matching services found for "{{ query() }}".</p>
            }
          </section>

          <!-- Matching Provider Brands -->
          <section class="space-y-3">
            <h2 class="text-[16px] font-semibold text-[#17211D]">
              Provider brands ({{ matchingProviders().length }})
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
              <p class="text-[14px] text-[#75827C]">No matching provider brands found.</p>
            }
          </section>
        }
      </main>
    </div>
  `,
})
export class SearchPage {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);

  readonly searchControl = new FormControl('');
  readonly query = signal('');
  readonly showFilters = signal(false);
  readonly verifiedOnly = signal(false);
  readonly highRatedOnly = signal(false);

  readonly matchingCategories = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return [];
    return this.store.categories().filter((c) => c.name.toLowerCase().includes(q));
  });

  readonly matchingServices = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return [];
    return this.store
      .services()
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) || s.shortDescription.toLowerCase().includes(q),
      );
  });

  readonly matchingProviders = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return [];
    return this.store.providers().filter((p) => {
      if (this.verifiedOnly() && !p.verified) return false;
      if (this.highRatedOnly() && p.rating < 4.8) return false;
      return (
        p.name.toLowerCase().includes(q) ||
        p.mainCategoryName.toLowerCase().includes(q) ||
        p.operatingAreas.some((a) => a.toLowerCase().includes(q))
      );
    });
  });

  constructor() {
    this.searchControl.valueChanges.subscribe((val) => {
      this.query.set(val ?? '');
    });
  }

  applyTerm(term: string): void {
    this.searchControl.setValue(term);
    this.store.addRecentSearch(term);
  }

  bookService(service: ServiceItem): void {
    if (this.query().trim()) {
      this.store.addRecentSearch(this.query().trim());
    }
    this.store.initBookingDraft({
      categoryId: service.categoryId,
      serviceId: service.id,
    });
    this.router.navigateByUrl('/book?step=2');
  }

  openProvider(id: string): void {
    if (this.query().trim()) {
      this.store.addRecentSearch(this.query().trim());
    }
    this.router.navigate(['/providers', id]);
  }
}
