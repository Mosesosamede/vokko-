import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-location-setup-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] flex flex-col">
      <app-vokko-header title="Service location" [showBack]="true" backRoute="/" />

      <main class="flex-1 max-w-xl w-full mx-auto px-5 py-6 space-y-6">
        <div>
          <h2 class="text-[26px] font-bold text-[#17211D] leading-tight">
            Where do you need a service?
          </h2>
          <p class="text-[14px] text-[#75827C] mt-1.5">
            Choose a saved address, detect your neighborhood, or enter details manually.
          </p>
        </div>

        <div class="relative">
          <mat-icon class="!text-[20px] !w-5 !h-5 text-[#75827C] absolute left-3.5 top-4">
            search
          </mat-icon>
          <input
            type="text"
            [formControl]="searchControl"
            placeholder="Search area or street (e.g. Victoria Island, Ikoyi)"
            class="w-full h-[52px] pl-11 pr-4 rounded-[12px] bg-white border border-[#E1E9E5] focus:border-[#087F5B] focus:outline-none text-[14px]"
          />
        </div>

        <button
          type="button"
          (click)="detectLocation()"
          class="w-full min-h-[52px] px-4 rounded-[14px] bg-[#E6F4EF] hover:bg-[#B7E4D4]/50 text-[#087F5B] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <mat-icon class="!text-[20px] !w-5 !h-5">my_location</mat-icon>
          <span>{{ detecting() ? 'Checking location...' : 'Use current location' }}</span>
        </button>

        @if (geoMessage()) {
          <p class="text-[13px] text-[#75827C] bg-white border border-[#E8EEEB] rounded-[12px] p-3">
            {{ geoMessage() }}
          </p>
        }

        <section class="space-y-3">
          <h3 class="text-[15px] font-semibold text-[#17211D]">Saved addresses</h3>
          <div class="space-y-2.5">
            @for (addr of filteredAddresses(); track addr.id) {
              <button
                type="button"
                (click)="selectSaved(addr.id)"
                class="w-full text-left p-4 rounded-[16px] border transition-all flex items-start gap-3"
                [class]="
                  selectedId() === addr.id
                    ? 'bg-[#E6F4EF] border-[1.5px] border-[#087F5B]'
                    : 'bg-white border-[#E8EEEB] hover:border-[#B7E4D4]'
                "
              >
                <mat-icon class="!text-[20px] !w-5 !h-5 text-[#087F5B] mt-0.5">location_on</mat-icon>
                <div class="flex-1 min-w-0">
                  <p class="text-[14px] font-semibold text-[#17211D]">
                    {{ addr.label }} · {{ addr.area }}
                  </p>
                  <p class="text-[13px] text-[#75827C] mt-0.5">{{ addr.street }}, {{ addr.city }}</p>
                </div>
                @if (selectedId() === addr.id) {
                  <mat-icon class="!text-[20px] !w-5 !h-5 text-[#087F5B]">check_circle</mat-icon>
                }
              </button>
            }
          </div>
        </section>

        <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-4">
          <button
            type="button"
            (click)="showManual.set(!showManual())"
            class="w-full min-h-[44px] flex items-center justify-between text-[15px] font-semibold text-[#17211D]"
          >
            <span>Enter address manually</span>
            <mat-icon>{{ showManual() ? 'expand_less' : 'expand_more' }}</mat-icon>
          </button>

          @if (showManual()) {
            <form [formGroup]="manualForm" (ngSubmit)="saveManual()" class="space-y-3 pt-2 border-t border-[#E8EEEB]">
              <div>
                <label for="loc-label" class="block text-[12px] font-semibold text-[#17211D] mb-1">Label</label>
                <select
                  id="loc-label"
                  formControlName="label"
                  class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#E1E9E5] text-[14px]"
                >
                  <option value="Home">Home</option>
                  <option value="Work">Work</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label for="loc-street" class="block text-[12px] font-semibold text-[#17211D] mb-1">Street address</label>
                <input
                  id="loc-street"
                  type="text"
                  formControlName="street"
                  placeholder="House / flat number and street"
                  class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#E1E9E5] text-[14px]"
                />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="loc-area" class="block text-[12px] font-semibold text-[#17211D] mb-1">Area</label>
                  <input
                    id="loc-area"
                    type="text"
                    formControlName="area"
                    placeholder="e.g. Victoria Island"
                    class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#E1E9E5] text-[14px]"
                  />
                </div>
                <div>
                  <label for="loc-city" class="block text-[12px] font-semibold text-[#17211D] mb-1">City</label>
                  <input
                    id="loc-city"
                    type="text"
                    formControlName="city"
                    placeholder="Lagos"
                    class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#E1E9E5] text-[14px]"
                  />
                </div>
              </div>
              <div>
                <label for="loc-notes" class="block text-[12px] font-semibold text-[#17211D] mb-1">Access notes (optional)</label>
                <input
                  id="loc-notes"
                  type="text"
                  formControlName="instructions"
                  placeholder="Gate code or landmarks"
                  class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#E1E9E5] text-[14px]"
                />
              </div>
              <button
                type="submit"
                class="w-full h-[48px] rounded-[12px] bg-[#E6F4EF] text-[#087F5B] text-[14px] font-semibold"
              >
                Save & select this address
              </button>
            </form>
          }
        </section>

        <button
          type="button"
          (click)="continueHome()"
          class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold transition-colors"
        >
          Continue
        </button>
      </main>
    </div>
  `,
})
export class LocationSetupPage {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);

  readonly searchControl = new FormControl('');
  readonly searchQuery = signal('');
  readonly selectedId = signal(this.store.activeAddress().id);
  readonly detecting = signal(false);
  readonly geoMessage = signal('');
  readonly showManual = signal(false);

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
    this.searchControl.valueChanges.subscribe((v) => this.searchQuery.set(v ?? ''));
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
    this.detecting.set(true);
    navigator.geolocation.getCurrentPosition(
      () => {
        this.detecting.set(false);
        this.geoMessage.set('Location matched to Victoria Island, Lagos. Confirm your street address below.');
      },
      () => {
        this.detecting.set(false);
        this.geoMessage.set('Location permission was declined. You can select a saved address or enter one manually.');
        this.showManual.set(true);
      },
      {timeout: 5000},
    );
  }

  saveManual(): void {
    if (this.manualForm.invalid) {
      this.manualForm.markAllAsTouched();
      return;
    }
    const v = this.manualForm.getRawValue();
    const added = this.store.addAddress({
      label: v.label,
      street: v.street ?? '',
      area: v.area ?? '',
      city: v.city ?? 'Lagos',
      instructions: v.instructions ?? '',
      isDefault: true,
    });
    this.selectedId.set(added.id);
    this.showManual.set(false);
  }

  continueHome(): void {
    this.store.setActiveAddress(this.selectedId());
    this.router.navigateByUrl('/');
  }
}
