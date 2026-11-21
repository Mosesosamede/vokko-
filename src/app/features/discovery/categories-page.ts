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
    <div class="min-h-screen bg-[#F8FAF9] pb-[92px] lg:pb-12">
      <app-desktop-topbar />
      <div class="lg:hidden">
        <app-vokko-header title="All categories" backRoute="/" />
      </div>

      <main class="max-w-6xl mx-auto px-5 lg:px-8 py-6 space-y-5">
        <div class="hidden lg:flex items-center justify-between">
          <div>
            <h1 class="text-[26px] font-bold text-[#17211D]">All service categories</h1>
            <p class="text-[14px] text-[#75827C] mt-1">
              Select a category to browse services and request offers.
            </p>
          </div>
          <a routerLink="/search" class="text-[14px] font-semibold text-[#087F5B] hover:underline">
            Search marketplace
          </a>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          @for (cat of store.categories(); track cat.id) {
            <a
              [routerLink]="['/categories', cat.id]"
              class="bg-white border border-[#E8EEEB] hover:border-[#087F5B] rounded-[16px] overflow-hidden shadow-[0_2px_8px_rgba(23,33,29,0.04)] transition-all flex flex-col"
            >
              <div class="aspect-[4/3] bg-[#E6F4EF] overflow-hidden">
                <img
                  [src]="cat.image"
                  [alt]="cat.name"
                  referrerpolicy="no-referrer"
                  class="w-full h-full object-cover"
                />
              </div>
              <div class="p-3.5 space-y-1">
                <div class="flex items-center gap-1.5">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#087F5B]">
                    {{ cat.icon }}
                  </mat-icon>
                  <h2 class="text-[15px] font-semibold text-[#17211D] truncate">{{ cat.name }}</h2>
                </div>
                <p class="text-[12px] text-[#75827C] tabular-nums">
                  {{ serviceCount(cat.id) }} {{ serviceCount(cat.id) === 1 ? 'service' : 'services' }}
                </p>
              </div>
            </a>
          }
        </div>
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
