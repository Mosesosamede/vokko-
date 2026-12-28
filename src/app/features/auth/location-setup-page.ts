import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {GeocodedLocationResult} from '../../core/customer-api.models';
import {NominatimGeocodingService} from '../../core/nominatim-geocoding.service';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';
import {LatLngPoint, MapPin, VokkoMap} from '../../shared/vokko-map';

@Component({
  selector: 'app-location-setup-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, VokkoHeader, VokkoMap],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] flex flex-col">
      <app-vokko-header title="Service location" [showBack]="true" backRoute="/" />

      <main class="flex-1 max-w-xl w-full mx-auto px-5 py-5 space-y-5">
        <div>
          <h2 class="text-[24px] font-bold text-[#111113] leading-tight">
            Where do you need a service?
          </h2>
          <p class="text-[14px] text-[#5E5E64] mt-1">
            Use GPS, search OpenStreetMap, or move the pin to confirm your exact address.
          </p>
        </div>

        @if (store.isOffline()) {
          <div class="p-3 rounded-[12px] bg-[#FFF5DF] border border-[#EED9A5] text-[#8A5E00] text-[13px] flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">wifi_off</mat-icon>
            <span>You are offline. Saved addresses remain available, and online lookup will resume when connected.</span>
          </div>
        }

        <div class="space-y-2">
          <div class="relative">
            <mat-icon class="!text-[20px] !w-5 !h-5 text-[#5E5E64] absolute left-3.5 top-4">
              search
            </mat-icon>
            <input
              type="text"
              [formControl]="searchControl"
              placeholder="Search street, estate, or area (e.g. Victoria Island)"
              class="w-full h-[52px] pl-11 pr-10 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
            />
            @if (searchQuery()) {
              <button
                type="button"
                (click)="clearSearch()"
                aria-label="Clear address search"
                class="absolute right-2 top-2 w-9 h-9 rounded-[9px] flex items-center justify-center text-[#5E5E64] hover:text-[#111113]"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">close</mat-icon>
              </button>
            }
          </div>

          <button
            type="button"
            [disabled]="detecting()"
            (click)="detectLocation()"
            class="w-full min-h-[48px] px-4 rounded-[14px] bg-[#FEF6D8] hover:bg-[#FDE68A]/50 text-[#8A5E00] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            <mat-icon class="!text-[20px] !w-5 !h-5" [class.animate-spin]="detecting()">
              {{ detecting() ? 'sync' : 'my_location' }}
            </mat-icon>
            <span>{{ detecting() ? 'Detecting exact GPS location...' : 'Use current GPS location' }}</span>
          </button>
        </div>

        @if (searchingLocations()) {
          <div class="p-3 rounded-[12px] bg-white border border-[#E6E6DF] text-[13px] text-[#5E5E64] flex items-center gap-2">
            <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-[#8A5E00] animate-spin">sync</mat-icon>
            <span>Searching OpenStreetMap addresses...</span>
          </div>
        } @else if (searchError()) {
          <div class="p-3 rounded-[12px] bg-[#FDECEC] border border-[#F5B7B7] text-[#D64545] text-[13px] flex items-center justify-between gap-2">
            <span>{{ searchError() }}</span>
            <button
              type="button"
              (click)="retrySearch()"
              class="px-2.5 py-1 rounded-[8px] bg-white text-[#D64545] text-[12px] font-semibold shrink-0"
            >
              Retry
            </button>
          </div>
        } @else if (searchAttempted() && liveLocations().length === 0) {
          <div class="p-3 rounded-[12px] bg-white border border-[#E6E6DF] text-[13px] text-[#5E5E64]">
            No matching addresses found. Try a broader street name or drag the map pin directly.
          </div>
        }

        @if (liveLocations().length > 0) {
          <section class="space-y-2">
            <h3 class="text-[12px] font-semibold text-[#5E5E64]">Select a result to place the pin</h3>
            <div class="space-y-2">
              @for (loc of liveLocations(); track loc.placeId) {
                <button
                  type="button"
                  (click)="previewLocationResult(loc)"
                  class="w-full text-left p-3.5 rounded-[14px] bg-white border border-[#E6E6DF] hover:border-[#F5B800] flex items-start gap-3 transition-colors"
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5 text-[#8A5E00] mt-0.5 shrink-0">place</mat-icon>
                  <div class="min-w-0 flex-1">
                    <p class="text-[14px] font-semibold text-[#111113] truncate">
                      {{ loc.street || loc.city || loc.formattedAddress }}
                    </p>
                    <p class="text-[12px] text-[#5E5E64] truncate">{{ loc.formattedAddress }}</p>
                    <p class="text-[11px] text-[#919198] tabular-nums mt-0.5">
                      {{ formatCoord(loc.latitude) }}, {{ formatCoord(loc.longitude) }}
                    </p>
                  </div>
                </button>
              }
            </div>
          </section>
        }

        <section class="space-y-2">
          <app-vokko-map
            mode="pickup"
            [pickupPin]="mapPin()"
            [latitude]="pinLat()"
            [longitude]="pinLng()"
            [zoom]="hasExactPin() ? 17 : 12"
            [draggable]="true"
            (pinMoved)="onMapPinMoved($event)"
            containerClass="h-[250px] rounded-[20px] shadow-[0_4px_16px_rgba(17,17,19,0.06)]"
          />
          <div class="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[#5E5E64]">
            @if (hasExactPin()) {
              <span class="tabular-nums font-medium text-[#111113] inline-flex items-center gap-1">
                <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-[#16834A]">gps_fixed</mat-icon>
                <span>Exact pin: {{ formatCoord(pinLat()!) }}, {{ formatCoord(pinLng()!) }}</span>
              </span>
            } @else {
              <span>Tap anywhere on the map or use GPS to place your exact pin.</span>
            }
            @if (reverseGeocoding()) {
              <span class="text-[#8A5E00] font-semibold inline-flex items-center gap-1">
                <mat-icon class="!text-[14px] !w-3.5 !h-3.5 animate-spin">sync</mat-icon>
                <span>Looking up street...</span>
              </span>
            }
          </div>
        </section>

        @if (geoMessage()) {
          <div class="text-[13px] text-[#111113] bg-white border border-[#E6E6DF] rounded-[12px] p-3 flex items-start gap-2">
            <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-[#8A5E00] shrink-0 mt-0.5">info</mat-icon>
            <span>{{ geoMessage() }}</span>
          </div>
        }

        @if (successMessage()) {
          <div
            role="status"
            class="p-3 rounded-[12px] bg-[#FEF9E2] border border-[#FDE68A] text-[#16834A] text-[13px] flex items-center gap-2"
          >
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">check_circle</mat-icon>
            <span>{{ successMessage() }}</span>
          </div>
        }

        @if (errorMessage()) {
          <div
            role="alert"
            class="p-3 rounded-[12px] bg-[#FDECEC] border border-[#F5B7B7] text-[#D64545] text-[13px] flex items-center justify-between gap-2"
          >
            <span>{{ errorMessage() }}</span>
            @if (lastFailedAction() === 'reverse' && hasExactPin()) {
              <button
                type="button"
                (click)="reverseGeocodeExactPin(pinLat()!, pinLng()!)"
                class="px-2.5 py-1 rounded-[8px] bg-white text-[#D64545] text-[12px] font-semibold shrink-0"
              >
                Retry
              </button>
            }
          </div>
        }

        <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 space-y-4">
          <button
            type="button"
            (click)="showManual.set(!showManual())"
            class="w-full min-h-[44px] flex items-center justify-between text-[15px] font-semibold text-[#111113]"
          >
            <span>{{ hasExactPin() ? 'Confirm & save address details' : 'Enter address manually' }}</span>
            <mat-icon>{{ showManual() ? 'expand_less' : 'expand_more' }}</mat-icon>
          </button>

          @if (showManual()) {
            <form [formGroup]="manualForm" (ngSubmit)="saveManual()" class="space-y-3 pt-2 border-t border-[#E6E6DF]">
              <div>
                <label for="loc-label" class="block text-[12px] font-semibold text-[#111113] mb-1">Label</label>
                <select
                  id="loc-label"
                  formControlName="label"
                  class="w-full h-[50px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] text-[14px]"
                >
                  <option value="Home">Home</option>
                  <option value="Work">Work</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="loc-recipient-name" class="block text-[12px] font-semibold text-[#111113] mb-1">Recipient name</label>
                  <input
                    id="loc-recipient-name"
                    type="text"
                    formControlName="recipientName"
                    placeholder="Full name"
                    class="w-full h-[50px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] text-[14px]"
                  />
                </div>
                <div>
                  <label for="loc-recipient-phone" class="block text-[12px] font-semibold text-[#111113] mb-1">Recipient phone</label>
                  <input
                    id="loc-recipient-phone"
                    type="tel"
                    formControlName="recipientPhone"
                    placeholder="+234 800 000 0000"
                    class="w-full h-[50px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] text-[14px]"
                  />
                </div>
              </div>
              <div>
                <label for="loc-street" class="block text-[12px] font-semibold text-[#111113] mb-1">Address line</label>
                <input
                  id="loc-street"
                  type="text"
                  formControlName="street"
                  placeholder="House / flat number and street"
                  class="w-full h-[50px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] text-[14px]"
                />
                @if (manualForm.controls.street.touched && manualForm.controls.street.invalid) {
                  <p class="text-[12px] text-[#D64545] mt-1">Address line is required.</p>
                }
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="loc-city" class="block text-[12px] font-semibold text-[#111113] mb-1">City</label>
                  <input
                    id="loc-city"
                    type="text"
                    formControlName="city"
                    placeholder="Lagos"
                    class="w-full h-[50px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] text-[14px]"
                  />
                </div>
                <div>
                  <label for="loc-state" class="block text-[12px] font-semibold text-[#111113] mb-1">State</label>
                  <input
                    id="loc-state"
                    type="text"
                    formControlName="state"
                    placeholder="Lagos State"
                    class="w-full h-[50px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] text-[14px]"
                  />
                </div>
              </div>
              <div>
                <label for="loc-landmark" class="block text-[12px] font-semibold text-[#111113] mb-1">Landmark (optional)</label>
                <input
                  id="loc-landmark"
                  type="text"
                  formControlName="landmark"
                  placeholder="Nearest bustop, gate, or building"
                  class="w-full h-[50px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] text-[14px]"
                />
              </div>
              <button
                type="submit"
                [disabled]="savingAddress()"
                class="w-full h-[48px] rounded-[12px] bg-[#FEF6D8] hover:bg-[#FDE68A]/70 text-[#8A5E00] text-[14px] font-semibold disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                @if (savingAddress()) {
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] animate-spin">sync</mat-icon>
                  <span>Saving address...</span>
                } @else {
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">add_location_alt</mat-icon>
                  <span>Confirm & save address</span>
                }
              </button>
            </form>
          }
        </section>

        <section class="space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-[15px] font-semibold text-[#111113]">Saved addresses</h3>
            @if (store.addressesStatus() === 'error') {
              <button
                type="button"
                (click)="store.refreshAddresses()"
                class="text-[12px] font-semibold text-[#8A5E00] hover:underline"
              >
                Retry
              </button>
            }
          </div>

          @if (store.addressesStatus() === 'loading' && store.addresses().length === 0) {
            <div class="space-y-2">
              <div class="h-16 rounded-[14px] bg-white border border-[#E6E6DF] animate-pulse"></div>
              <div class="h-16 rounded-[14px] bg-white border border-[#E6E6DF] animate-pulse"></div>
            </div>
          } @else if (store.addressesStatus() === 'error' && store.addresses().length === 0) {
            <div class="p-4 rounded-[14px] bg-[#FDECEC] border border-[#F5B7B7] text-[#D64545] text-[13px] flex items-center justify-between gap-2">
              <span>{{ store.addressesError() || 'Could not load saved addresses.' }}</span>
              <button
                type="button"
                (click)="store.refreshAddresses()"
                class="px-3 py-1.5 rounded-[8px] bg-white text-[#D64545] text-[12px] font-semibold shrink-0"
              >
                Retry
              </button>
            </div>
          } @else {
            <div class="space-y-2.5">
              @for (addr of filteredAddresses(); track addr.id) {
                <button
                  type="button"
                  (click)="selectSaved(addr.id)"
                  class="w-full text-left p-4 rounded-[16px] border transition-all flex items-start gap-3"
                  [class]="
                    selectedId() === addr.id
                      ? 'bg-[#FEF6D8] border-[1.5px] border-[#F5B800]'
                      : 'bg-white border-[#E6E6DF] hover:border-[#FDE68A]'
                  "
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5 text-[#8A5E00] mt-0.5">location_on</mat-icon>
                  <div class="flex-1 min-w-0">
                    <p class="text-[14px] font-semibold text-[#111113]">
                      {{ addr.label }}@if (addr.area) { · {{ addr.area }}}
                    </p>
                    <p class="text-[13px] text-[#5E5E64] mt-0.5 truncate">
                      {{ addr.formattedAddress || (addr.street + (addr.city ? ', ' + addr.city : '')) }}
                    </p>
                  </div>
                  @if (selectedId() === addr.id) {
                    <mat-icon class="!text-[20px] !w-5 !h-5 text-[#8A5E00]">check_circle</mat-icon>
                  }
                </button>
              } @empty {
                <p class="text-[13px] text-[#5E5E64] bg-white border border-[#E6E6DF] rounded-[14px] p-4">
                  No saved addresses yet. Use GPS, search above, or tap the map to add your first address.
                </p>
              }
            </div>
          }
        </section>

        <button
          type="button"
          (click)="continueHome()"
          class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold transition-colors flex items-center justify-center gap-2"
        >
          <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">check_circle</mat-icon>
          <span>Continue</span>
        </button>
      </main>
    </div>
  `,
})
export class LocationSetupPage {
  readonly store = inject(VokkoStore);
  private readonly nominatim = inject(NominatimGeocodingService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly searchControl = new FormControl('');
  readonly searchQuery = signal('');
  readonly selectedId = signal(this.store.activeAddress()?.id ?? '');
  readonly detecting = signal(false);
  readonly reverseGeocoding = signal(false);
  readonly searchingLocations = signal(false);
  readonly searchAttempted = signal(false);
  readonly searchError = signal<string | null>(null);
  readonly savingAddress = signal(false);
  readonly geoMessage = signal('');
  readonly successMessage = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly lastFailedAction = signal<'reverse' | null>(null);
  readonly showManual = signal(false);
  readonly liveLocations = signal<GeocodedLocationResult[]>([]);

  readonly pinLat = signal<number | null>(this.store.activeAddress()?.latitude ?? null);
  readonly pinLng = signal<number | null>(this.store.activeAddress()?.longitude ?? null);
  readonly formattedAddressPreview = signal<string>(
    this.store.activeAddress()?.formattedAddress ?? '',
  );

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  readonly hasExactPin = computed(() => {
    const lat = this.pinLat();
    const lng = this.pinLng();
    return (
      typeof lat === 'number' &&
      Number.isFinite(lat) &&
      typeof lng === 'number' &&
      Number.isFinite(lng)
    );
  });

  readonly mapPin = computed<MapPin>(() => {
    const active = this.store.activeAddress();
    const area = this.manualForm.controls.area.value || active?.area || '';
    const label = this.manualForm.controls.street.value
      ? this.manualForm.controls.label.value
      : active?.label || 'Service pin';
    return {
      label,
      area,
      x: 50,
      y: 50,
      latitude: this.pinLat() ?? undefined,
      longitude: this.pinLng() ?? undefined,
    };
  });

  readonly manualForm = new FormGroup({
    label: new FormControl<'Home' | 'Work' | 'Other'>('Home', {nonNullable: true}),
    recipientName: new FormControl(
      this.store.profile().fullName ||
        [this.store.profile().firstName, this.store.profile().lastName].filter(Boolean).join(' ') ||
        this.store.profile().displayName ||
        '',
    ),
    recipientPhone: new FormControl(this.store.profile().phone || ''),
    street: new FormControl('', [Validators.required]),
    area: new FormControl(''),
    city: new FormControl('Lagos'),
    state: new FormControl('Lagos State'),
    landmark: new FormControl(''),
    instructions: new FormControl(''),
  });

  readonly filteredAddresses = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    if (!q) return this.store.addresses();
    return this.store
      .addresses()
      .filter(
        (a) =>
          a.area.toLowerCase().includes(q) ||
          a.street.toLowerCase().includes(q) ||
          a.label.toLowerCase().includes(q),
      );
  });

  constructor() {
    this.searchControl.valueChanges.subscribe((v) => {
      const clean = v ?? '';
      this.searchQuery.set(clean);
      this.scheduleLiveSearch(clean);
    });
    this.destroyRef.onDestroy(() => {
      if (this.searchTimer) clearTimeout(this.searchTimer);
      this.nominatim.cancelPending();
    });
  }

  formatCoord(value: number): string {
    return value.toFixed(6);
  }

  clearSearch(): void {
    this.searchControl.setValue('');
    this.liveLocations.set([]);
    this.searchAttempted.set(false);
    this.searchError.set(null);
  }

  retrySearch(): void {
    const q = this.searchQuery().trim();
    if (q.length >= 3) {
      void this.runLiveLocationSearch(q);
    }
  }

  private scheduleLiveSearch(rawQuery: string): void {
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
      this.searchTimer = null;
    }
    const q = rawQuery.trim();
    if (q.length < 3) {
      this.liveLocations.set([]);
      this.searchAttempted.set(false);
      this.searchError.set(null);
      return;
    }
    this.searchTimer = setTimeout(() => {
      void this.runLiveLocationSearch(q);
    }, 380);
  }

  private async runLiveLocationSearch(q: string): Promise<void> {
    this.searchingLocations.set(true);
    this.searchError.set(null);
    this.searchAttempted.set(true);
    try {
      let results: GeocodedLocationResult[] = [];
      if (this.store.customerApi.hasLiveSession()) {
        try {
          results = await this.store.customerApi.searchLocations({
            q,
            limit: 6,
            countryCodes: 'ng',
          });
        } catch {
          results = await this.nominatim.search(q, {limit: 6, countryCodes: 'ng'});
        }
      } else {
        results = await this.nominatim.search(q, {limit: 6, countryCodes: 'ng'});
      }
      this.liveLocations.set(results);
    } catch (err: unknown) {
      this.liveLocations.set([]);
      this.searchError.set(
        err instanceof Error ? err.message : 'Could not search addresses right now.',
      );
    } finally {
      this.searchingLocations.set(false);
    }
  }

  previewLocationResult(loc: GeocodedLocationResult): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.lastFailedAction.set(null);
    this.pinLat.set(loc.latitude);
    this.pinLng.set(loc.longitude);
    this.formattedAddressPreview.set(loc.formattedAddress);

    const parts = loc.formattedAddress.split(',').map((s) => s.trim()).filter(Boolean);
    this.manualForm.patchValue({
      street: loc.street || parts[0] || loc.formattedAddress,
      area: parts[1] || loc.city || loc.state || '',
      city: loc.city || this.manualForm.controls.city.value || 'Lagos',
      state: loc.state || this.manualForm.controls.state.value || 'Lagos State',
    });
    this.liveLocations.set([]);
    this.searchAttempted.set(false);
    this.showManual.set(true);
    this.geoMessage.set('Pin placed from search. Drag the pin to fine-tune, then confirm and save below.');
  }

  onMapPinMoved(point: LatLngPoint): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.pinLat.set(point.latitude);
    this.pinLng.set(point.longitude);
    this.showManual.set(true);
    void this.reverseGeocodeExactPin(point.latitude, point.longitude);
  }

  selectSaved(id: string): void {
    this.selectedId.set(id);
    this.store.setActiveAddress(id);
    const addr = this.store.addresses().find((a) => a.id === id);
    if (addr && Number.isFinite(addr.latitude) && Number.isFinite(addr.longitude)) {
      this.pinLat.set(addr.latitude ?? null);
      this.pinLng.set(addr.longitude ?? null);
    }
  }

  detectLocation(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.geoMessage.set(
        'Location detection is unavailable in this browser. Search above or tap the map pin.',
      );
      this.showManual.set(true);
      return;
    }
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.detecting.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        this.pinLat.set(lat);
        this.pinLng.set(lng);
        this.showManual.set(true);
        this.detecting.set(false);
        void this.reverseGeocodeExactPin(lat, lng);
      },
      () => {
        this.detecting.set(false);
        this.geoMessage.set(
          'Location permission was declined. Search for your street above or tap the map to place your pin manually.',
        );
        this.showManual.set(true);
      },
      {enableHighAccuracy: true, timeout: 20000, maximumAge: 0},
    );
  }

  async reverseGeocodeExactPin(lat: number, lon: number): Promise<void> {
    this.reverseGeocoding.set(true);
    this.lastFailedAction.set(null);
    try {
      let rev: GeocodedLocationResult | null = null;
      if (this.store.customerApi.hasLiveSession()) {
        try {
          rev = await this.store.customerApi.reverseGeocode(lat, lon);
        } catch {
          rev = await this.nominatim.reverseGeocode(lat, lon);
        }
      } else {
        rev = await this.nominatim.reverseGeocode(lat, lon);
      }
      if (rev) {
        this.formattedAddressPreview.set(rev.formattedAddress);
        const parts = rev.formattedAddress.split(',').map((s) => s.trim()).filter(Boolean);
        this.manualForm.patchValue({
          street: rev.street || parts[0] || this.manualForm.controls.street.value || '',
          area: parts[1] || rev.city || rev.state || this.manualForm.controls.area.value || '',
          city: rev.city || this.manualForm.controls.city.value || 'Lagos',
          state: rev.state || this.manualForm.controls.state.value || 'Lagos State',
        });
        this.geoMessage.set(
          `Resolved address for your exact pin: ${rev.formattedAddress}. Review and confirm below.`,
        );
      }
    } catch (err: unknown) {
      this.lastFailedAction.set('reverse');
      this.errorMessage.set(
        err instanceof Error
          ? err.message
          : 'Could not look up street name right now. Your exact coordinates are preserved.',
      );
    } finally {
      this.reverseGeocoding.set(false);
    }
  }

  async saveManual(): Promise<void> {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    if (this.manualForm.invalid) {
      this.manualForm.markAllAsTouched();
      return;
    }
    const v = this.manualForm.getRawValue();
    this.savingAddress.set(true);
    try {
      const exactLat = this.pinLat();
      const exactLng = this.pinLng();
      const addressLine =
        this.formattedAddressPreview().trim() ||
        [v.street, v.area, v.city].filter(Boolean).join(', ');
      const res = await this.store.addAddressWithCustomerApi({
        label: v.label,
        recipientName: (v.recipientName ?? '').trim() || undefined,
        recipientPhone: (v.recipientPhone ?? '').trim() || undefined,
        street: (v.street ?? '').trim(),
        area: (v.area ?? '').trim(),
        city: (v.city ?? '').trim(),
        state: (v.state ?? '').trim() || undefined,
        country: 'Nigeria',
        landmark: (v.landmark ?? '').trim() || undefined,
        instructions: (v.landmark ?? v.instructions ?? '').trim(),
        isDefault: this.store.addresses().length === 0,
        latitude: exactLat !== null && Number.isFinite(exactLat) ? exactLat : undefined,
        longitude: exactLng !== null && Number.isFinite(exactLng) ? exactLng : undefined,
        formattedAddress: addressLine,
      });
      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'Could not save this address. Please try again.');
        return;
      }
      this.selectedId.set(res.address.id);
      this.store.setActiveAddress(res.address.id);
      this.showManual.set(false);
      this.successMessage.set('Address saved.');
    } finally {
      this.savingAddress.set(false);
    }
  }

  continueHome(): void {
    const id = this.selectedId();
    if (id) {
      this.store.setActiveAddress(id);
    }
    this.router.navigateByUrl('/');
  }
}
