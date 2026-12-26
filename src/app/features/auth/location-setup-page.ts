import {ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {GeocodedLocationResult} from '../../core/customer-api.models';
import {formatApiErrorMessage} from '../../core/customer-api.service';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';
import {LeafletLocationMap, SelectedMapPoint} from '../../shared/leaflet-location-map';

@Component({
  selector: 'app-location-setup-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, VokkoHeader, LeafletLocationMap],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] flex flex-col">
      <app-vokko-header title="Service location" [showBack]="true" backRoute="/" />

      <main class="flex-1 max-w-xl w-full mx-auto px-5 py-6 space-y-6">
        <div>
          <h2 class="text-[26px] font-bold text-[#111113] leading-tight">
            Where do you need a service?
          </h2>
          <p class="text-[14px] text-[#5E5E64] mt-1.5">
            Choose a saved address, detect your neighborhood, or enter details manually.
          </p>
        </div>

        <div class="relative">
          <mat-icon class="!text-[20px] !w-5 !h-5 text-[#5E5E64] absolute left-3.5 top-4">
            search
          </mat-icon>
          <input
            type="text"
            [formControl]="searchControl"
            placeholder="Search area or street (e.g. Victoria Island, Ikoyi)"
            class="w-full h-[52px] pl-11 pr-4 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
          />
        </div>

        @if (searchingLocations()) {
          <p class="text-[12px] text-[#5E5E64]">Searching locations...</p>
        }

        @if (liveLocations().length > 0) {
          <section class="space-y-2">
            <h3 class="text-[13px] font-semibold text-[#5E5E64]">Suggested locations</h3>
            <div class="space-y-2">
              @for (loc of liveLocations(); track loc.placeId) {
                <button
                  type="button"
                  [disabled]="savingAddress()"
                  (click)="selectLiveLocation(loc)"
                  class="w-full text-left p-3.5 rounded-[14px] bg-white border border-[#E6E6DF] hover:border-[#F5B800] flex items-start gap-3 transition-colors"
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5 text-[#8A5E00] mt-0.5 shrink-0">place</mat-icon>
                  <div class="min-w-0 flex-1">
                    <p class="text-[14px] font-semibold text-[#111113] truncate">
                      {{ loc.street || loc.city || loc.formattedAddress }}
                    </p>
                    <p class="text-[12px] text-[#5E5E64] truncate">{{ loc.formattedAddress }}</p>
                  </div>
                </button>
              }
            </div>
          </section>
        }

        <button
          type="button"
          [disabled]="detecting()"
          (click)="detectLocation()"
          class="w-full min-h-[52px] px-4 rounded-[14px] bg-[#FEF6D8] hover:bg-[#FDE68A]/50 text-[#8A5E00] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
        >
          <mat-icon class="!text-[20px] !w-5 !h-5">my_location</mat-icon>
          <span>{{ detecting() ? 'Checking location...' : 'Use current location' }}</span>
        </button>

        @if (geoMessage()) {
          <p class="text-[13px] text-[#5E5E64] bg-white border border-[#E6E6DF] rounded-[12px] p-3">
            {{ geoMessage() }}
          </p>
        }

        <section class="space-y-2">
          <h3 class="text-[14px] font-semibold text-[#111113]">Pin your exact location</h3>
          <app-leaflet-location-map
            [latitude]="mapLatitude()"
            [longitude]="mapLongitude()"
            (locationSelected)="selectMapLocation($event)"
          />
        </section>

        @if (errorMessage()) {
          <div class="p-3 rounded-[12px] bg-[#FDECEC] text-[#D64545] text-[13px]">
            {{ errorMessage() }}
          </div>
        }

        <section class="space-y-3">
          <h3 class="text-[15px] font-semibold text-[#111113]">Saved addresses</h3>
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
                    {{ addr.label }} · {{ addr.area }}
                  </p>
                  <p class="text-[13px] text-[#5E5E64] mt-0.5">{{ addr.street }}, {{ addr.city }}</p>
                </div>
                @if (selectedId() === addr.id) {
                  <mat-icon class="!text-[20px] !w-5 !h-5 text-[#8A5E00]">check_circle</mat-icon>
                }
              </button>
            } @empty {
              <p class="text-[13px] text-[#5E5E64] bg-white border border-[#E6E6DF] rounded-[14px] p-4">
                No saved addresses yet. Search above, detect your location, or enter one manually.
              </p>
            }
          </div>
        </section>

        <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 space-y-4">
          <button
            type="button"
            (click)="showManual.set(!showManual())"
            class="w-full min-h-[44px] flex items-center justify-between text-[15px] font-semibold text-[#111113]"
          >
            <span>Enter address manually</span>
            <mat-icon>{{ showManual() ? 'expand_less' : 'expand_more' }}</mat-icon>
          </button>

          @if (showManual()) {
            <form [formGroup]="manualForm" (ngSubmit)="saveManual()" class="space-y-3 pt-2 border-t border-[#E6E6DF]">
              <div>
                <label for="loc-label" class="block text-[12px] font-semibold text-[#111113] mb-1">Label</label>
                <select
                  id="loc-label"
                  formControlName="label"
                  class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] text-[14px]"
                >
                  <option value="Home">Home</option>
                  <option value="Work">Work</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label for="loc-street" class="block text-[12px] font-semibold text-[#111113] mb-1">Street address</label>
                <input
                  id="loc-street"
                  type="text"
                  formControlName="street"
                  placeholder="House / flat number and street"
                  class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] text-[14px]"
                />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="loc-area" class="block text-[12px] font-semibold text-[#111113] mb-1">Area</label>
                  <input
                    id="loc-area"
                    type="text"
                    formControlName="area"
                    placeholder="e.g. Victoria Island"
                    class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] text-[14px]"
                  />
                </div>
                <div>
                  <label for="loc-city" class="block text-[12px] font-semibold text-[#111113] mb-1">City</label>
                  <input
                    id="loc-city"
                    type="text"
                    formControlName="city"
                    placeholder="Lagos"
                    class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] text-[14px]"
                  />
                </div>
              </div>
              <div>
                <label for="loc-notes" class="block text-[12px] font-semibold text-[#111113] mb-1">Access notes (optional)</label>
                <input
                  id="loc-notes"
                  type="text"
                  formControlName="instructions"
                  placeholder="Gate code or landmarks"
                  class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] text-[14px]"
                />
              </div>
              <button
                type="submit"
                [disabled]="savingAddress()"
                class="w-full h-[48px] rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] text-[14px] font-semibold disabled:opacity-60"
              >
                {{ savingAddress() ? 'Saving...' : 'Save & select this address' }}
              </button>
            </form>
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
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly searchControl = new FormControl('');
  readonly searchQuery = signal('');
  readonly selectedId = signal(this.store.activeAddress()?.id ?? '');
  readonly detecting = signal(false);
  readonly searchingLocations = signal(false);
  readonly savingAddress = signal(false);
  readonly geoMessage = signal('');
  readonly errorMessage = signal<string | null>(null);
  readonly showManual = signal(false);
  readonly liveLocations = signal<GeocodedLocationResult[]>([]);
  readonly mapLatitude = signal<number | null>(null);
  readonly mapLongitude = signal<number | null>(null);

  private detectedCoords: {latitude: number; longitude: number; formattedAddress?: string; state?: string | null; country?: string} | null = null;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  readonly manualForm = new FormGroup({
    label: new FormControl<'Home' | 'Work' | 'Other'>('Home', {nonNullable: true}),
    street: new FormControl('', [Validators.required]),
    area: new FormControl('', [Validators.required]),
    city: new FormControl('Lagos', [Validators.required]),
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
    });
  }

  private scheduleLiveSearch(rawQuery: string): void {
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
      this.searchTimer = null;
    }
    const q = rawQuery.trim();
    if (!this.store.customerApi.hasLiveSession() || q.length < 2) {
      this.liveLocations.set([]);
      return;
    }
    this.searchTimer = setTimeout(() => {
      void this.runLiveLocationSearch(q);
    }, 350);
  }

  private async runLiveLocationSearch(q: string): Promise<void> {
    this.searchingLocations.set(true);
    try {
      const results = await this.store.customerApi.searchLocations({
        q,
        limit: 6,
        countryCodes: 'ng',
      });
      this.liveLocations.set(results);
    } catch {
      this.liveLocations.set([]);
    } finally {
      this.searchingLocations.set(false);
    }
  }

  async selectLiveLocation(loc: GeocodedLocationResult): Promise<void> {
    this.errorMessage.set(null);
    this.savingAddress.set(true);
    try {
      const parts = loc.formattedAddress.split(',').map((s) => s.trim()).filter(Boolean);
      const street = loc.street || parts[0] || loc.formattedAddress;
      const area = parts[1] || loc.city || loc.state || 'Lagos';
      this.mapLatitude.set(loc.latitude);
      this.mapLongitude.set(loc.longitude);
      const city = loc.city || loc.state || 'Lagos';
      const res = await this.store.addAddressWithCustomerApi({
        label: 'Home',
        street,
        area,
        city,
        instructions: '',
        isDefault: true,
        formattedAddress: loc.formattedAddress,
        latitude: loc.latitude,
        longitude: loc.longitude,
        state: loc.state ?? undefined,
        country: loc.country,
      });
      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'Unable to save this location.');
        return;
      }
      this.selectedId.set(res.address.id);
      this.liveLocations.set([]);
      this.searchControl.setValue('', {emitEvent: false});
      this.searchQuery.set('');
      this.geoMessage.set(`Selected ${loc.formattedAddress}`);
    } finally {
      this.savingAddress.set(false);
    }
  }

  async selectMapLocation(point: SelectedMapPoint): Promise<void> {
    this.errorMessage.set(null);
    this.mapLatitude.set(point.latitude);
    this.mapLongitude.set(point.longitude);
    this.detectedCoords = {latitude: point.latitude, longitude: point.longitude};
    this.detecting.set(true);
    try {
      await this.store.customerApi.saveCurrentLocation({
        latitude: point.latitude,
        longitude: point.longitude,
        source: 'manual_pin',
      });
      const address = await this.store.customerApi.reverseGeocode(point.latitude, point.longitude);
      this.detectedCoords = {latitude: point.latitude, longitude: point.longitude, formattedAddress: address.formattedAddress, state: address.state, country: address.country};
      const parts = address.formattedAddress.split(',').map((part) => part.trim()).filter(Boolean);
      this.manualForm.patchValue({
        street: address.street || parts[0] || '',
        area: parts[1] || address.city || 'Lagos',
        city: address.city || address.state || 'Lagos',
      });
      this.geoMessage.set(`Selected ${address.formattedAddress}. Review and save below.`);
      this.showManual.set(true);
    } catch (err: unknown) {
      this.errorMessage.set(formatApiErrorMessage(err, 'Unable to resolve this map point. Try again or enter the address manually.'));
      this.showManual.set(true);
    } finally {
      this.detecting.set(false);
    }
  }

  selectSaved(id: string): void {
    this.selectedId.set(id);
    this.store.setActiveAddress(id);
  }

  detectLocation(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.geoMessage.set('Location detection is unavailable in this browser. Select or enter your address below.');
      this.showManual.set(true);
      return;
    }
    this.errorMessage.set(null);
    this.detecting.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void this.handleDetectedCoords(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, pos.timestamp);
      },
      () => {
        this.detecting.set(false);
        this.geoMessage.set('Location permission was declined. You can select a saved address or enter one manually.');
        this.showManual.set(true);
      },
      {enableHighAccuracy: true, timeout: 15000, maximumAge: 0},
    );
  }

  private async handleDetectedCoords(lat: number, lon: number, accuracy?: number, capturedAt?: number): Promise<void> {
    // Keep the device coordinates as the source of truth; reverse geocoding only supplies address text.
    this.detectedCoords = {latitude: lat, longitude: lon};
    this.mapLatitude.set(lat);
    this.mapLongitude.set(lon);
    if (this.store.customerApi.hasLiveSession()) {
      try {
        await this.store.customerApi.saveCurrentLocation({
          latitude: lat,
          longitude: lon,
          accuracyM: Number.isFinite(accuracy) ? accuracy : undefined,
          capturedAt: Number.isFinite(capturedAt) ? new Date(capturedAt as number).toISOString() : undefined,
          source: 'device_gps',
        });
      } catch (err: unknown) {
        this.errorMessage.set(formatApiErrorMessage(err, 'Your GPS point was detected but could not be synced yet.'));
      }
      try {
        const rev = await this.store.customerApi.reverseGeocode(lat, lon);
        this.detectedCoords = {
          latitude: lat,
          longitude: lon,
          formattedAddress: rev.formattedAddress,
          state: rev.state,
          country: rev.country,
        };
        const parts = rev.formattedAddress.split(',').map((s) => s.trim()).filter(Boolean);
        this.manualForm.patchValue({
          street: rev.street || parts[0] || '',
          area: parts[1] || rev.city || 'Lagos',
          city: rev.city || rev.state || 'Lagos',
        });
        this.geoMessage.set(`Detected: ${rev.formattedAddress}. Review and save below.`);
        this.showManual.set(true);
      } catch (err: unknown) {
        this.errorMessage.set(formatApiErrorMessage(err, 'Could not resolve street name for your coordinates.'));
        this.showManual.set(true);
      } finally {
        this.detecting.set(false);
      }
      return;
    }
    this.detecting.set(false);
    this.geoMessage.set('Location detected. Confirm your street address below.');
    this.showManual.set(true);
  }

  async saveManual(): Promise<void> {
    this.errorMessage.set(null);
    if (this.manualForm.invalid) {
      this.manualForm.markAllAsTouched();
      return;
    }
    const v = this.manualForm.getRawValue();
    this.savingAddress.set(true);
    try {
      const res = await this.store.addAddressWithCustomerApi({
        label: v.label,
        street: v.street ?? '',
        area: v.area ?? '',
        city: v.city ?? 'Lagos',
        instructions: v.instructions ?? '',
        isDefault: true,
        latitude: this.detectedCoords?.latitude,
        longitude: this.detectedCoords?.longitude,
        formattedAddress: this.detectedCoords?.formattedAddress,
        state: this.detectedCoords?.state ?? undefined,
        country: this.detectedCoords?.country,
      });
      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'Unable to save this address.');
        return;
      }
      this.selectedId.set(res.address.id);
      this.showManual.set(false);
      this.detectedCoords = null;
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
