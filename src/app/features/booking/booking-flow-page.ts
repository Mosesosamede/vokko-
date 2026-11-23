import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router} from '@angular/router';
import {BookingMode, ServiceRequest} from '../../core/models';
import {IMG_CLEANING} from '../../core/seed-data';
import {DEFAULT_DELIVERY_FEE, DEFAULT_NO_SHOW_FEE, DEFAULT_PICKUP_FEE, VokkoStore} from '../../core/vokko-store';

interface CalendarDayOption {
  iso: string;
  weekday: string;
  dayNum: string;
  monthLabel: string;
}

interface TimeSlotOption {
  label: string;
  available: boolean;
}

@Component({
  selector: 'app-booking-flow-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] pb-28">
      @if (step() <= 7) {
        <header class="sticky top-0 z-30 bg-[#F8FAF9]/95 backdrop-blur-md border-b border-[#E8EEEB]">
          <div class="max-w-3xl mx-auto px-5 h-14 flex items-center justify-between gap-3">
            <button
              type="button"
              (click)="goBack()"
              aria-label="Go back"
              class="-ml-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#17211D] hover:bg-[#E6F4EF]"
            >
              <mat-icon>arrow_back</mat-icon>
            </button>
            <div class="text-center min-w-0">
              <p class="text-[15px] font-semibold text-[#17211D] truncate">{{ stepTitle() }}</p>
              <p class="text-[11px] text-[#75827C] tabular-nums">Step {{ step() }} of 7</p>
            </div>
            <button
              type="button"
              (click)="exitFlow()"
              aria-label="Close booking flow"
              class="-mr-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#75827C] hover:text-[#17211D]"
            >
              <mat-icon>close</mat-icon>
            </button>
          </div>
          <div class="max-w-3xl mx-auto px-5 pb-2.5">
            <div class="h-1.5 w-full bg-[#E8EEEB] rounded-full overflow-hidden">
              <div
                class="h-full bg-[#087F5B] rounded-full transition-all duration-200"
                [style.width.%]="(step() / 7) * 100"
              ></div>
            </div>
          </div>
        </header>
      }

      <main class="max-w-3xl mx-auto px-5 py-6">
        @if (draft().bookingMode === 'instant' && step() <= 7) {
          <div class="mb-4 p-3.5 rounded-[14px] bg-[#FFF5DF] border border-[#EED9A5] flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="w-8 h-8 rounded-[10px] bg-white text-[#C78316] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">bolt</mat-icon>
              </span>
              <div class="min-w-0">
                <p class="text-[13px] font-bold text-[#17211D]">
                  Instant Service · Priority tagging
                </p>
                <p class="text-[12px] text-[#75827C] truncate">
                  Your request is flagged for fastest available provider offers.
                </p>
              </div>
            </div>
            <button
              type="button"
              (click)="setBookingMode('book')"
              class="min-h-[36px] px-2.5 text-[12px] font-semibold text-[#75827C] hover:text-[#17211D] shrink-0 whitespace-nowrap"
            >
              Switch to Book
            </button>
          </div>
        }

        @if (preselectedProvider(); as prov) {
          @if (step() <= 7) {
            <div class="mb-5 p-3.5 rounded-[14px] bg-[#E6F4EF] border border-[#B7E4D4] flex items-center gap-3">
              <div class="w-10 h-10 rounded-[10px] bg-white text-[#087F5B] font-bold text-[13px] flex items-center justify-center shrink-0">
                {{ prov.initials }}
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-[13px] font-semibold text-[#066447] truncate">
                  Requesting {{ prov.name }}
                </p>
                <p class="text-[12px] text-[#17211D] truncate">
                  Your request will be sent directly to this provider.
                </p>
              </div>
            </div>
          }
        }

        <!-- SCREEN 12: Step 1 — Select Service -->
        @if (step() === 1) {
          <section class="space-y-5">
            <div>
              <h1 class="text-[24px] font-bold text-[#17211D]">Choose a service</h1>
              <p class="text-[14px] text-[#75827C] mt-1">
                Select the category and specific service you need.
              </p>
            </div>

            <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              @for (cat of store.categories(); track cat.id) {
                <button
                  type="button"
                  (click)="selectCategory(cat.id)"
                  class="h-10 px-4 rounded-full text-[13px] font-semibold border whitespace-nowrap shrink-0 transition-colors"
                  [class]="
                    draft().categoryId === cat.id
                      ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                      : 'bg-white border-[#E8EEEB] text-[#75827C]'
                  "
                >
                  {{ cat.name }}
                </button>
              }
            </div>

            <div class="space-y-3">
              @for (srv of servicesInSelectedCategory(); track srv.id) {
                <button
                  type="button"
                  (click)="selectService(srv.id)"
                  class="w-full text-left bg-white rounded-[16px] p-3.5 border transition-all flex items-center gap-3.5"
                  [class]="
                    draft().serviceId === srv.id
                      ? 'border-[1.5px] border-[#087F5B] bg-[#E6F4EF]/40'
                      : 'border-[#E8EEEB] hover:border-[#B7E4D4]'
                  "
                >
                  <img
                    [src]="srv.image"
                    [alt]="srv.name"
                    referrerpolicy="no-referrer"
                    class="w-20 h-20 rounded-[12px] object-cover shrink-0 bg-[#E6F4EF]"
                  />
                  <div class="flex-1 min-w-0">
                    <h2 class="text-[16px] font-semibold text-[#17211D]">{{ srv.name }}</h2>
                    <p class="text-[13px] text-[#75827C] mt-0.5 line-clamp-2">{{ srv.shortDescription }}</p>
                    <p class="text-[12px] text-[#087F5B] font-semibold mt-1.5 tabular-nums">
                      {{ srv.durationEstimate }}
                      @if (srv.startingPrice) {
                        <span> · From {{ store.formatNgn(srv.startingPrice) }}</span>
                      }
                    </p>
                  </div>
                  <mat-icon
                    class="shrink-0"
                    [class]="draft().serviceId === srv.id ? 'text-[#087F5B]' : 'text-[#DCE8E2]'"
                  >
                    {{ draft().serviceId === srv.id ? 'radio_button_checked' : 'radio_button_unchecked' }}
                  </mat-icon>
                </button>
              }
            </div>
          </section>
        }

        <!-- SCREEN 13: Step 2 — Service Requirements -->
        @if (step() === 2) {
          <section class="space-y-5">
            <div>
              <h1 class="text-[24px] font-bold text-[#17211D]">{{ selectedService().name }}</h1>
              <p class="text-[14px] text-[#75827C] mt-1">
                Answer a few quick questions so professionals can send accurate offers.
              </p>
            </div>

            <div class="space-y-4">
              @for (q of visibleQuestions(); track q.id) {
                <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-3">
                  <p class="block text-[15px] font-semibold text-[#17211D]">
                    {{ q.label }}
                  </p>

                  @if (q.type === 'text') {
                    <input
                      type="text"
                      [value]="getTextAnswer(q.id)"
                      (input)="onTextAnswer(q.id, $event)"
                      [placeholder]="q.placeholder ?? 'Enter details'"
                      class="w-full h-[52px] px-3.5 rounded-[12px] bg-[#F8FAF9] border border-[#E1E9E5] focus:bg-white focus:border-[#087F5B] focus:outline-none text-[14px]"
                    />
                  }

                  @if (q.type === 'number') {
                    <div class="flex items-center gap-3">
                      <button
                        type="button"
                        (click)="stepNumberAnswer(q.id, -1, q.min ?? 1, q.max ?? 99)"
                        aria-label="Decrease"
                        class="w-12 h-12 rounded-[12px] border border-[#E8EEEB] bg-[#F8FAF9] text-[#17211D] font-bold text-[18px] flex items-center justify-center"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        [value]="getNumberAnswer(q.id, q.min ?? 1)"
                        (input)="onNumberInput(q.id, $event)"
                        [min]="q.min ?? 1"
                        [max]="q.max ?? 999"
                        class="w-24 h-12 text-center rounded-[12px] border border-[#E1E9E5] bg-white text-[16px] font-bold tabular-nums"
                      />
                      <button
                        type="button"
                        (click)="stepNumberAnswer(q.id, 1, q.min ?? 1, q.max ?? 99)"
                        aria-label="Increase"
                        class="w-12 h-12 rounded-[12px] border border-[#E8EEEB] bg-[#F8FAF9] text-[#17211D] font-bold text-[18px] flex items-center justify-center"
                      >
                        +
                      </button>
                    </div>
                  }

                  @if (q.type === 'select') {
                    <select
                      [value]="getTextAnswer(q.id)"
                      (change)="onSelectAnswer(q.id, $event)"
                      class="w-full h-[52px] px-3.5 rounded-[12px] bg-white border border-[#E1E9E5] text-[14px]"
                    >
                      <option value="">Select an option</option>
                      @for (opt of q.options ?? []; track opt) {
                        <option [value]="opt">{{ opt }}</option>
                      }
                    </select>
                  }

                  @if (q.type === 'single') {
                    <div class="flex flex-wrap gap-2">
                      @for (opt of q.options ?? []; track opt) {
                        <button
                          type="button"
                          (click)="setAnswer(q.id, opt)"
                          class="min-h-[44px] px-4 rounded-[12px] border text-[13px] font-semibold transition-colors"
                          [class]="
                            getAnswer(q.id) === opt
                              ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                              : 'bg-white border-[#E8EEEB] text-[#17211D]'
                          "
                        >
                          {{ opt }}
                        </button>
                      }
                    </div>
                  }

                  @if (q.type === 'multi') {
                    <div class="flex flex-wrap gap-2">
                      @for (opt of q.options ?? []; track opt) {
                        <button
                          type="button"
                          (click)="toggleMultiAnswer(q.id, opt)"
                          class="min-h-[44px] px-4 rounded-[12px] border text-[13px] font-semibold transition-colors inline-flex items-center gap-1.5"
                          [class]="
                            isMultiSelected(q.id, opt)
                              ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                              : 'bg-white border-[#E8EEEB] text-[#17211D]'
                          "
                        >
                          @if (isMultiSelected(q.id, opt)) {
                            <mat-icon class="!text-[16px] !w-4 !h-4">check</mat-icon>
                          }
                          <span>{{ opt }}</span>
                        </button>
                      }
                    </div>
                  }

                  @if (q.type === 'boolean') {
                    <div class="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        (click)="setAnswer(q.id, true)"
                        class="h-[48px] rounded-[12px] border text-[14px] font-semibold transition-colors"
                        [class]="
                          getAnswer(q.id) === true
                            ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                            : 'bg-white border-[#E8EEEB] text-[#17211D]'
                        "
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        (click)="setAnswer(q.id, false)"
                        class="h-[48px] rounded-[12px] border text-[14px] font-semibold transition-colors"
                        [class]="
                          getAnswer(q.id) === false
                            ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                            : 'bg-white border-[#E8EEEB] text-[#17211D]'
                        "
                      >
                        No
                      </button>
                    </div>
                  }
                </div>
              }
            </div>
          </section>
        }

        <!-- SCREEN 14: Step 3 — Additional Details -->
        @if (step() === 3) {
          <section class="space-y-5">
            <div>
              <h1 class="text-[24px] font-bold text-[#17211D]">Additional details</h1>
              <p class="text-[14px] text-[#75827C] mt-1">
                Share notes or photos to help professionals estimate accurately.
              </p>
            </div>

            <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-4">
              <div>
                <label for="booking-notes" class="block text-[13px] font-semibold text-[#17211D] mb-1.5">
                  Describe what needs attention
                </label>
                <textarea
                  id="booking-notes"
                  rows="4"
                  [value]="draft().additionalDetails"
                  (input)="onAdditionalDetails($event)"
                  placeholder="e.g. Please focus on kitchen surfaces, balcony glass, or delicate fabric notes."
                  class="w-full p-3.5 rounded-[12px] bg-[#F8FAF9] border border-[#E1E9E5] focus:bg-white focus:border-[#087F5B] focus:outline-none text-[14px]"
                ></textarea>
              </div>

              <div>
                <label for="booking-instructions" class="block text-[13px] font-semibold text-[#17211D] mb-1.5">
                  Special instructions (optional)
                </label>
                <input
                  id="booking-instructions"
                  type="text"
                  [value]="draft().specialInstructions"
                  (input)="onSpecialInstructions($event)"
                  placeholder="e.g. Pet-friendly products only, call on arrival"
                  class="w-full h-[52px] px-3.5 rounded-[12px] bg-[#F8FAF9] border border-[#E1E9E5] focus:bg-white focus:border-[#087F5B] focus:outline-none text-[14px]"
                />
              </div>
            </div>

            <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-3">
              <div class="flex items-center justify-between">
                <div>
                  <p class="text-[15px] font-semibold text-[#17211D]">Upload photos (optional)</p>
                  <p class="text-[12px] text-[#75827C]">Show rooms, furniture, or items to be serviced.</p>
                </div>
                <label class="min-h-[44px] px-3.5 rounded-[12px] bg-[#E6F4EF] text-[#087F5B] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">photo_camera</mat-icon>
                  <span>Add photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    class="hidden"
                    (change)="onPhotoSelected($event)"
                  />
                </label>
              </div>

              @if (draft().photos.length > 0) {
                <div class="grid grid-cols-3 gap-2.5 pt-2">
                  @for (photo of draft().photos; track $index) {
                    <div class="relative aspect-square rounded-[12px] overflow-hidden border border-[#E8EEEB]">
                      <img
                        [src]="photo"
                        alt="Uploaded service reference"
                        referrerpolicy="no-referrer"
                        class="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        (click)="removePhoto($index)"
                        aria-label="Remove photo"
                        class="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/65 text-white flex items-center justify-center"
                      >
                        <mat-icon class="!text-[16px] !w-4 !h-4">close</mat-icon>
                      </button>
                    </div>
                  }
                </div>
              } @else {
                <button
                  type="button"
                  (click)="attachSamplePhoto()"
                  class="text-[12px] font-semibold text-[#087F5B] hover:underline"
                >
                  Attach sample room photo for preview
                </button>
              }
            </div>
          </section>
        }

        <!-- SCREEN 15: Step 4 — Select Location -->
        @if (step() === 4) {
          <section class="space-y-5">
            <div>
              <h1 class="text-[24px] font-bold text-[#17211D]">Service location</h1>
              <p class="text-[14px] text-[#75827C] mt-1">
                Choose a saved address or add a new service location.
              </p>
            </div>

            <div class="relative">
              <mat-icon class="!text-[20px] !w-5 !h-5 text-[#75827C] absolute left-3.5 top-4">
                search
              </mat-icon>
              <input
                type="text"
                [value]="addressSearch()"
                (input)="onAddressSearch($event)"
                placeholder="Filter saved addresses"
                class="w-full h-[52px] pl-11 pr-4 rounded-[12px] bg-white border border-[#E1E9E5] text-[14px]"
              />
            </div>

            <div class="space-y-2.5">
              @for (addr of filteredBookingAddresses(); track addr.id) {
                <button
                  type="button"
                  (click)="selectBookingAddress(addr.id)"
                  class="w-full text-left p-4 rounded-[16px] border transition-all flex items-start gap-3"
                  [class]="
                    draft().addressId === addr.id
                      ? 'bg-[#E6F4EF] border-[1.5px] border-[#087F5B]'
                      : 'bg-white border-[#E8EEEB]'
                  "
                >
                  <mat-icon class="!text-[20px] !w-5 !h-5 text-[#087F5B] mt-0.5">location_on</mat-icon>
                  <div class="flex-1 min-w-0">
                    <p class="text-[15px] font-semibold text-[#17211D]">
                      {{ addr.label }} · {{ addr.area }}
                    </p>
                    <p class="text-[13px] text-[#75827C] mt-0.5">{{ addr.street }}, {{ addr.city }}</p>
                    @if (addr.instructions) {
                      <p class="text-[12px] text-[#75827C] mt-1">{{ addr.instructions }}</p>
                    }
                  </div>
                  @if (draft().addressId === addr.id) {
                    <mat-icon class="text-[#087F5B]">check_circle</mat-icon>
                  }
                </button>
              }
            </div>

            <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-3">
              <button
                type="button"
                (click)="showNewAddrForm.set(!showNewAddrForm())"
                class="w-full min-h-[44px] flex items-center justify-between text-[14px] font-semibold text-[#087F5B]"
              >
                <span class="inline-flex items-center gap-2">
                  <mat-icon class="!text-[20px] !w-5 !h-5">add_location_alt</mat-icon>
                  <span>Add new address</span>
                </span>
                <mat-icon>{{ showNewAddrForm() ? 'expand_less' : 'expand_more' }}</mat-icon>
              </button>

              @if (showNewAddrForm()) {
                <form [formGroup]="newAddressForm" (ngSubmit)="saveNewBookingAddress()" class="space-y-3 pt-2 border-t border-[#E8EEEB]">
                  <input
                    type="text"
                    formControlName="street"
                    placeholder="Street & apartment number"
                    class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#E1E9E5] text-[14px]"
                  />
                  <div class="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      formControlName="area"
                      placeholder="Area (e.g. Ikoyi)"
                      class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#E1E9E5] text-[14px]"
                    />
                    <input
                      type="text"
                      formControlName="city"
                      placeholder="City"
                      class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#E1E9E5] text-[14px]"
                    />
                  </div>
                  <input
                    type="text"
                    formControlName="instructions"
                    placeholder="Gate or entry instructions"
                    class="w-full h-[48px] px-3.5 rounded-[12px] border border-[#E1E9E5] text-[14px]"
                  />
                  <button
                    type="submit"
                    class="w-full h-[46px] rounded-[12px] bg-[#E6F4EF] text-[#087F5B] text-[14px] font-semibold"
                  >
                    Save address
                  </button>
                </form>
              }
            </div>

            @if (isLaundryDraft() && draftPickupDelivery()) {
              <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <p class="text-[14px] font-semibold text-[#17211D]">
                      Return delivery recipient (optional)
                    </p>
                    <p class="text-[12px] text-[#75827C]">
                      Receiving by someone else? Specify their name and phone so our rider hands over to the right person.
                    </p>
                  </div>
                  <button
                    type="button"
                    (click)="toggleAlternateRecipientInFlow()"
                    class="min-h-[38px] px-3 rounded-[10px] border text-[12px] font-semibold shrink-0 transition-colors"
                    [class]="
                      showAlternateRecipientInFlow()
                        ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                        : 'bg-[#F8FAF9] border-[#E8EEEB] text-[#17211D]'
                    "
                  >
                    {{ showAlternateRecipientInFlow() ? 'Using alternate' : 'Someone else?' }}
                  </button>
                </div>

                @if (showAlternateRecipientInFlow()) {
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E8EEEB]">
                    <div>
                      <label for="flow-rec-name" class="block text-[11px] font-semibold text-[#75827C] mb-1">
                        Recipient full name
                      </label>
                      <input
                        id="flow-rec-name"
                        type="text"
                        [value]="draft().deliveryRecipient?.fullName ?? ''"
                        (input)="onFlowRecipientField('fullName', $event)"
                        placeholder="e.g. Chidinma Adeyemi"
                        class="w-full h-[46px] px-3.5 rounded-[12px] bg-[#F8FAF9] border border-[#E1E9E5] focus:bg-white focus:border-[#087F5B] focus:outline-none text-[13px]"
                      />
                    </div>
                    <div>
                      <label for="flow-rec-phone" class="block text-[11px] font-semibold text-[#75827C] mb-1">
                        Recipient phone number
                      </label>
                      <input
                        id="flow-rec-phone"
                        type="tel"
                        [value]="draft().deliveryRecipient?.phone ?? ''"
                        (input)="onFlowRecipientField('phone', $event)"
                        placeholder="+234 80..."
                        class="w-full h-[46px] px-3.5 rounded-[12px] bg-[#F8FAF9] border border-[#E1E9E5] focus:bg-white focus:border-[#087F5B] focus:outline-none text-[13px]"
                      />
                    </div>
                  </div>
                }
              </div>
            }
          </section>
        }

        <!-- SCREEN 16: Step 5 — Schedule Service -->
        @if (step() === 5) {
          <section class="space-y-5">
            <div>
              <h1 class="text-[24px] font-bold text-[#17211D]">When should we come?</h1>
              <p class="text-[14px] text-[#75827C] mt-1">
                Pick an available date and arrival window.
              </p>
            </div>

            <div class="space-y-2.5">
              <p class="text-[13px] font-semibold text-[#17211D]">Select date</p>
              <div class="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
                @for (day of calendarDays; track day.iso) {
                  <button
                    type="button"
                    (click)="selectDate(day.iso)"
                    class="min-w-[68px] py-3 px-2.5 rounded-[14px] border flex flex-col items-center gap-1 transition-all shrink-0"
                    [class]="
                      draft().scheduledDate === day.iso
                        ? 'bg-[#087F5B] border-[#087F5B] text-white'
                        : 'bg-white border-[#E8EEEB] text-[#17211D]'
                    "
                  >
                    <span class="text-[11px] font-medium opacity-80">{{ day.weekday }}</span>
                    <span class="text-[18px] font-bold tabular-nums">{{ day.dayNum }}</span>
                    <span class="text-[11px] opacity-80">{{ day.monthLabel }}</span>
                  </button>
                }
              </div>
            </div>

            <div class="space-y-2.5">
              <p class="text-[13px] font-semibold text-[#17211D]">Available time slots</p>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                @for (slot of timeSlots(); track slot.label) {
                  <button
                    type="button"
                    [disabled]="!slot.available"
                    (click)="selectSlot(slot.label)"
                    class="h-[52px] px-3 rounded-[12px] border text-[14px] font-semibold tabular-nums transition-all"
                    [class]="slotButtonClass(slot)"
                  >
                    {{ slot.label }}
                    @if (!slot.available) {
                      <span class="block text-[11px] font-normal">Unavailable</span>
                    }
                  </button>
                }
              </div>
            </div>

            <button
              type="button"
              (click)="toggleFlexible()"
              class="w-full p-4 rounded-[16px] bg-white border border-[#E8EEEB] flex items-center justify-between gap-3"
            >
              <div class="text-left">
                <p class="text-[15px] font-semibold text-[#17211D]">I have a flexible schedule</p>
                <p class="text-[12px] text-[#75827C]">
                  Allow professionals to propose nearby arrival times if needed.
                </p>
              </div>
              <mat-icon [class]="draft().flexibleSchedule ? 'text-[#087F5B]' : 'text-[#A0AAA5]'">
                {{ draft().flexibleSchedule ? 'check_box' : 'check_box_outline_blank' }}
              </mat-icon>
            </button>
          </section>
        }

        <!-- SCREEN 17: Step 6 — Set Your Budget -->
        @if (step() === 6) {
          <section class="space-y-5">
            <div>
              <h1 class="text-[26px] font-bold text-[#17211D]">What is your budget?</h1>
              <p class="text-[14px] text-[#75827C] mt-1.5 leading-relaxed">
                Tell professionals what you are willing to pay. They can accept or send you a different offer.
              </p>
            </div>

            <div class="bg-white border border-[#E8EEEB] rounded-[20px] p-5 space-y-4">
              <label for="budget-input" class="block text-[12px] font-semibold text-[#75827C]">
                Proposed budget (NGN)
              </label>

              <div class="flex items-center gap-3 border-b-2 border-[#087F5B] pb-2">
                <span class="text-[24px] font-bold text-[#75827C]">₦</span>
                <input
                  id="budget-input"
                  type="number"
                  min="3000"
                  step="500"
                  [value]="draft().budgetAmount ?? ''"
                  (input)="onBudgetInput($event)"
                  placeholder="18000"
                  class="w-full text-[32px] font-extrabold text-[#17211D] tabular-nums bg-transparent focus:outline-none"
                />
              </div>

              @if (selectedService().budgetGuidance; as guide) {
                <div class="space-y-2.5 pt-1">
                  <p class="text-[13px] text-[#75827C] tabular-nums">
                    Typical marketplace requests range from
                    <span class="font-semibold text-[#17211D]">
                      {{ store.formatNgn(guide.min) }} – {{ store.formatNgn(guide.max) }}
                    </span>
                  </p>
                  <div class="flex flex-wrap gap-2">
                    @for (preset of budgetPresets(); track preset) {
                      <button
                        type="button"
                        (click)="setBudget(preset)"
                        class="h-9 px-3.5 rounded-full border text-[13px] font-semibold tabular-nums transition-colors"
                        [class]="
                          draft().budgetAmount === preset
                            ? 'bg-[#E6F4EF] border-[#087F5B] text-[#087F5B]'
                            : 'bg-[#F8FAF9] border-[#E8EEEB] text-[#17211D]'
                        "
                      >
                        {{ store.formatNgn(preset) }}
                      </button>
                    }
                  </div>
                </div>
              }
            </div>

            <div class="p-4 rounded-[16px] bg-[#EAF3FD] text-[#2877C7] flex items-start gap-3">
              <mat-icon class="!text-[20px] !w-5 !h-5 shrink-0 mt-0.5">info_outline</mat-icon>
              <p class="text-[13px] text-[#17211D] leading-relaxed">
                You will not be charged right now. You only pay after comparing offers and confirming a professional.
              </p>
            </div>

            @if (isLaundryDraft()) {
              <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 flex items-center justify-between gap-3">
                <div class="flex items-start gap-2.5">
                  <mat-icon class="text-[#087F5B] mt-0.5">local_shipping</mat-icon>
                  <div>
                    <p class="text-[14px] font-semibold text-[#17211D]">Pickup & delivery</p>
                    <p class="text-[12px] text-[#75827C]">
                      Pickup {{ store.formatNgn(defaultPickupFee) }} · Delivery {{ store.formatNgn(defaultDeliveryFee) }}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  (click)="toggleDraftPickupDelivery()"
                  class="min-h-[40px] px-3.5 rounded-[12px] text-[13px] font-semibold shrink-0 transition-colors"
                  [class]="
                    draftPickupDelivery()
                      ? 'bg-[#E6F4EF] text-[#087F5B] border border-[#087F5B]'
                      : 'bg-[#F8FAF9] text-[#17211D] border border-[#E8EEEB]'
                  "
                >
                  {{ draftPickupDelivery() ? 'Included' : 'Drop-off' }}
                </button>
              </div>
            }

            <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-2 text-[13px]">
              <p class="text-[13px] font-semibold text-[#17211D]">Estimated fee breakdown</p>
              <div class="flex justify-between">
                <span class="text-[#75827C]">Service fee (budget)</span>
                <span class="font-semibold text-[#17211D] tabular-nums">{{ store.formatNgn(draftBudgetValue()) }}</span>
              </div>
              @if (isLaundryDraft()) {
                <div class="flex justify-between">
                  <span class="text-[#75827C]">Pickup fee</span>
                  <span class="font-semibold text-[#17211D] tabular-nums">{{ store.formatNgn(estimatedPickupFee()) }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-[#75827C]">Delivery fee</span>
                  <span class="font-semibold text-[#17211D] tabular-nums">{{ store.formatNgn(estimatedDeliveryFee()) }}</span>
                </div>
              }
              <div class="flex justify-between">
                <span class="text-[#75827C]">Platform charge</span>
                <span class="font-semibold text-[#17211D] tabular-nums">{{ store.formatNgn(estimatedPlatformFee()) }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-[#75827C]">No-show fee policy</span>
                <span class="font-medium text-[#75827C] tabular-nums">{{ store.formatNgn(defaultNoShowFee) }} if unavailable</span>
              </div>
              <div class="pt-2 border-t border-[#E8EEEB] flex justify-between text-[14px] font-bold">
                <span class="text-[#17211D]">Estimated total</span>
                <span class="text-[#087F5B] tabular-nums">{{ store.formatNgn(estimatedTotal()) }}</span>
              </div>
            </div>
          </section>
        }

        <!-- SCREEN 18: Step 7 — Review Request -->
        @if (step() === 7) {
          <section class="space-y-4">
            <div>
              <h1 class="text-[24px] font-bold text-[#17211D]">Review & book</h1>
              <p class="text-[14px] text-[#75827C] mt-1">
                Verify your details, fees, and no-show policy before booking.
              </p>
            </div>

            <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 flex items-start justify-between gap-3">
              <div>
                <p class="text-[12px] font-semibold text-[#75827C]">Service</p>
                <p class="text-[16px] font-semibold text-[#17211D] mt-0.5">{{ selectedService().name }}</p>
              </div>
              <button type="button" (click)="step.set(1)" class="min-h-[40px] px-2 text-[13px] font-semibold text-[#087F5B]">
                Edit
              </button>
            </div>

            <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 flex items-center justify-between gap-3">
              <div>
                <p class="text-[12px] font-semibold text-[#75827C]">Booking type</p>
                <p class="text-[15px] font-semibold text-[#17211D] mt-0.5 inline-flex items-center gap-1.5">
                  @if (draft().bookingMode === 'instant') {
                    <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-[#C78316]">bolt</mat-icon>
                    <span>Instant Service · Priority</span>
                  } @else {
                    <mat-icon class="!text-[17px] !w-[17px] !h-[17px] text-[#087F5B]">calendar_today</mat-icon>
                    <span>Book · Standard schedule</span>
                  }
                </p>
              </div>
              <button
                type="button"
                (click)="setBookingMode(draft().bookingMode === 'instant' ? 'book' : 'instant')"
                class="min-h-[40px] px-3 rounded-[10px] bg-[#F8FAF9] border border-[#E8EEEB] text-[12px] font-semibold text-[#087F5B] hover:border-[#087F5B] whitespace-nowrap"
              >
                {{ draft().bookingMode === 'instant' ? 'Use Book' : 'Make Instant' }}
              </button>
            </div>

            <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-2">
              <div class="flex items-center justify-between">
                <p class="text-[12px] font-semibold text-[#75827C]">Requirements</p>
                <button type="button" (click)="step.set(2)" class="min-h-[40px] px-2 text-[13px] font-semibold text-[#087F5B]">
                  Edit
                </button>
              </div>
              @for (item of requirementSummary(); track item.label) {
                <div class="flex items-center justify-between gap-3 text-[13px] py-1 border-b border-[#E8EEEB] last:border-0">
                  <span class="text-[#75827C]">{{ item.label }}</span>
                  <span class="font-semibold text-[#17211D] text-right">{{ item.value }}</span>
                </div>
              }
            </div>

            @if (draft().additionalDetails || draft().specialInstructions || draft().photos.length) {
              <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-2">
                <div class="flex items-center justify-between">
                  <p class="text-[12px] font-semibold text-[#75827C]">Notes & photos</p>
                  <button type="button" (click)="step.set(3)" class="min-h-[40px] px-2 text-[13px] font-semibold text-[#087F5B]">
                    Edit
                  </button>
                </div>
                @if (draft().additionalDetails) {
                  <p class="text-[14px] text-[#17211D]">{{ draft().additionalDetails }}</p>
                }
                @if (draft().specialInstructions) {
                  <p class="text-[13px] text-[#75827C]">Instructions: {{ draft().specialInstructions }}</p>
                }
                @if (draft().photos.length) {
                  <p class="text-[12px] text-[#087F5B] font-semibold">{{ draft().photos.length }} photo(s) attached</p>
                }
              </div>
            }

            <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 flex items-start justify-between gap-3">
              <div>
                <p class="text-[12px] font-semibold text-[#75827C]">Location</p>
                <p class="text-[15px] font-semibold text-[#17211D] mt-0.5">
                  {{ selectedAddress().label }} · {{ selectedAddress().area }}
                </p>
                <p class="text-[13px] text-[#75827C]">{{ selectedAddress().street }}</p>
                @if (draft().deliveryRecipient; as rec) {
                  @if (rec.fullName && rec.phone) {
                    <p class="text-[12px] text-[#087F5B] font-semibold mt-1">
                      Return recipient: {{ rec.fullName }} · {{ rec.phone }}
                    </p>
                  }
                }
              </div>
              <button type="button" (click)="step.set(4)" class="min-h-[40px] px-2 text-[13px] font-semibold text-[#087F5B]">
                Edit
              </button>
            </div>

            <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 flex items-start justify-between gap-3">
              <div>
                <p class="text-[12px] font-semibold text-[#75827C]">Schedule</p>
                <p class="text-[15px] font-semibold text-[#17211D] mt-0.5 tabular-nums">
                  {{ draft().scheduledDate }} · {{ draft().scheduledSlot }}
                </p>
                @if (draft().flexibleSchedule) {
                  <p class="text-[12px] text-[#087F5B]">Flexible timing enabled</p>
                }
              </div>
              <button type="button" (click)="step.set(5)" class="min-h-[40px] px-2 text-[13px] font-semibold text-[#087F5B]">
                Edit
              </button>
            </div>

            <!-- Estimated Fee Breakdown & No-Show Fee Policy -->
            <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-4 space-y-2.5">
              <div class="flex items-center justify-between">
                <p class="text-[13px] font-semibold text-[#17211D]">Estimated fees & no-show policy</p>
                <button type="button" (click)="step.set(6)" class="min-h-[36px] px-2 text-[13px] font-semibold text-[#087F5B]">
                  Edit budget
                </button>
              </div>
              <div class="space-y-1.5 text-[13px]">
                <div class="flex justify-between">
                  <span class="text-[#75827C]">Service fee (proposed budget)</span>
                  <span class="font-semibold text-[#17211D] tabular-nums">
                    {{ store.formatNgn(draftBudgetValue()) }}
                  </span>
                </div>
                @if (isLaundryDraft()) {
                  <div class="flex justify-between">
                    <span class="text-[#75827C]">Pickup fee</span>
                    <span class="font-semibold text-[#17211D] tabular-nums">
                      {{ store.formatNgn(estimatedPickupFee()) }}
                    </span>
                  </div>
                  <div class="flex justify-between">
                    <span class="text-[#75827C]">Delivery fee</span>
                    <span class="font-semibold text-[#17211D] tabular-nums">
                      {{ store.formatNgn(estimatedDeliveryFee()) }}
                    </span>
                  </div>
                }
                <div class="flex justify-between">
                  <span class="text-[#75827C]">Platform charge (platform fee)</span>
                  <span class="font-semibold text-[#17211D] tabular-nums">
                    {{ store.formatNgn(estimatedPlatformFee()) }}
                  </span>
                </div>
                <div class="flex justify-between">
                  <span class="text-[#75827C]">No-show fee (if unavailable)</span>
                  <span class="font-semibold text-[#C78316] tabular-nums">
                    {{ store.formatNgn(defaultNoShowFee) }}
                  </span>
                </div>
              </div>
              <div class="pt-2 border-t border-[#E8EEEB] flex items-center justify-between">
                <span class="text-[14px] font-bold text-[#17211D]">Estimated total payable</span>
                <span class="text-[18px] font-extrabold text-[#087F5B] tabular-nums">
                  {{ store.formatNgn(estimatedTotal()) }}
                </span>
              </div>
            </div>
          </section>
        }

        <!-- SCREEN 19: Request Submitted -->
        @if (step() === 8 && submittedRequest(); as req) {
          <section class="min-h-[70vh] flex flex-col items-center justify-center text-center space-y-6 py-8">
            <div class="w-20 h-20 rounded-full bg-[#E9F7EF] text-[#16834A] flex items-center justify-center">
              <mat-icon class="!text-[42px] !w-10 !h-10">check_circle</mat-icon>
            </div>

            <div class="space-y-2 max-w-sm">
              <p class="text-[13px] font-semibold text-[#087F5B] tabular-nums">
                Reference {{ req.reference }}
                @if (req.bookingMode === 'instant') {
                  <span class="text-[#C78316]"> · Instant Service</span>
                }
              </p>
              <h1 class="text-[26px] font-bold text-[#17211D]">
                {{ req.bookingMode === 'instant' ? 'Your priority request is live.' : 'Your request is live.' }}
              </h1>
              <p class="text-[15px] text-[#75827C] leading-relaxed">
                {{
                  req.bookingMode === 'instant'
                    ? 'Verified professionals are reviewing your Instant Service request for priority dispatch.'
                    : 'Professionals can now review your request and send you offers.'
                }}
              </p>
            </div>

            <div class="w-full max-w-sm space-y-3 pt-2">
              <button
                type="button"
                (click)="viewSubmittedRequest()"
                class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold transition-colors"
              >
                View request & offers
              </button>
              <button
                type="button"
                (click)="exitFlow()"
                class="w-full h-[52px] rounded-[14px] bg-white border border-[#DCE8E2] text-[#087F5B] text-[15px] font-semibold"
              >
                Back to home
              </button>
            </div>
          </section>
        }
      </main>

      <!-- Sticky Bottom Primary CTA for steps 1..7 -->
      @if (step() <= 7) {
        <div class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E8EEEB] px-5 py-3.5 pb-safe">
          <div class="max-w-3xl mx-auto">
            @if (step() < 7) {
              <button
                type="button"
                (click)="nextStep()"
                class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold transition-colors"
              >
                Continue
              </button>
            } @else {
              <button
                type="button"
                (click)="submitRequest()"
                class="w-full h-[52px] rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white text-[15px] font-semibold transition-colors"
              >
                Book & submit request
              </button>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class BookingFlowPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly step = signal<number>(1);
  readonly addressSearch = signal('');
  readonly showNewAddrForm = signal(false);
  readonly showAlternateRecipientInFlow = signal(false);
  readonly submittedRequest = signal<ServiceRequest | null>(null);

  readonly defaultPickupFee = DEFAULT_PICKUP_FEE;
  readonly defaultDeliveryFee = DEFAULT_DELIVERY_FEE;
  readonly defaultNoShowFee = DEFAULT_NO_SHOW_FEE;

  readonly draft = this.store.bookingDraft;

  readonly calendarDays: CalendarDayOption[] = this.buildCalendarDays();

  readonly newAddressForm = new FormGroup({
    street: new FormControl('', [Validators.required]),
    area: new FormControl('', [Validators.required]),
    city: new FormControl('Lagos', [Validators.required]),
    instructions: new FormControl(''),
  });

  readonly selectedService = computed(
    () => this.store.getService(this.draft().serviceId) ?? this.store.services()[0],
  );

  readonly isLaundryDraft = computed(() =>
    this.store.isLaundryCategory(this.selectedService().categoryId),
  );

  readonly draftPickupDelivery = computed(() => {
    const val = this.draft().answers['pickupDelivery'];
    if (typeof val === 'boolean') return val;
    return this.isLaundryDraft();
  });

  readonly draftBudgetValue = computed(() => this.draft().budgetAmount ?? 15000);
  readonly estimatedPickupFee = computed(() =>
    this.isLaundryDraft() && this.draftPickupDelivery() ? DEFAULT_PICKUP_FEE : 0,
  );
  readonly estimatedDeliveryFee = computed(() =>
    this.isLaundryDraft() && this.draftPickupDelivery() ? DEFAULT_DELIVERY_FEE : 0,
  );
  readonly estimatedPlatformFee = computed(() =>
    this.store.estimatePlatformFee(this.draftBudgetValue()),
  );
  readonly estimatedTotal = computed(
    () =>
      this.draftBudgetValue() +
      this.estimatedPickupFee() +
      this.estimatedDeliveryFee() +
      this.estimatedPlatformFee(),
  );

  readonly preselectedProvider = computed(() => {
    const id = this.draft().preselectedProviderId;
    return id ? this.store.getProvider(id) : undefined;
  });

  readonly servicesInSelectedCategory = computed(() =>
    this.store.services().filter((s) => s.categoryId === this.draft().categoryId),
  );

  readonly visibleQuestions = computed(() => {
    const answers = this.draft().answers;
    return this.selectedService().questions.filter((q) => {
      if (!q.dependsOn) return true;
      return answers[q.dependsOn.questionId] === q.dependsOn.value;
    });
  });

  readonly filteredBookingAddresses = computed(() => {
    const q = this.addressSearch().toLowerCase().trim();
    const list = this.store.addresses();
    if (!q) return list;
    return list.filter(
      (a) =>
        a.area.toLowerCase().includes(q) ||
        a.street.toLowerCase().includes(q) ||
        a.label.toLowerCase().includes(q),
    );
  });

  readonly selectedAddress = computed(
    () =>
      this.store.addresses().find((a) => a.id === this.draft().addressId) ??
      this.store.activeAddress(),
  );

  readonly timeSlots = computed<TimeSlotOption[]>(() => {
    const isSunday = this.draft().scheduledDate.endsWith('22');
    return [
      {label: '08:00 AM', available: !isSunday},
      {label: '10:00 AM', available: true},
      {label: '12:00 PM', available: true},
      {label: '02:00 PM', available: true},
      {label: '04:00 PM', available: false},
      {label: '06:00 PM', available: true},
    ];
  });

  readonly budgetPresets = computed(() => {
    const guide = this.selectedService().budgetGuidance;
    if (!guide) return [];
    const mid = Math.round((guide.min + guide.max) / 2 / 500) * 500;
    return [guide.min, mid, guide.max];
  });

  readonly stepTitle = computed(() => {
    switch (this.step()) {
      case 1:
        return 'Select service';
      case 2:
        return 'Service requirements';
      case 3:
        return 'Additional details';
      case 4:
        return 'Select location';
      case 5:
        return 'Schedule service';
      case 6:
        return 'Set your budget';
      default:
        return 'Review request';
    }
  });

  readonly requirementSummary = computed(() => {
    const answers = this.draft().answers;
    const items: {label: string; value: string}[] = [];
    for (const q of this.visibleQuestions()) {
      const val = answers[q.id];
      if (val === undefined || val === '' || (Array.isArray(val) && val.length === 0)) {
        continue;
      }
      const display =
        typeof val === 'boolean'
          ? val
            ? 'Yes'
            : 'No'
          : Array.isArray(val)
            ? val.join(', ')
            : String(val);
      items.push({label: q.label, value: display});
    }
    if (items.length === 0) {
      items.push({label: 'Standard specifications', value: 'Default setup'});
    }
    return items;
  });

  constructor() {
    const stepParam = Number(this.route.snapshot.queryParamMap.get('step'));
    if (stepParam >= 1 && stepParam <= 7) {
      this.step.set(stepParam);
    }
  }

  private buildCalendarDays(): CalendarDayOption[] {
    const base = new Date(2026, 10, 21); // Nov 21, 2026
    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const result: CalendarDayOption[] = [];
    for (let i = 0; i < 10; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      result.push({
        iso: `${yyyy}-${mm}-${dd}`,
        weekday: weekdays[d.getDay()],
        dayNum: dd,
        monthLabel: months[d.getMonth()],
      });
    }
    return result;
  }

  selectCategory(categoryId: string): void {
    const firstService = this.store.services().find((s) => s.categoryId === categoryId);
    const answers: Record<string, string | number | boolean | string[]> = {};
    if (this.store.isLaundryCategory(categoryId)) {
      answers['pickupDelivery'] = true;
    }
    this.store.updateBookingDraft({
      categoryId,
      serviceId: firstService?.id ?? this.draft().serviceId,
      answers,
      budgetAmount: firstService?.budgetGuidance?.min ?? firstService?.startingPrice ?? 15000,
    });
  }

  selectService(serviceId: string): void {
    const srv = this.store.getService(serviceId);
    const resolvedCategory = srv?.categoryId ?? this.draft().categoryId;
    const answers: Record<string, string | number | boolean | string[]> = {};
    if (this.store.isLaundryCategory(resolvedCategory)) {
      answers['pickupDelivery'] = true;
    }
    this.store.updateBookingDraft({
      serviceId,
      categoryId: resolvedCategory,
      answers,
      budgetAmount: srv?.budgetGuidance?.min ?? srv?.startingPrice ?? 15000,
    });
  }

  setBookingMode(mode: BookingMode): void {
    this.store.updateBookingDraft({bookingMode: mode});
  }

  toggleDraftPickupDelivery(): void {
    this.setAnswer('pickupDelivery', !this.draftPickupDelivery());
  }

  getAnswer(qId: string): string | number | boolean | string[] | undefined {
    return this.draft().answers[qId];
  }

  getTextAnswer(qId: string): string {
    const v = this.draft().answers[qId];
    return typeof v === 'string' ? v : '';
  }

  getNumberAnswer(qId: string, fallback: number): number {
    const v = this.draft().answers[qId];
    return typeof v === 'number' ? v : fallback;
  }

  setAnswer(qId: string, val: string | number | boolean | string[]): void {
    this.store.updateBookingDraft({
      answers: {...this.draft().answers, [qId]: val},
    });
  }

  onTextAnswer(qId: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    this.setAnswer(qId, input.value);
  }

  onSelectAnswer(qId: string, event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.setAnswer(qId, select.value);
  }

  onNumberInput(qId: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    const n = Number(input.value);
    if (!Number.isNaN(n)) this.setAnswer(qId, n);
  }

  stepNumberAnswer(qId: string, delta: number, min: number, max: number): void {
    const curr = this.getNumberAnswer(qId, min);
    const next = Math.min(max, Math.max(min, curr + delta));
    this.setAnswer(qId, next);
  }

  isMultiSelected(qId: string, opt: string): boolean {
    const curr = this.draft().answers[qId];
    return Array.isArray(curr) && curr.includes(opt);
  }

  toggleMultiAnswer(qId: string, opt: string): void {
    const curr = this.draft().answers[qId];
    const arr = Array.isArray(curr) ? [...curr] : [];
    const idx = arr.indexOf(opt);
    if (idx >= 0) {
      arr.splice(idx, 1);
    } else {
      arr.push(opt);
    }
    this.setAnswer(qId, arr);
  }

  onAdditionalDetails(event: Event): void {
    const el = event.target as HTMLTextAreaElement;
    this.store.updateBookingDraft({additionalDetails: el.value});
  }

  onSpecialInstructions(event: Event): void {
    const el = event.target as HTMLInputElement;
    this.store.updateBookingDraft({specialInstructions: el.value});
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = input.files;
    if (!files?.length) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          this.store.updateBookingDraft({
            photos: [...this.draft().photos, reader.result],
          });
        }
      };
      reader.readAsDataURL(file);
    });
  }

  attachSamplePhoto(): void {
    this.store.updateBookingDraft({
      photos: [...this.draft().photos, IMG_CLEANING],
    });
  }

  removePhoto(index: number): void {
    const next = this.draft().photos.filter((_, idx) => idx !== index);
    this.store.updateBookingDraft({photos: next});
  }

  onAddressSearch(event: Event): void {
    const el = event.target as HTMLInputElement;
    this.addressSearch.set(el.value);
  }

  selectBookingAddress(addressId: string): void {
    this.store.updateBookingDraft({addressId});
  }

  saveNewBookingAddress(): void {
    if (this.newAddressForm.invalid) return;
    const v = this.newAddressForm.getRawValue();
    const added = this.store.addAddress({
      label: 'Other',
      street: v.street ?? '',
      area: v.area ?? '',
      city: v.city ?? 'Lagos',
      instructions: v.instructions ?? '',
      isDefault: false,
    });
    this.store.updateBookingDraft({addressId: added.id});
    this.newAddressForm.reset({city: 'Lagos'});
    this.showNewAddrForm.set(false);
  }

  toggleAlternateRecipientInFlow(): void {
    const next = !this.showAlternateRecipientInFlow();
    this.showAlternateRecipientInFlow.set(next);
    if (!next) {
      this.store.updateBookingDraft({deliveryRecipient: undefined});
    } else if (!this.draft().deliveryRecipient) {
      this.store.updateBookingDraft({
        deliveryRecipient: {fullName: '', phone: ''},
      });
    }
  }

  onFlowRecipientField(field: 'fullName' | 'phone', event: Event): void {
    const el = event.target as HTMLInputElement;
    const prev = this.draft().deliveryRecipient ?? {fullName: '', phone: ''};
    this.store.updateBookingDraft({
      deliveryRecipient: {
        ...prev,
        [field]: el.value,
      },
    });
  }

  selectDate(iso: string): void {
    this.store.updateBookingDraft({scheduledDate: iso});
  }

  selectSlot(label: string): void {
    this.store.updateBookingDraft({scheduledSlot: label});
  }

  slotButtonClass(slot: TimeSlotOption): string {
    if (!slot.available) {
      return 'bg-[#F8FAF9] border-[#E8EEEB] text-[#A0AAA5] cursor-not-allowed';
    }
    return this.draft().scheduledSlot === slot.label
      ? 'bg-[#E6F4EF] border-[1.5px] border-[#087F5B] text-[#087F5B]'
      : 'bg-white border-[#E8EEEB] text-[#17211D]';
  }

  toggleFlexible(): void {
    this.store.updateBookingDraft({flexibleSchedule: !this.draft().flexibleSchedule});
  }

  onBudgetInput(event: Event): void {
    const el = event.target as HTMLInputElement;
    const n = Number(el.value);
    this.store.updateBookingDraft({budgetAmount: Number.isNaN(n) || n <= 0 ? null : n});
  }

  setBudget(amount: number): void {
    this.store.updateBookingDraft({budgetAmount: amount});
  }

  nextStep(): void {
    if (this.step() < 7) {
      this.step.update((s) => s + 1);
    }
  }

  goBack(): void {
    if (this.step() > 1) {
      this.step.update((s) => s - 1);
    } else {
      this.router.navigateByUrl('/');
    }
  }

  submitRequest(): void {
    const req = this.store.submitServiceRequest();
    this.submittedRequest.set(req);
    this.step.set(8);
  }

  viewSubmittedRequest(): void {
    const req = this.submittedRequest();
    if (!req) return;
    this.router.navigate(['/requests', req.id, 'offers']);
  }

  exitFlow(): void {
    this.router.navigateByUrl('/');
  }
}
