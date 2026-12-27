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
    <div class="min-h-screen bg-[#FAFAF7] pb-14">
      <app-vokko-header title="Edit profile" backRoute="/profile" />

      <main class="max-w-xl mx-auto px-5 py-6 space-y-6">
        <div class="flex flex-col items-center gap-3">
          <div class="w-20 h-20 rounded-full bg-[#FEF6D8] border border-[#FDE68A] flex items-center justify-center text-[24px] font-bold text-[#8A5E00] overflow-hidden">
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

          <label class="min-h-[40px] px-4 rounded-[12px] bg-white border border-[#E4DFC8] text-[#8A5E00] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">photo_camera</mat-icon>
            <span>{{ uploadingPhoto() ? 'Uploading photo...' : 'Change profile photo' }}</span>
            <input type="file" accept="image/*" class="hidden" (change)="onPhoto($event)" />
          </label>
        </div>

        <form [formGroup]="form" (ngSubmit)="save()" class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label for="ep-first-name" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                First name
              </label>
              <input
                id="ep-first-name"
                type="text"
                formControlName="firstName"
                placeholder="e.g. Ada"
                class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
              />
              @if (form.controls.firstName.touched && form.controls.firstName.invalid) {
                <p class="text-[12px] text-[#D64545] mt-1">First name is required.</p>
              }
            </div>

            <div>
              <label for="ep-last-name" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
                Last name
              </label>
              <input
                id="ep-last-name"
                type="text"
                formControlName="lastName"
                placeholder="e.g. Obi"
                class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
              />
              @if (form.controls.lastName.touched && form.controls.lastName.invalid) {
                <p class="text-[12px] text-[#D64545] mt-1">Last name is required.</p>
              }
            </div>
          </div>

          <div>
            <label for="ep-display-name" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
              Username (Display name)
            </label>
            <div class="relative">
              <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#919198] font-semibold text-[14px]">&#64;</span>
              <input
                id="ep-display-name"
                type="text"
                formControlName="displayName"
                placeholder="username"
                class="w-full h-[52px] pl-8 pr-3.5 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
              />
            </div>
            @if (form.controls.displayName.touched && form.controls.displayName.invalid) {
              <p class="text-[12px] text-[#D64545] mt-1">Username is required.</p>
            }
          </div>

          <div>
            <label for="ep-email" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
              Email address
            </label>
            <input
              id="ep-email"
              type="email"
              formControlName="email"
              placeholder="name@example.com"
              class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
            />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <p class="text-[12px] text-[#D64545] mt-1">Enter a valid email address.</p>
            }
          </div>

          <div>
            <label for="ep-phone" class="block text-[12px] font-semibold text-[#111113] mb-1.5">
              Phone number
            </label>
            <input
              id="ep-phone"
              type="tel"
              formControlName="phone"
              placeholder="+234..."
              class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#DDDCD4] focus:border-[#F5B800] focus:outline-none text-[14px]"
            />
          </div>

          @if (errorMessage()) {
            <div class="p-3.5 rounded-[12px] bg-[#FDECEC] text-[#D64545] text-[13px] flex items-center gap-2">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">error_outline</mat-icon>
              <span>{{ errorMessage() }}</span>
            </div>
          }

          <div class="flex gap-3 pt-2">
            <a
              routerLink="/profile"
              class="flex-1 h-[52px] rounded-[14px] bg-white border border-[#E4DFC8] text-[#5E5E64] text-[15px] font-semibold flex items-center justify-center"
            >
              Cancel
            </a>
            <button
              type="submit"
              [disabled]="saving() || uploadingPhoto()"
              class="flex-[1.5] h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">save</mat-icon>
              <span>{{ saving() ? 'Saving...' : 'Save changes' }}</span>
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
  readonly uploadedAvatarUrl = signal<string | undefined>(undefined);
  readonly uploadingPhoto = signal(false);
  readonly saving = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = new FormGroup({
    firstName: new FormControl(this.initialFirstName(), [Validators.required]),
    lastName: new FormControl(this.initialLastName(), [Validators.required]),
    displayName: new FormControl(this.initialDisplayName(), [Validators.required]),
    email: new FormControl(this.store.profile().email, [Validators.required, Validators.email]),
    phone: new FormControl(this.store.profile().phone || ''),
  });

  private initialFirstName(): string {
    const prof = this.store.profile();
    if (prof.firstName) return prof.firstName;
    const parts = prof.fullName.trim().split(/\s+/).filter(Boolean);
    return parts[0] ?? '';
  }

  private initialLastName(): string {
    const prof = this.store.profile();
    if (prof.lastName) return prof.lastName;
    const parts = prof.fullName.trim().split(/\s+/).filter(Boolean);
    return parts.slice(1).join(' ');
  }

  private initialDisplayName(): string {
    const prof = this.store.profile();
    if (prof.displayName) return prof.displayName;
    return prof.fullName || '';
  }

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

    if (this.store.customerApi.hasLiveSession()) {
      this.uploadingPhoto.set(true);
      void this.store.customerApi
        .uploadFileToBucket('profile-images', file)
        .then((res) => {
          if (res.publicUrl) {
            this.uploadedAvatarUrl.set(res.publicUrl);
          }
        })
        .catch(() => {
          this.errorMessage.set('Profile photo upload failed. Check your connection and try again before saving.');
          this.photoPreview.set(this.store.profile().photoUrl);
          this.uploadedAvatarUrl.set(undefined);
        })
        .finally(() => {
          this.uploadingPhoto.set(false);
        });
    }
  }

  async save(): Promise<void> {
    this.errorMessage.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    if (this.photoPreview()?.startsWith('data:') && !this.uploadedAvatarUrl()) {
      this.errorMessage.set('Upload your profile photo successfully before saving.');
      return;
    }
    this.saving.set(true);
    try {
      const firstName = (v.firstName ?? '').trim();
      const lastName = (v.lastName ?? '').trim();
      const displayName = (v.displayName ?? '').trim();
      const fullName = displayName || [firstName, lastName].filter(Boolean).join(' ');

      const res = await this.store.updateProfileWithCustomerApi({
        firstName,
        lastName,
        displayName,
        fullName,
        email: (v.email ?? '').trim(),
        phone: (v.phone ?? '').trim(),
        photoUrl: this.uploadedAvatarUrl() ?? this.photoPreview(),
      });
      if (!res.ok) {
        this.errorMessage.set(res.error ?? 'Unable to update profile.');
        return;
      }
      await this.router.navigateByUrl('/profile');
    } finally {
      this.saving.set(false);
    }
  }
}
