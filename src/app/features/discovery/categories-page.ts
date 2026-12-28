import {ChangeDetectionStrategy, Component, inject} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {BottomNav} from '../../shared/bottom-nav';
import {DesktopTopbar} from '../../shared/desktop-topbar';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-categories-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, RouterLink, VokkoHeader, BottomNav, DesktopTopbar],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-[92px] lg:pb-12">
      <app-desktop-topbar />
      <div class="lg:hidden">
        <app-vokko-header title="All categories" backRoute="/" />
      </div>

      <main class="max-w-6xl mx-auto px-5 lg:px-8 py-6 space-y-5">
        <div class="hidden lg:flex items-center justify-between">
          <div>
            <h1 class="text-[26px] font-bold text-[#111113]">All service categories</h1>
            <p class="text-[14px] text-[#5E5E64] mt-1">
              Select a category to browse services and request offers.
            </p>
          </div>
          <a routerLink="/search" class="text-[14px] font-semibold text-[#8A5E00] hover:underline">
            Search marketplace
          </a>
        </div>

        @if (store.isOffline()) {
          <div class="p-3 rounded-[12px] bg-[#FFF5DF] border border-[#EED9A5] text-[#8A5E00] text-[13px] flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">wifi_off</mat-icon>
            <span>You are offline. Showing saved service categories.</span>
          </div>
        }

        @if (store.catalogueStatus() === 'loading' && store.categories().length === 0) {
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            @for (i of [1, 2, 3, 4]; track i) {
              <div class="h-44 rounded-[16px] bg-white border border-[#E6E6DF] animate-pulse"></div>
            }
          </div>
        } @else if (store.catalogueStatus() === 'error' && store.categories().length === 0) {
          <div class="bg-white border border-[#F5B7B7] rounded-[16px] p-8 text-center space-y-3">
            <mat-icon class="!text-[40px] !w-10 !h-10 text-[#D64545]">cloud_off</mat-icon>
            <p class="text-[14px] text-[#5E5E64]">
              {{ store.catalogueError() || 'Could not load service categories.' }}
            </p>
            <button
              type="button"
              (click)="store.ensureCatalogueLoaded(true)"
              class="min-h-[42px] px-4 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] text-[13px] font-semibold"
            >
              Retry
            </button>
          </div>
        } @else {
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            @for (cat of store.categories(); track cat.id) {
              <a
                [routerLink]="['/categories', cat.id]"
                class="bg-white border border-[#E6E6DF] hover:border-[#F5B800] rounded-[16px] overflow-hidden shadow-[0_2px_8px_rgba(17,17,19,0.04)] transition-all flex flex-col"
              >
                <div class="aspect-[4/3] bg-[#FEF6D8] overflow-hidden">
                  <img
                    [src]="cat.image"
                    [alt]="cat.name"
                    referrerpolicy="no-referrer"
                    class="w-full h-full object-cover"
                  />
                </div>
                <div class="p-3.5 space-y-1">
                  <div class="flex items-center gap-1.5">
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00]">
                      {{ cat.icon }}
                    </mat-icon>
                    <h2 class="text-[15px] font-semibold text-[#111113] truncate">{{ cat.name }}</h2>
                  </div>
                  <p class="text-[12px] text-[#5E5E64] tabular-nums">
                    {{ serviceCount(cat.id) }} {{ serviceCount(cat.id) === 1 ? 'service' : 'services' }}
                  </p>
                </div>
              </a>
            } @empty {
              <div class="col-span-full bg-white border border-[#E6E6DF] rounded-[16px] p-10 text-center space-y-2">
                <mat-icon class="!text-[40px] !w-10 !h-10 text-[#919198]">category</mat-icon>
                <h2 class="text-[16px] font-semibold text-[#111113]">No service categories yet</h2>
                <p class="text-[13px] text-[#5E5E64]">Check back shortly or tap retry to reload the catalogue.</p>
                <button
                  type="button"
                  (click)="store.ensureCatalogueLoaded(true)"
                  class="mt-2 min-h-[40px] px-4 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] text-[13px] font-semibold"
                >
                  Retry
                </button>
              </div>
            }
          </div>
        }
      </main>

      <app-bottom-nav />
    </div>
  `,
})
export class CategoriesPage {
  readonly store = inject(VokkoStore);

  serviceCount(categoryId: string): number {
    return this.store.services().filter((s) => s.categoryId === categoryId).length;
  }
}
