import {ChangeDetectionStrategy, Component, DestroyRef, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {GeocodedLocationResult} from '../../core/customer-api.models';
import {formatApiErrorMessage} from '../../core/customer-api.service';
import {SavedAddress} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';
import {LeafletLocationMap, SelectedMapPoint} from '../../shared/leaflet-location-map';

@Component({
  selector: 'app-saved-addresses-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, VokkoHeader, LeafletLocationMap],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-14">
      <app-vokko-header title="Saved addresses" backRoute="/profile" />

      <main class="max-w-xl mx-auto px-5 py-6 space-y-5">
        @if (errorMessage()) {
          <p role="alert" class="text-[12px] text-[#D64545] bg-[#FDECEC] rounded-[10px] p-3">{{ errorMessage() }}</p>
        }
        <div class="space-y-3">
          @for (addr of store.addresses(); track addr.id) {
            <article class="bg-white border border-[#E6E6DF] rounded-[16px] p-4 space-y-3">
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-start gap-3 min-w-0">
                  <mat-icon class="text-[#8A5E00] mt-0.5">location_on</mat-icon>
                  <div class="min-w-0">
                    <p class="text-[15px] font-semibold text-[#111113]">
                      {{ addr.label }} · {{ addr.area }}
                      @if (addr.isDefault) {
                        <span class="text-[#8A5E00] text-[12px] font-semibold ml-1">Default</span>
                      }
                    </p>
                    <p class="text-[13px] text-[#5E5E64] mt-0.5">{{ addr.street }}, {{ addr.city }}</p>
                    @if (addr.instructions) {
                      <p class="text-[12px] text-[#5E5E64] mt-1">{{ addr.instructions }}</p>
                    }
                  </div>
                </div>
              </div>

              <div class="pt-2 border-t border-[#E6E6DF] flex items-center justify-end gap-2">
                @if (!addr.isDefault) {
                  <button
                    type="button"
                    (click)="setDefault(addr.id)"
                    [disabled]="settingDefaultId() === addr.id"
                    class="min-h-[40px] px-3 text-[12px] font-semibold text-[#8A5E00] hover:bg-[#FEF6D8] rounded-lg disabled:opacity-50"
                  >
                    {{ settingDefaultId() === addr.id ? 'Saving...' : 'Set default' }}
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
                  (click)="deleteAddress(addr.id)"
                  [disabled]="deletingId() === addr.id"
                  class="min-h-[40px] px-3 text-[12px] font-semibold text-[#D64545] hover:bg-[#FDECEC] rounded-lg disabled:opacity-50"
                >
                  {{ deletingId() === addr.id ? 'Deleting...' : 'Delete' }}
                </button>
              </div>
            </article>
          } @empty {
            <p class="text-[13px] text-[#5E5E64] bg-white border border-[#E6E6DF] rounded-[14px] p-4">
              No saved addresses yet. Add one below to make future bookings faster.
            </p>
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
            <form [formGroup]="form" (ngSubmit)="saveAddress()" class="space-y-3 pt-2 border-t border-[#E6E6DF]">
              @if (store.customerApi.hasLiveSession()) {
                <div class="space-y-2">
                  <label for="addr-search" class="block text-[12px] font-semibold text-[#111113]">
                    Search address (optional)
                  </label>
                  <input
                    id="addr-search"
                    type="text"
                    [formControl]="locationSearchControl"
                    placeholder="Type street or estate to autofill"
                    class="w-full h-[44px] px-3.5 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px]"
                  />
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
                  <app-leaflet-location-map
                    [latitude]="mapLatitude()"
                    [longitude]="mapLongitude()"
                    (locationSelected)="selectMapLocation($event)"
                  />
                </div>
              }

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
              <div>
                <label for="addr-street" class="block text-[12px] font-semibold text-[#111113] mb-1">Street</label>
                <input
                  id="addr-street"
                  type="text"
                  formControlName="street"
                  placeholder="House & street name"
                  class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#DDDCD4] text-[14px]"
                />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="addr-area" class="block text-[12px] font-semibold text-[#111113] mb-1">Area</label>
                  <input
                    id="addr-area"
                    type="text"
                    formControlName="area"
                    placeholder="Victoria Island"
                    class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#DDDCD4] text-[14px]"
                  />
                </div>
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
              </div>
              <div>
                <label for="addr-notes" class="block text-[12px] font-semibold text-[#111113] mb-1">Instructions</label>
                <input
                  id="addr-notes"
                  type="text"
                  formControlName="instructions"
                  placeholder="Gate code or landmarks"
                  class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#DDDCD4] text-[14px]"
                />
              </div>

              @if (errorMessage()) {
                <p class="text-[12px] text-[#D64545] bg-[#FDECEC] rounded-[10px] p-3">
                  {{ errorMessage() }}
                </p>
              }

              <button
                type="submit"
                [disabled]="saving()"
                class="w-full h-[48px] rounded-[12px] bg-[#F5B800] text-black text-[14px] font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">save</mat-icon>
                <span>{{ saving() ? 'Saving...' : editingId() ? 'Update address' : 'Save address' }}</span>
              </button>
            </form>
          }
        </section>
      </main>
    </div>
  `,
})
export class SavedAddressesPage {
  readonly store = inject(VokkoStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly showForm = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly deletingId = signal<string | null>(null);
  readonly settingDefaultId = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly locationSearchControl = new FormControl('');
  readonly locationSuggestions = signal<GeocodedLocationResult[]>([]);
  readonly mapLatitude = signal<number | null>(null);
  readonly mapLongitude = signal<number | null>(null);

  private selectedGeo: {latitude?: number; longitude?: number; formattedAddress?: string; state?: string | null; country?: string} = {};
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  readonly form = new FormGroup({
    label: new FormControl<'Home' | 'Work' | 'Other'>('Home', {nonNullable: true}),
    street: new FormControl('', [Validators.required]),
    area: new FormControl('', [Validators.required]),
    city: new FormControl('Lagos', [Validators.required]),
    instructions: new FormControl(''),
  });

  constructor() {
    this.locationSearchControl.valueChanges.subscribe((val) => {
      if (this.searchTimer) {
        clearTimeout(this.searchTimer);
        this.searchTimer = null;
      }
      const q = (val ?? '').trim();
      if (!this.store.customerApi.hasLiveSession() || q.length < 2) {
        this.locationSuggestions.set([]);
        return;
      }
      this.searchTimer = setTimeout(() => {
        void this.store.customerApi
          .searchLocations({q, limit: 5, countryCodes: 'ng'})
          .then((list) => this.locationSuggestions.set(list))
          .catch(() => this.locationSuggestions.set([]));
      }, 350);
    });
    this.destroyRef.onDestroy(() => {
      if (this.searchTimer) clearTimeout(this.searchTimer);
    });
  }

  applySuggestion(loc: GeocodedLocationResult): void {
    const parts = loc.formattedAddress.split(',').map((s) => s.trim()).filter(Boolean);
    this.form.patchValue({
      street: loc.street || parts[0] || '',
      area: parts[1] || loc.city || 'Lagos',
      city: loc.city || loc.state || 'Lagos',
    });
    this.selectedGeo = {
      latitude: loc.latitude,
      longitude: loc.longitude,
      formattedAddress: loc.formattedAddress,
      state: loc.state,
      country: loc.country,
    };
    this.mapLatitude.set(loc.latitude);
    this.mapLongitude.set(loc.longitude);
    this.locationSuggestions.set([]);
    this.locationSearchControl.setValue('', {emitEvent: false});
  }

  async selectMapLocation(point: SelectedMapPoint): Promise<void> {
    this.errorMessage.set(null);
    this.mapLatitude.set(point.latitude);
    this.mapLongitude.set(point.longitude);
    this.selectedGeo = {latitude: point.latitude, longitude: point.longitude};
    try {
      await this.store.customerApi.saveCurrentLocation({
        latitude: point.latitude,
        longitude: point.longitude,
        source: 'manual_pin',
      });
      const address = await this.store.customerApi.reverseGeocode(point.latitude, point.longitude);
      this.selectedGeo = {
        latitude: point.latitude,
        longitude: point.longitude,
        formattedAddress: address.formattedAddress,
        state: address.state,
        country: address.country,
      };
      const parts = address.formattedAddress.split(',').map((part) => part.trim()).filter(Boolean);
      this.form.patchValue({
        street: address.street || parts[0] || '',
        area: parts[1] || address.city || 'Lagos',
        city: address.city || address.state || 'Lagos',
      });
    } catch (err: unknown) {
      this.errorMessage.set(formatApiErrorMessage(err, 'Unable to resolve this map point. You can still enter the address manually.'));
    }
  }

  toggleForm(): void {
    this.errorMessage.set(null);
    if (this.showForm()) {
      this.editingId.set(null);
      this.selectedGeo = {};
      this.mapLatitude.set(null);
      this.mapLongitude.set(null);
      this.form.reset({label: 'Home', city: 'Lagos'});
    }
    this.showForm.set(!this.showForm());
  }

  startEdit(addr: SavedAddress): void {
    this.errorMessage.set(null);
    this.editingId.set(addr.id);
    this.selectedGeo = {
      latitude: addr.latitude,
      longitude: addr.longitude,
      formattedAddress: addr.formattedAddress,
      state: addr.state,
      country: addr.country,
    };
    this.mapLatitude.set(addr.latitude ?? null);
    this.mapLongitude.set(addr.longitude ?? null);
    this.form.setValue({
      label: addr.label,
      street: addr.street,
      area: addr.area,
      city: addr.city,
      instructions: addr.instructions,
    });
    this.showForm.set(true);
  }

  async setDefault(addressId: string): Promise<void> {
    this.errorMessage.set(null);
    this.settingDefaultId.set(addressId);
    try {
      const result = await this.store.setDefaultAddress(addressId);
      if (!result.ok) this.errorMessage.set(result.error ?? 'Unable to set the default address.');
    } finally {
      this.settingDefaultId.set(null);
    }
  }

  async deleteAddress(addressId: string): Promise<void> {
    this.errorMessage.set(null);
    this.deletingId.set(addressId);
    try {
      const result = await this.store.deleteAddress(addressId);
      if (!result.ok) this.errorMessage.set(result.error ?? 'Unable to delete this address.');
    } finally {
      this.deletingId.set(null);
    }
  }

  async saveAddress(): Promise<void> {
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const editId = this.editingId();
    this.saving.set(true);
    try {
      if (editId) {
        const existing = this.store.addresses().find((a) => a.id === editId);
        const res = await this.store.updateAddressWithCustomerApi({
          ...existing,
          id: editId,
          label: v.label,
          street: v.street ?? '',
          area: v.area ?? '',
          city: v.city ?? 'Lagos',
          instructions: v.instructions ?? '',
          isDefault: existing?.isDefault ?? false,
          latitude: this.selectedGeo.latitude ?? existing?.latitude,
          longitude: this.selectedGeo.longitude ?? existing?.longitude,
          state: this.selectedGeo.state ?? existing?.state,
          country: this.selectedGeo.country ?? existing?.country,
          formattedAddress:
            this.selectedGeo.formattedAddress ?? `${v.street}, ${v.area}, ${v.city}`,
        });
        if (!res.ok) {
          this.errorMessage.set(res.error ?? 'Unable to save this address.');
          return;
        }
      } else {
        const res = await this.store.addAddressWithCustomerApi({
          label: v.label,
          street: v.street ?? '',
          area: v.area ?? '',
          city: v.city ?? 'Lagos',
          instructions: v.instructions ?? '',
          isDefault: false,
          latitude: this.selectedGeo.latitude,
          longitude: this.selectedGeo.longitude,
          state: this.selectedGeo.state ?? undefined,
          country: this.selectedGeo.country,
          formattedAddress:
            this.selectedGeo.formattedAddress ?? `${v.street}, ${v.area}, ${v.city}`,
        });
        if (!res.ok && res.error) {
          this.errorMessage.set(res.error);
          return;
        }
      }
      this.editingId.set(null);
      this.selectedGeo = {};
      this.mapLatitude.set(null);
      this.mapLongitude.set(null);
      this.form.reset({label: 'Home', city: 'Lagos'});
      this.showForm.set(false);
    } finally {
      this.saving.set(false);
    }
  }
}
