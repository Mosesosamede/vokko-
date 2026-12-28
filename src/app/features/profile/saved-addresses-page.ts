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
import {GeocodedLocationResult} from '../../core/customer-api.models';
import {SavedAddress} from '../../core/models';
import {NominatimGeocodingService} from '../../core/nominatim-geocoding.service';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';
import {LatLngPoint, MapPin, VokkoMap} from '../../shared/vokko-map';

@Component({
  selector: 'app-saved-addresses-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, VokkoHeader, VokkoMap],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-14">
      <app-vokko-header title="Saved addresses" backRoute="/profile" />

      <main class="max-w-xl mx-auto px-5 py-6 space-y-5">
        @if (store.isOffline()) {
          <div class="p-3 rounded-[12px] bg-[#FFF5DF] border border-[#EED9A5] text-[#8A5E00] text-[13px] flex items-center gap-2">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">wifi_off</mat-icon>
            <span>You are offline. Reconnect to add, edit, or delete saved addresses.</span>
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

        @if (errorMessage() && !showForm()) {
          <div
            role="alert"
            class="p-3 rounded-[12px] bg-[#FDECEC] border border-[#F5B7B7] text-[#D64545] text-[13px] flex items-center justify-between gap-2"
          >
            <span>{{ errorMessage() }}</span>
            <button
              type="button"
              (click)="store.refreshAddresses()"
              class="px-2.5 py-1 rounded-[8px] bg-white text-[#D64545] text-[12px] font-semibold shrink-0"
            >
              Retry
            </button>
          </div>
        }

        <div class="space-y-3">
          @if (store.addressesStatus() === 'loading' && store.addresses().length === 0) {
            <div class="h-24 rounded-[16px] bg-white border border-[#E6E6DF] animate-pulse"></div>
            <div class="h-24 rounded-[16px] bg-white border border-[#E6E6DF] animate-pulse"></div>
          } @else if (store.addressesStatus() === 'error' && store.addresses().length === 0) {
            <div class="bg-white border border-[#F5B7B7] rounded-[16px] p-6 text-center space-y-3">
              <mat-icon class="!text-[36px] !w-9 !h-9 text-[#D64545]">cloud_off</mat-icon>
              <p class="text-[14px] text-[#5E5E64]">
                {{ store.addressesError() || 'We could not load your saved addresses.' }}
              </p>
              <button
                type="button"
                (click)="store.refreshAddresses()"
                class="min-h-[42px] px-4 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] text-[13px] font-semibold"
              >
                Retry
              </button>
            </div>
          } @else {
            @for (addr of store.addresses(); track addr.id) {
              <article class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 space-y-3">
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-start gap-3 min-w-0">
                    <mat-icon class="text-[#8A5E00] mt-0.5">location_on</mat-icon>
                    <div class="min-w-0">
                      <p class="text-[15px] font-semibold text-[#111113]">
                        {{ addr.label }}@if (addr.area) { · {{ addr.area }}}
                        @if (addr.isDefault) {
                          <span class="text-[#8A5E00] text-[12px] font-semibold ml-1">Default</span>
                        }
                      </p>
                      <p class="text-[13px] text-[#5E5E64] mt-0.5">
                        {{ addr.formattedAddress || (addr.street + (addr.city ? ', ' + addr.city : '')) }}
                      </p>
                      @if (addr.instructions) {
                        <p class="text-[12px] text-[#5E5E64] mt-1">{{ addr.instructions }}</p>
                      }
                      @if (addr.latitude !== undefined && addr.longitude !== undefined) {
                        <p class="text-[11px] text-[#919198] tabular-nums mt-1">
                          Pin: {{ formatCoord(addr.latitude) }}, {{ formatCoord(addr.longitude) }}
                        </p>
                      }
                    </div>
                  </div>
                </div>

                <div class="pt-2 border-t border-[#E6E6DF] flex items-center justify-end gap-2">
                  @if (!addr.isDefault) {
                    <button
                      type="button"
                      [disabled]="busyId() === addr.id"
                      (click)="makeDefaultAddress(addr.id)"
                      class="min-h-[40px] px-3 text-[12px] font-semibold text-[#8A5E00] hover:bg-[#FEF6D8] rounded-lg disabled:opacity-50"
                    >
                      Set default
                    </button>
                  }
                  <button
                    type="button"
                    (click)="startEdit(addr)"
                    class="min-h-[40px] px-3 text-[12px] font-semibold text-[#111113] hover:bg-[#FAFAF7] rounded-lg"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    [disabled]="busyId() === addr.id"
                    (click)="confirmDeleteId.set(addr.id)"
                    class="min-h-[40px] px-3 text-[12px] font-semibold text-[#D64545] hover:bg-[#FDECEC] rounded-lg disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              </article>
            } @empty {
              <div class="bg-white border border-[#E6E6DF] rounded-[16px] p-8 text-center space-y-2.5">
                <mat-icon class="!text-[40px] !w-10 !h-10 text-[#919198]">add_location_alt</mat-icon>
                <h2 class="text-[16px] font-semibold text-[#111113]">No saved addresses yet</h2>
                <p class="text-[13px] text-[#5E5E64]">
                  Add a home or work address with an exact map pin for faster pickup and service booking.
                </p>
              </div>
            }
          }
        </div>

        <section class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 space-y-4">
          <button
            type="button"
            (click)="toggleForm()"
            class="w-full min-h-[44px] flex items-center justify-between text-[15px] font-semibold text-[#8A5E00]"
          >
            <span class="inline-flex items-center gap-2">
              <mat-icon>{{ editingId() ? 'edit' : 'add' }}</mat-icon>
              <span>{{ editingId() ? 'Edit address' : 'Add new address' }}</span>
            </span>
            <mat-icon>{{ showForm() ? 'expand_less' : 'expand_more' }}</mat-icon>
          </button>

          @if (showForm()) {
            <form [formGroup]="form" (ngSubmit)="saveAddress()" class="space-y-3.5 pt-2 border-t border-[#E6E6DF]">
              <div class="space-y-2">
                <label for="addr-search" class="block text-[12px] font-semibold text-[#111113]">
                  Search address (OpenStreetMap)
                </label>
                <div class="flex gap-2">
                  <input
                    id="addr-search"
                    type="text"
                    [formControl]="locationSearchControl"
                    placeholder="Type street or estate to search"
                    class="flex-1 h-[46px] px-3.5 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[13px]"
                  />
                  <button
                    type="button"
                    [disabled]="detectingGps()"
                    (click)="detectGps()"
                    aria-label="Use current GPS location"
                    class="h-[46px] px-3.5 rounded-[12px] bg-[#FEF6D8] hover:bg-[#FDE68A]/70 text-[#8A5E00] text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]" [class.animate-spin]="detectingGps()">
                      {{ detectingGps() ? 'sync' : 'my_location' }}
                    </mat-icon>
                    <span>GPS</span>
                  </button>
                </div>

                @if (searchingLocations()) {
                  <p class="text-[12px] text-[#5E5E64] inline-flex items-center gap-1.5">
                    <mat-icon class="!text-[15px] !w-[15px] !h-[15px] animate-spin text-[#8A5E00]">sync</mat-icon>
                    <span>Searching addresses...</span>
                  </p>
                } @else if (searchError()) {
                  <div class="text-[12px] text-[#D64545] flex items-center justify-between gap-2">
                    <span>{{ searchError() }}</span>
                    <button type="button" (click)="retrySearch()" class="font-semibold underline shrink-0">Retry</button>
                  </div>
                }

                @if (locationSuggestions().length > 0) {
                  <div class="border border-[#E6E6DF] rounded-[12px] divide-y divide-[#E6E6DF] max-h-44 overflow-y-auto">
                    @for (loc of locationSuggestions(); track loc.placeId) {
                      <button
                        type="button"
                        (click)="applySuggestion(loc)"
                        class="w-full text-left px-3 py-2.5 text-[12px] hover:bg-[#FEF6D8]/50 transition-colors"
                      >
                        <p class="font-semibold text-[#111113] truncate">{{ loc.street || loc.formattedAddress }}</p>
                        <p class="text-[#5E5E64] truncate">{{ loc.formattedAddress }}</p>
                      </button>
                    }
                  </div>
                }
              </div>

              <div class="space-y-1.5">
                <app-vokko-map
                  mode="pickup"
                  [pickupPin]="mapPin()"
                  [latitude]="pinLat()"
                  [longitude]="pinLng()"
                  [zoom]="hasExactPin() ? 17 : 12"
                  [draggable]="true"
                  (pinMoved)="onMapPinMoved($event)"
                  containerClass="h-[220px] rounded-[16px]"
                />
                <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5E5E64]">
                  @if (hasExactPin()) {
                    <span class="tabular-nums font-medium text-[#111113]">
                      Exact pin: {{ formatCoord(pinLat()!) }}, {{ formatCoord(pinLng()!) }}
                    </span>
                  } @else {
                    <span>Tap map, drag pin, or use GPS to set exact coordinates.</span>
                  }
                  @if (reverseGeocoding()) {
                    <span class="text-[#8A5E00] font-semibold">Resolving street...</span>
                  }
                </div>
              </div>

              <div>
                <label for="addr-label" class="block text-[12px] font-semibold text-[#111113] mb-1">Label</label>
                <select
                  id="addr-label"
                  formControlName="label"
                  class="w-full h-[48px] px-3 rounded-[12px] border border-[#DDDCD4] bg-white text-[14px]"
                >
                  <option value="Home">Home</option>
                  <option value="Work">Work</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="addr-recipient-name" class="block text-[12px] font-semibold text-[#111113] mb-1">Recipient name</label>
                  <input
                    id="addr-recipient-name"
                    type="text"
                    formControlName="recipientName"
                    placeholder="Full name"
                    class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#DDDCD4] text-[14px]"
                  />
                </div>
                <div>
                  <label for="addr-recipient-phone" class="block text-[12px] font-semibold text-[#111113] mb-1">Recipient phone</label>
                  <input
                    id="addr-recipient-phone"
                    type="tel"
                    formControlName="recipientPhone"
                    placeholder="+234 800 000 0000"
                    class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#DDDCD4] text-[14px]"
                  />
                </div>
              </div>
              <div>
                <label for="addr-street" class="block text-[12px] font-semibold text-[#111113] mb-1">Address line</label>
                <input
                  id="addr-street"
                  type="text"
                  formControlName="street"
                  placeholder="House & street name"
                  class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#DDDCD4] text-[14px]"
                />
                @if (form.controls.street.touched && form.controls.street.invalid) {
                  <p class="text-[12px] text-[#D64545] mt-1">Address line is required.</p>
                }
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="addr-city" class="block text-[12px] font-semibold text-[#111113] mb-1">City</label>
                  <input
                    id="addr-city"
                    type="text"
                    formControlName="city"
                    placeholder="Lagos"
                    class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#DDDCD4] text-[14px]"
                  />
                </div>
                <div>
                  <label for="addr-state" class="block text-[12px] font-semibold text-[#111113] mb-1">State</label>
                  <input
                    id="addr-state"
                    type="text"
                    formControlName="state"
                    placeholder="Lagos State"
                    class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#DDDCD4] text-[14px]"
                  />
                </div>
              </div>
              <div>
                <label for="addr-landmark" class="block text-[12px] font-semibold text-[#111113] mb-1">Landmark (optional)</label>
                <input
                  id="addr-landmark"
                  type="text"
                  formControlName="landmark"
                  placeholder="Nearest bustop, gate, or building"
                  class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#DDDCD4] text-[14px]"
                />
              </div>

              @if (geoNotice()) {
                <p class="text-[12px] text-[#5E5E64] bg-[#FAFAF7] border border-[#E6E6DF] rounded-[10px] p-2.5">
                  {{ geoNotice() }}
                </p>
              }

              @if (errorMessage()) {
                <p role="alert" class="text-[12px] text-[#D64545] bg-[#FDECEC] rounded-[10px] p-3">
                  {{ errorMessage() }}
                </p>
              }

              <button
                type="submit"
                [disabled]="saving()"
                class="w-full h-[48px] rounded-[12px] bg-[#F5B800] text-black text-[14px] font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">save</mat-icon>
                <span>{{ saving() ? 'Saving...' : editingId() ? 'Update address' : 'Confirm & save address' }}</span>
              </button>
            </form>
          }
        </section>
      </main>

      @if (confirmDeleteId(); as delId) {
        <div class="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-5">
          <div class="w-full max-w-sm bg-white rounded-[24px] p-5 space-y-4">
            <h3 class="text-[18px] font-bold text-[#111113]">Delete this address?</h3>
            <p class="text-[14px] text-[#5E5E64]">
              You can always add it back later with a map pin or GPS.
            </p>
            <div class="flex gap-2.5">
              <button
                type="button"
                (click)="confirmDeleteId.set(null)"
                class="flex-1 h-12 rounded-[12px] border border-[#E6E6DF] text-[14px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                (click)="confirmDelete(delId)"
                class="flex-1 h-12 rounded-[12px] bg-[#D64545] text-white text-[14px] font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class SavedAddressesPage {
  readonly store = inject(VokkoStore);
  private readonly nominatim = inject(NominatimGeocodingService);
  private readonly destroyRef = inject(DestroyRef);

  readonly showForm = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly busyId = signal<string | null>(null);
  readonly confirmDeleteId = signal<string | null>(null);
  readonly detectingGps = signal(false);
  readonly reverseGeocoding = signal(false);
  readonly searchingLocations = signal(false);
  readonly searchError = signal<string | null>(null);
  readonly geoNotice = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly locationSearchControl = new FormControl('');
  readonly locationSuggestions = signal<GeocodedLocationResult[]>([]);

  readonly pinLat = signal<number | null>(null);
  readonly pinLng = signal<number | null>(null);
  private formattedAddressValue = '';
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

  readonly mapPin = computed<MapPin>(() => ({
    label: this.form.controls.label.value || 'Address pin',
    area: this.form.controls.area.value || '',
    x: 50,
    y: 50,
    latitude: this.pinLat() ?? undefined,
    longitude: this.pinLng() ?? undefined,
  }));

  readonly form = new FormGroup({
    label: new FormControl<'Home' | 'Work' | 'Other'>('Home', {nonNullable: true}),
    recipientName: new FormControl(this.defaultRecipientName()),
    recipientPhone: new FormControl(this.store.profile().phone || ''),
    street: new FormControl('', [Validators.required]),
    area: new FormControl(''),
    city: new FormControl('Lagos'),
    state: new FormControl('Lagos State'),
    landmark: new FormControl(''),
    instructions: new FormControl(''),
  });

  private defaultRecipientName(): string {
    const prof = this.store.profile();
    return (
      prof.fullName ||
      [prof.firstName, prof.lastName].filter(Boolean).join(' ') ||
      prof.displayName ||
      ''
    );
  }

  constructor() {
    this.locationSearchControl.valueChanges.subscribe((val) => {
      if (this.searchTimer) {
        clearTimeout(this.searchTimer);
        this.searchTimer = null;
      }
      const q = (val ?? '').trim();
      if (q.length < 3) {
        this.locationSuggestions.set([]);
        this.searchError.set(null);
        return;
      }
      this.searchTimer = setTimeout(() => {
        void this.runSearch(q);
      }, 380);
    });
    this.destroyRef.onDestroy(() => {
      if (this.searchTimer) clearTimeout(this.searchTimer);
      this.nominatim.cancelPending();
    });
  }

  formatCoord(value: number): string {
    return value.toFixed(6);
  }

  retrySearch(): void {
    const q = (this.locationSearchControl.value ?? '').trim();
    if (q.length >= 3) {
      void this.runSearch(q);
    }
  }

  private async runSearch(q: string): Promise<void> {
    this.searchingLocations.set(true);
    this.searchError.set(null);
    try {
      let list: GeocodedLocationResult[] = [];
      if (this.store.customerApi.hasLiveSession()) {
        try {
          list = await this.store.customerApi.searchLocations({q, limit: 5, countryCodes: 'ng'});
        } catch {
          list = await this.nominatim.search(q, {limit: 5, countryCodes: 'ng'});
        }
      } else {
        list = await this.nominatim.search(q, {limit: 5, countryCodes: 'ng'});
      }
      this.locationSuggestions.set(list);
      if (list.length === 0) {
        this.geoNotice.set('No matching results found. Try a broader query or move the map pin.');
      }
    } catch (err: unknown) {
      this.locationSuggestions.set([]);
      this.searchError.set(err instanceof Error ? err.message : 'Address search failed.');
    } finally {
      this.searchingLocations.set(false);
    }
  }

  detectGps(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.geoNotice.set('GPS is unavailable in this browser. Search or tap the map pin instead.');
      return;
    }
    this.errorMessage.set(null);
    this.detectingGps.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        this.pinLat.set(lat);
        this.pinLng.set(lng);
        this.detectingGps.set(false);
        void this.reverseGeocodePin(lat, lng);
      },
      () => {
        this.detectingGps.set(false);
        this.geoNotice.set('Location permission denied. Search or tap the map to pick your location.');
      },
      {enableHighAccuracy: true, timeout: 20000, maximumAge: 0},
    );
  }

  onMapPinMoved(point: LatLngPoint): void {
    this.pinLat.set(point.latitude);
    this.pinLng.set(point.longitude);
    void this.reverseGeocodePin(point.latitude, point.longitude);
  }

  private async reverseGeocodePin(lat: number, lng: number): Promise<void> {
    this.reverseGeocoding.set(true);
    try {
      let rev: GeocodedLocationResult | null = null;
      if (this.store.customerApi.hasLiveSession()) {
        try {
          rev = await this.store.customerApi.reverseGeocode(lat, lng);
        } catch {
          rev = await this.nominatim.reverseGeocode(lat, lng);
        }
      } else {
        rev = await this.nominatim.reverseGeocode(lat, lng);
      }
      if (rev) {
        this.formattedAddressValue = rev.formattedAddress;
        const parts = rev.formattedAddress.split(',').map((s) => s.trim()).filter(Boolean);
        this.form.patchValue({
          street: rev.street || parts[0] || this.form.controls.street.value || '',
          area: parts[1] || rev.city || rev.state || this.form.controls.area.value || '',
          city: rev.city || this.form.controls.city.value || 'Lagos',
          state: rev.state || this.form.controls.state.value || 'Lagos State',
        });
        this.geoNotice.set(`Pin resolved: ${rev.formattedAddress}`);
      }
    } catch {
      this.geoNotice.set('Could not resolve street name. Your exact pin coordinates are preserved.');
    } finally {
      this.reverseGeocoding.set(false);
    }
  }

  async makeDefaultAddress(addressId: string): Promise<void> {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.busyId.set(addressId);
    try {
      const result = await this.store.setDefaultAddress(addressId);
      if (!result.ok) {
        this.errorMessage.set(result.error ?? 'Could not update the default address.');
        return;
      }
      this.successMessage.set('Default address updated.');
    } finally {
      this.busyId.set(null);
    }
  }

  async confirmDelete(addressId: string): Promise<void> {
    this.confirmDeleteId.set(null);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.busyId.set(addressId);
    try {
      const result = await this.store.deleteAddress(addressId);
      if (!result.ok) {
        this.errorMessage.set(result.error ?? 'Could not delete this address.');
        return;
      }
      this.successMessage.set('Address removed.');
    } finally {
      this.busyId.set(null);
    }
  }

  applySuggestion(loc: GeocodedLocationResult): void {
    const parts = loc.formattedAddress.split(',').map((s) => s.trim()).filter(Boolean);
    this.form.patchValue({
      street: loc.street || parts[0] || '',
      area: parts[1] || loc.city || '',
      city: loc.city || this.form.controls.city.value || 'Lagos',
      state: loc.state || this.form.controls.state.value || 'Lagos State',
    });
    this.pinLat.set(loc.latitude);
    this.pinLng.set(loc.longitude);
    this.formattedAddressValue = loc.formattedAddress;
    this.locationSuggestions.set([]);
    this.locationSearchControl.setValue('', {emitEvent: false});
    this.geoNotice.set('Pin placed from search. Drag it to fine-tune before saving.');
  }

  toggleForm(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.geoNotice.set(null);
    if (this.showForm()) {
      this.editingId.set(null);
      this.pinLat.set(null);
      this.pinLng.set(null);
      this.formattedAddressValue = '';
      this.form.reset({
        label: 'Home',
        recipientName: this.defaultRecipientName(),
        recipientPhone: this.store.profile().phone || '',
        city: 'Lagos',
        state: 'Lagos State',
      });
    }
    this.showForm.set(!this.showForm());
  }

  startEdit(addr: SavedAddress): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.geoNotice.set(null);
    this.editingId.set(addr.id);
    this.pinLat.set(typeof addr.latitude === 'number' ? addr.latitude : null);
    this.pinLng.set(typeof addr.longitude === 'number' ? addr.longitude : null);
    this.formattedAddressValue = addr.formattedAddress ?? '';
    this.form.setValue({
      label: addr.label,
      recipientName: addr.recipientName ?? this.defaultRecipientName(),
      recipientPhone: addr.recipientPhone ?? this.store.profile().phone ?? '',
      street: addr.street,
      area: addr.area,
      city: addr.city,
      state: addr.state ?? 'Lagos State',
      landmark: addr.landmark ?? addr.instructions ?? '',
      instructions: addr.instructions,
    });
    this.showForm.set(true);
  }

  async saveAddress(): Promise<void> {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const editId = this.editingId();
    const exactLat = this.pinLat();
    const exactLng = this.pinLng();
    const formattedAddress =
      this.formattedAddressValue.trim() ||
      [v.street, v.area, v.city].filter(Boolean).join(', ');
    this.saving.set(true);
    try {
      if (editId) {
        const existing = this.store.addresses().find((a) => a.id === editId);
        const res = await this.store.updateAddressWithCustomerApi({
          ...existing,
          id: editId,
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
          isDefault: existing?.isDefault ?? false,
          latitude: exactLat !== null ? exactLat : existing?.latitude,
          longitude: exactLng !== null ? exactLng : existing?.longitude,
          formattedAddress,
        });
        if (!res.ok) {
          this.errorMessage.set(res.error ?? 'Could not update address.');
          return;
        }
        this.successMessage.set('Address updated successfully.');
      } else {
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
          latitude: exactLat !== null ? exactLat : undefined,
          longitude: exactLng !== null ? exactLng : undefined,
          formattedAddress,
        });
        if (!res.ok) {
          this.errorMessage.set(res.error ?? 'Could not save address.');
          return;
        }
        this.successMessage.set('Address saved.');
      }
      this.editingId.set(null);
      this.pinLat.set(null);
      this.pinLng.set(null);
      this.formattedAddressValue = '';
      this.geoNotice.set(null);
      this.form.reset({
        label: 'Home',
        recipientName: this.defaultRecipientName(),
        recipientPhone: this.store.profile().phone || '',
        city: 'Lagos',
        state: 'Lagos State',
      });
      this.showForm.set(false);
    } finally {
      this.saving.set(false);
    }
  }
}
