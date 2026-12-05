import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-provider-profile-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, VokkoHeader],
  template: `
    @if (provider(); as prov) {
      <div class="min-h-screen bg-[#FAFAF7] pb-28">
        <app-vokko-header [title]="prov.name" backRoute="/providers" />

        <main class="max-w-4xl mx-auto px-5 lg:px-8 py-5 space-y-6">
          <!-- Top cover & brand summary -->
          <section class="bg-white border border-[#E6E6DF] rounded-[20px] overflow-hidden shadow-[0_2px_8px_rgba(17,17,19,0.04)]">
            <div class="h-44 sm:h-56 bg-[#FEF6D8] overflow-hidden">
              <img
                [src]="prov.coverImage"
                [alt]="prov.name + ' portfolio'"
                referrerpolicy="no-referrer"
                class="w-full h-full object-cover"
              />
            </div>

            <div class="p-5 flex items-start gap-4">
              <div
                class="w-16 h-16 -mt-10 rounded-[16px] border-2 border-white shadow-sm flex items-center justify-center font-extrabold text-[20px] text-[#8A5E00] shrink-0"
                [style.background-color]="prov.brandTint"
              >
                {{ prov.initials }}
              </div>

              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-1.5">
                  <h2 class="text-[21px] font-bold text-[#111113] truncate">{{ prov.name }}</h2>
                  @if (prov.verified) {
                    <mat-icon class="!text-[20px] !w-5 !h-5 text-[#8A5E00] shrink-0">verified</mat-icon>
                  }
                </div>
                <p class="text-[14px] text-[#5E5E64] mt-0.5">{{ prov.mainCategoryName }}</p>
                <div class="flex items-center gap-2 mt-2 text-[14px] tabular-nums">
                  <span class="inline-flex items-center gap-1 font-bold text-[#111113]">
                    <mat-icon class="!text-[16px] !w-4 !h-4 text-[#C78316]">star</mat-icon>
                    {{ prov.rating.toFixed(1) }}
                  </span>
                  <span class="text-[#5E5E64]">({{ prov.reviewCount }} customer reviews)</span>
                </div>
              </div>
            </div>
          </section>

          <!-- About -->
          <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-2">
            <h3 class="text-[17px] font-semibold text-[#111113]">About</h3>
            <p class="text-[14px] text-[#5E5E64] leading-relaxed">{{ prov.about }}</p>
          </section>

          <!-- Services offered -->
          <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-3">
            <h3 class="text-[17px] font-semibold text-[#111113]">Services offered</h3>
            <div class="divide-y divide-[#E6E6DF]">
              @for (srv of offeredServices(); track srv.id) {
                <div class="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div class="min-w-0">
                    <p class="text-[15px] font-semibold text-[#111113]">{{ srv.name }}</p>
                    <p class="text-[13px] text-[#5E5E64] truncate">{{ srv.shortDescription }}</p>
                  </div>
                  <button
                    type="button"
                    (click)="requestWithService(srv.id)"
                    class="min-h-[40px] px-3.5 rounded-[10px] bg-[#FEF6D8] text-[#8A5E00] text-[13px] font-semibold shrink-0 whitespace-nowrap"
                  >
                    Select
                  </button>
                </div>
              }
            </div>
          </section>

          <!-- Locations & Availability -->
          <section class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-2">
              <h3 class="text-[16px] font-semibold text-[#111113]">Service locations</h3>
              <p class="text-[14px] text-[#5E5E64]">
                {{ prov.operatingAreas.join(' · ') }}
              </p>
            </div>

            <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-5 space-y-2">
              <h3 class="text-[16px] font-semibold text-[#111113]">Availability</h3>
              <p class="text-[14px] text-[#5E5E64]">{{ prov.availability }}</p>
            </div>
          </section>

          <!-- Portfolio -->
          <section class="space-y-3">
            <h3 class="text-[17px] font-semibold text-[#111113]">Portfolio</h3>
            <div class="grid grid-cols-3 gap-2.5">
              @for (img of prov.portfolioImages; track $index) {
                <button
                  type="button"
                  (click)="lightboxImage.set(img)"
                  class="aspect-square rounded-[14px] overflow-hidden border border-[#E6E6DF] bg-[#FEF6D8]"
                >
                  <img
                    [src]="img"
                    [alt]="prov.name + ' work sample'"
                    referrerpolicy="no-referrer"
                    class="w-full h-full object-cover hover:scale-105 transition-transform"
                  />
                </button>
              }
            </div>
          </section>

          <!-- Customer reviews -->
          <section class="space-y-3">
            <h3 class="text-[17px] font-semibold text-[#111113]">Customer reviews</h3>
            @if (prov.reviews.length > 0) {
              <div class="space-y-3">
                @for (rev of prov.reviews; track rev.id) {
                  <article class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 space-y-2">
                    <div class="flex items-center justify-between">
                      <p class="text-[14px] font-semibold text-[#111113]">{{ rev.authorName }}</p>
                      <span class="text-[13px] font-semibold text-[#111113] tabular-nums inline-flex items-center gap-1">
                        <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-[#C78316]">star</mat-icon>
                        {{ rev.rating.toFixed(1) }}
                      </span>
                    </div>
                    <p class="text-[12px] text-[#5E5E64]">{{ rev.serviceName }} · {{ rev.dateLabel }}</p>
                    <p class="text-[14px] text-[#111113] leading-relaxed">{{ rev.comment }}</p>
                  </article>
                }
              </div>
            } @else {
              <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-5">
                <p class="text-[14px] text-[#5E5E64]">No written reviews yet for this provider.</p>
              </div>
            }
          </section>
        </main>

        <!-- Sticky Bottom CTA -->
        <div class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6E6DF] px-5 py-3.5 pb-safe">
          <div class="max-w-4xl mx-auto">
            <button
              type="button"
              (click)="requestProvider()"
              class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold transition-colors"
            >
              Request this provider
            </button>
          </div>
        </div>

        <!-- Full-screen image viewer -->
        @if (lightboxImage()) {
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Portfolio image preview"
            class="fixed inset-0 z-50 flex flex-col items-center justify-center p-5"
          >
            <button
              type="button"
              (click)="lightboxImage.set(null)"
              aria-label="Close image viewer backdrop"
              class="fixed inset-0 bg-black/90 cursor-default"
            ></button>
            <div class="relative z-10 flex flex-col items-center max-w-full">
              <button
                type="button"
                (click)="lightboxImage.set(null)"
                aria-label="Close image viewer"
                class="self-end min-h-[44px] min-w-[44px] rounded-full bg-white/15 text-white flex items-center justify-center mb-4"
              >
                <mat-icon>close</mat-icon>
              </button>
              <img
                [src]="lightboxImage()"
                [alt]="prov.name + ' full portfolio image'"
                referrerpolicy="no-referrer"
                class="max-h-[80vh] max-w-full rounded-[16px] object-contain"
              />
            </div>
          </div>
        }
      </div>
    } @else {
      <div class="min-h-screen bg-[#FAFAF7] flex flex-col items-center justify-center p-6 text-center">
        <p class="text-[16px] font-semibold text-[#111113]">Provider not found.</p>
        <button
          type="button"
          (click)="goBackToProviders()"
          class="mt-4 h-12 px-5 rounded-[12px] bg-[#F5B800] text-black text-[14px] font-semibold"
        >
          Browse professionals
        </button>
      </div>
    }
  `,
})
export class ProviderProfilePage {
  private readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly providerId = signal(this.route.snapshot.paramMap.get('providerId') ?? '');
  readonly lightboxImage = signal<string | null>(null);

  readonly provider = computed(() => this.store.getProvider(this.providerId()));

  readonly offeredServices = computed(() => {
    const prov = this.provider();
    if (!prov) return [];
    return this.store.services().filter((s) => prov.serviceIds.includes(s.id));
  });

  constructor() {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('providerId') ?? '';
      this.providerId.set(id);
      if (id) {
        void this.store.hydratePublicProvider(id);
      }
    });
  }

  requestProvider(): void {
    const prov = this.provider();
    if (!prov) return;
    this.store.initBookingDraft({
      providerId: prov.id,
      serviceId: prov.serviceIds[0],
    });
    this.router.navigateByUrl('/book?step=2');
  }

  requestWithService(serviceId: string): void {
    const prov = this.provider();
    if (!prov) return;
    this.store.initBookingDraft({
      providerId: prov.id,
      serviceId,
    });
    this.router.navigateByUrl('/book?step=2');
  }

  goBackToProviders(): void {
    this.router.navigateByUrl('/providers');
  }
}
