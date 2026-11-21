import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {VokkoHeader} from '../../shared/vokko-header';

@Component({
  selector: 'app-edit-profile-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, RouterLink, VokkoHeader],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-14">
      <app-vokko-header title="Edit profile" backRoute="/profile" />

      <main class="max-w-xl mx-auto px-5 py-6 space-y-6">
        <div class="flex flex-col items-center gap-3">
          <div class="w-20 h-20 rounded-full bg-[#E6F4EF] border border-[#B7E4D4] flex items-center justify-center text-[24px] font-bold text-[#087F5B] overflow-hidden">
            @if (photoPreview()) {
              <img
                [src]="photoPreview()"
                alt="Profile photo"
                referrerpolicy="no-referrer"
                class="w-full h-full object-cover"
              />
            } @else {
              <span>{{ store.profile().initials }}</span>
            }
          </div>

          <label class="min-h-[40px] px-4 rounded-[12px] bg-white border border-[#DCE8E2] text-[#087F5B] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">photo_camera</mat-icon>
            <span>Change profile photo</span>
            <input type="file" accept="image/*" class="hidden" (change)="onPhoto($event)" />
          </label>
        </div>

        <form [formGroup]="form" (ngSubmit)="save()" class="space-y-4">
          <div>
            <label for="ep-name" class="block text-[12px] font-semibold text-[#17211D] mb-1.5">
              Full name
            </label>
            <input
              id="ep-name"
              type="text"
              formControlName="fullName"
              class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#E1E9E5] focus:border-[#087F5B] focus:outline-none text-[14px]"
            />
          </div>

          <div>
            <label for="ep-email" class="block text-[12px] font-semibold text-[#17211D] mb-1.5">
              Email address
            </label>
            <input
              id="ep-email"
              type="email"
              formControlName="email"
              class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#E1E9E5] focus:border-[#087F5B] focus:outline-none text-[14px]"
            />
          </div>

          <div>
            <label for="ep-phone" class="block text-[12px] font-semibold text-[#17211D] mb-1.5">
              Phone number
            </label>
            <input
              id="ep-phone"
              type="tel"
              formControlName="phone"
              class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#E1E9E5] focus:border-[#087F5B] focus:outline-none text-[14px]"
            />
          </div>

          <div class="flex gap-3 pt-2">
            <a
              routerLink="/profile"
              class="flex-1 h-[52px] rounded-[14px] bg-white border border-[#DCE8E2] text-[#75827C] text-[15px] font-semibold flex items-center justify-center"
            >
              Cancel
            </a>
            <button
              type="submit"
              class="flex-[1.5] h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold transition-colors"
            >
              Save changes
            </button>
          </div>
        </form>
      </main>
    </div>
  `,
})
export class EditProfilePage {
  readonly store = inject(VokkoStore);
  private readonly router = inject(Router);

  readonly photoPreview = signal<string | undefined>(this.store.profile().photoUrl);

  readonly form = new FormGroup({
    fullName: new FormControl(this.store.profile().fullName, [Validators.required]),
    email: new FormControl(this.store.profile().email, [Validators.required, Validators.email]),
    phone: new FormControl(this.store.profile().phone, [Validators.required]),
  });

  onPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.photoPreview.set(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.store.updateProfile({
      fullName: v.fullName ?? '',
      email: v.email ?? '',
      phone: v.phone ?? '',
      photoUrl: this.photoPreview(),
    });
    this.router.navigateByUrl('/profile');
  }
}
