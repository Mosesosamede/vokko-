import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {SavedAddress} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-saved-addresses-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-14">
      <app-vokko-header title="Saved addresses" backRoute="/profile" />

      <main class="max-w-xl mx-auto px-5 py-6 space-y-5">
        <div class="space-y-3">
          @for (addr of store.addresses(); track addr.id) {
            <article class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-3">
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-start gap-3 min-w-0">
                  <mat-icon class="text-[#087F5B] mt-0.5">location_on</mat-icon>
                  <div class="min-w-0">
                    <p class="text-[15px] font-semibold text-[#17211D]">
                      {{ addr.label }} · {{ addr.area }}
                      @if (addr.isDefault) {
                        <span class="text-[#087F5B] text-[12px] font-semibold ml-1">Default</span>
                      }
                    </p>
                    <p class="text-[13px] text-[#75827C] mt-0.5">{{ addr.street }}, {{ addr.city }}</p>
                    @if (addr.instructions) {
                      <p class="text-[12px] text-[#75827C] mt-1">{{ addr.instructions }}</p>
                    }
                  </div>
                </div>
              </div>

              <div class="pt-2 border-t border-[#E8EEEB] flex items-center justify-end gap-2">
                @if (!addr.isDefault) {
                  <button
                    type="button"
                    (click)="store.setDefaultAddress(addr.id)"
                    class="min-h-[40px] px-3 text-[12px] font-semibold text-[#087F5B] hover:bg-[#E6F4EF] rounded-lg"
                  >
                    Set default
                  </button>
                }
                <button
                  type="button"
                  (click)="startEdit(addr)"
                  class="min-h-[40px] px-3 text-[12px] font-semibold text-[#17211D] hover:bg-[#F8FAF9] rounded-lg"
                >
                  Edit
                </button>
                @if (store.addresses().length > 1) {
                  <button
                    type="button"
                    (click)="store.deleteAddress(addr.id)"
                    class="min-h-[40px] px-3 text-[12px] font-semibold text-[#D64545] hover:bg-[#FDECEC] rounded-lg"
                  >
                    Delete
                  </button>
                }
              </div>
            </article>
          }
        </div>

        <section class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-4">
          <button
            type="button"
            (click)="toggleForm()"
            class="w-full min-h-[44px] flex items-center justify-between text-[15px] font-semibold text-[#087F5B]"
          >
            <span class="inline-flex items-center gap-2">
              <mat-icon>{{ editingId() ? 'edit' : 'add' }}</mat-icon>
              <span>{{ editingId() ? 'Edit address' : 'Add new address' }}</span>
            </span>
            <mat-icon>{{ showForm() ? 'expand_less' : 'expand_more' }}</mat-icon>
          </button>

          @if (showForm()) {
            <form [formGroup]="form" (ngSubmit)="saveAddress()" class="space-y-3 pt-2 border-t border-[#E8EEEB]">
              <div>
                <label for="addr-label" class="block text-[12px] font-semibold text-[#17211D] mb-1">Label</label>
                <select
                  id="addr-label"
                  formControlName="label"
                  class="w-full h-[48px] px-3 rounded-[12px] border border-[#E1E9E5] bg-white text-[14px]"
                >
                  <option value="Home">Home</option>
                  <option value="Work">Work</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label for="addr-street" class="block text-[12px] font-semibold text-[#17211D] mb-1">Street</label>
                <input
                  id="addr-street"
                  type="text"
                  formControlName="street"
                  placeholder="House & street name"
                  class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#E1E9E5] text-[14px]"
                />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="addr-area" class="block text-[12px] font-semibold text-[#17211D] mb-1">Area</label>
                  <input
                    id="addr-area"
                    type="text"
                    formControlName="area"
                    placeholder="Victoria Island"
                    class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#E1E9E5] text-[14px]"
                  />
                </div>
                <div>
                  <label for="addr-city" class="block text-[12px] font-semibold text-[#17211D] mb-1">City</label>
                  <input
                    id="addr-city"
                    type="text"
                    formControlName="city"
                    placeholder="Lagos"
                    class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#E1E9E5] text-[14px]"
                  />
                </div>
              </div>
              <div>
                <label for="addr-notes" class="block text-[12px] font-semibold text-[#17211D] mb-1">Instructions</label>
                <input
                  id="addr-notes"
                  type="text"
                  formControlName="instructions"
                  placeholder="Gate code or landmarks"
                  class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#E1E9E5] text-[14px]"
                />
              </div>
              <button
                type="submit"
                class="w-full h-[48px] rounded-[12px] bg-[#087F5B] text-white text-[14px] font-semibold"
              >
                {{ editingId() ? 'Update address' : 'Save address' }}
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
  readonly showForm = signal(false);
  readonly editingId = signal<string | null>(null);

  readonly form = new FormGroup({
    label: new FormControl<'Home' | 'Work' | 'Other'>('Home', {nonNullable: true}),
    street: new FormControl('', [Validators.required]),
    area: new FormControl('', [Validators.required]),
    city: new FormControl('Lagos', [Validators.required]),
    instructions: new FormControl(''),
  });

  toggleForm(): void {
    if (this.showForm()) {
      this.editingId.set(null);
      this.form.reset({label: 'Home', city: 'Lagos'});
    }
    this.showForm.set(!this.showForm());
  }

  startEdit(addr: SavedAddress): void {
    this.editingId.set(addr.id);
    this.form.setValue({
      label: addr.label,
      street: addr.street,
      area: addr.area,
      city: addr.city,
      instructions: addr.instructions,
    });
    this.showForm.set(true);
  }

  saveAddress(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const editId = this.editingId();
    if (editId) {
      const existing = this.store.addresses().find((a) => a.id === editId);
      this.store.updateAddress({
        id: editId,
        label: v.label,
        street: v.street ?? '',
        area: v.area ?? '',
        city: v.city ?? 'Lagos',
        instructions: v.instructions ?? '',
        isDefault: existing?.isDefault ?? false,
      });
    } else {
      this.store.addAddress({
        label: v.label,
        street: v.street ?? '',
        area: v.area ?? '',
        city: v.city ?? 'Lagos',
        instructions: v.instructions ?? '',
        isDefault: false,
      });
    }
    this.editingId.set(null);
    this.form.reset({label: 'Home', city: 'Lagos'});
    this.showForm.set(false);
  }
}
