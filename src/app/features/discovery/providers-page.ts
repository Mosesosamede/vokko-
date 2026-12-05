import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {DesktopTopbar} from '../../shared/desktop-topbar';
import {ProviderCard} from '../../shared/provider-card';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-providers-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, VokkoHeader, DesktopTopbar, ProviderCard],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-12">
      <app-desktop-topbar />
      <app-vokko-header title="Professionals" subtitle="Verified companies and specialists" backRoute="/" />

      <main class="max-w-6xl mx-auto px-5 lg:px-8 py-5 space-y-5">
        <div class="flex flex-col sm:flex-row gap-3">
          <div class="relative flex-1">
            <mat-icon class="!text-[20px] !w-5 !h-5 text-[#5E5E64] absolute left-3.5 top-3.5">
              search
            </mat-icon>
            <input
              type="search"
              [formControl]="searchControl"
              placeholder="Search provider name, category, or area"
              class="w-full h-[48px] pl-10 pr-4 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
            />
          </div>

          <select
            [formControl]="sortControl"
            aria-label="Sort professionals"
            class="h-[48px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] text-[14px] font-medium text-[#111113]"
          >
            <option value="recommended">Sort: Recommended</option>
            <option value="rating">Sort: Highest rated</option>
            <option value="reviews">Sort: Most reviews</option>
          </select>
        </div>

        <div class="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            type="button"
            (click)="selectedCategory.set('all')"
            class="h-9 px-3.5 rounded-full text-[13px] font-semibold border whitespace-nowrap shrink-0"
            [class]="
              selectedCategory() === 'all'
                ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
            "
          >
            All services
          </button>
          <button
            type="button"
            (click)="verifiedOnly.set(!verifiedOnly())"
            class="h-9 px-3.5 rounded-full text-[13px] font-semibold border whitespace-nowrap shrink-0"
            [class]="
              verifiedOnly()
                ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
            "
          >
            Verified only
          </button>
          @for (cat of store.categories(); track cat.id) {
            <button
              type="button"
              (click)="selectedCategory.set(cat.id)"
              class="h-9 px-3.5 rounded-full text-[13px] font-semibold border whitespace-nowrap shrink-0"
              [class]="
                selectedCategory() === cat.id
                  ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                  : 'bg-white border-[#E6E6DF] text-[#5E5E64]'
              "
            >
              {{ cat.name }}
            </button>
          }
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          @for (provider of filteredProviders(); track provider.id) {
            <app-provider-card
              [provider]="provider"
              [activeArea]="store.activeAddress()?.area ?? ''"
              (selectProvider)="openProvider($event)"
            />
          }
        </div>
      </main>
    </div>
  `,
})
export class ProvidersPage {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);

  readonly searchControl = new FormControl('');
  readonly sortControl = new FormControl('recommended');
  readonly query = signal('');
  readonly sortBy = signal('recommended');
  readonly selectedCategory = signal('all');
  readonly verifiedOnly = signal(false);

  readonly filteredProviders = computed(() => {
    const q = this.query().trim().toLowerCase();
    const cat = this.selectedCategory();
    const ver = this.verifiedOnly();
    const sort = this.sortBy();

    const list = this.store.providers().filter((p) => {
      if (ver && !p.verified) return false;
      if (cat !== 'all' && p.mainCategoryId !== cat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.mainCategoryName.toLowerCase().includes(q) ||
        p.operatingAreas.some((a) => a.toLowerCase().includes(q))
      );
    });

    if (sort === 'rating') {
      return [...list].sort((a, b) => b.rating - a.rating);
    }
    if (sort === 'reviews') {
      return [...list].sort((a, b) => b.reviewCount - a.reviewCount);
    }
    return list;
  });

  constructor() {
    this.searchControl.valueChanges.subscribe((v) => this.query.set(v ?? ''));
    this.sortControl.valueChanges.subscribe((v) => this.sortBy.set(v ?? 'recommended'));
  }

  openProvider(id: string): void {
    this.router.navigate(['/providers', id]);
  }
}
