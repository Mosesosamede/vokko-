import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {computeSelectedItemQuantity, OrderSummaryLineItem} from '../../core/catalogue-variations';
import {ServiceOperation} from '../../core/customer-api.models';
import {BookingMode, LaundryGenderGroup, ServiceItem} from '../../core/models';
import {VokkoStore} from '../../core/vokko-store';
import {CategoryItemSelector} from '../../shared/category-item-selector';
import {coordsForArea, MapPin, VokkoMap} from '../../shared/vokko-map';

type RequestStep = 1 | 2 | 3 | 4 | 5 | 6;

@Component({
  selector: 'app-booking-flow-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatIconModule, RouterLink, VokkoMap, CategoryItemSelector],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-28">
      <!-- Compact Top Bar + Animated Step Progress -->
      <header class="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E6E6DF]">
        <div class="max-w-3xl mx-auto px-5 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            (click)="goBack()"
            aria-label="Go back"
            class="-ml-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#111113] hover:bg-[#FEF6D8]"
          >
            <mat-icon>arrow_back</mat-icon>
          </button>
          <div class="text-center min-w-0">
            <h1 class="text-[16px] font-bold text-[#111113] truncate">Request a service</h1>
            <p class="text-[11px] text-[#5E5E64] tabular-nums truncate">
              @if (activeStep() <= 5) {
                Step {{ activeStep() }} of 5 ·
              } @else {
                Ready to match ·
              }
              {{ draft().bookingMode === 'instant' ? 'Instant Service' : 'Quick request' }}
            </p>
          </div>
          <button
            type="button"
            (click)="toggleBookingMode()"
            class="min-h-[36px] px-3 rounded-full text-[12px] font-semibold border whitespace-nowrap"
            [class]="
              draft().bookingMode === 'instant'
                ? 'bg-[#FFF5DF] border-[#EED9A5] text-[#C78316]'
                : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#5E5E64] hover:text-[#111113]'
            "
          >
            {{ draft().bookingMode === 'instant' ? 'Instant' : 'Standard' }}
          </button>
        </div>
        <div class="max-w-3xl mx-auto px-5 pb-2.5">
          <div class="h-1.5 w-full bg-[#E6E6DF] rounded-full overflow-hidden">
            <div
              class="h-full bg-[#F5B800] rounded-full transition-all duration-300 ease-out"
              [style.width.%]="progressPercent()"
            ></div>
          </div>
        </div>
      </header>

      <main #flowContainer class="max-w-3xl mx-auto px-4 sm:px-5 pt-4 space-y-3">
        @if (preselectedProvider(); as prov) {
          <div class="p-3.5 rounded-[16px] bg-[#FEF6D8] border border-[#FDE68A] flex items-center gap-3">
            <div class="w-10 h-10 rounded-[10px] bg-white text-[#8A5E00] font-bold text-[13px] flex items-center justify-center shrink-0">
              {{ prov.initials }}
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-[13px] font-semibold text-[#6E4900] truncate">
                Direct request for {{ prov.name }}
              </p>
              <p class="text-[12px] text-[#111113] truncate">
                Your request goes directly to this provider.
              </p>
            </div>
          </div>
        }

        <!-- Map Visual Anchor -->
        <section>
          <app-vokko-map
            mode="pickup"
            [pickupPin]="pickupPin()"
            (areaSelected)="onMapAreaSelected($event)"
            containerClass="h-[176px] sm:h-[200px] rounded-[20px] shadow-[0_4px_16px_rgba(17,17,19,0.05)]"
          />
        </section>

        <!-- STEP 1: What service do you need? -->
        <section
          data-step-card="1"
          class="bg-white rounded-[20px] transition-all duration-300"
          [class]="
            activeStep() === 1
              ? 'border-[1.5px] border-[#F5B800]/45 shadow-[0_8px_26px_rgba(245,184,0,0.08)]'
              : 'border border-[#E6E6DF] shadow-[0_2px_8px_rgba(17,17,19,0.03)]'
          "
        >
          <button
            type="button"
            (click)="openStep(1)"
            [attr.aria-expanded]="activeStep() === 1"
            class="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left rounded-[20px]"
          >
            <div class="flex items-center gap-3 min-w-0">
              <span
                class="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-extrabold shrink-0 transition-colors"
                [class]="
                  isStepDone(1) && activeStep() !== 1
                    ? 'bg-[#F5B800] text-black'
                    : activeStep() === 1
                      ? 'bg-[#FEF6D8] text-[#8A5E00]'
                      : 'bg-[#F3F3EE] text-[#5E5E64]'
                "
              >
                @if (isStepDone(1) && activeStep() !== 1) {
                  <mat-icon class="!text-[16px] !w-4 !h-4">check</mat-icon>
                } @else {
                  1
                }
              </span>
              <div class="min-w-0">
                <p
                  class="text-[14px] font-bold truncate"
                  [class]="activeStep() === 1 ? 'text-[#111113] text-[15px]' : 'text-[#5E5E64] text-[12px]'"
                >
                  What service do you need?
                </p>
                @if (activeStep() !== 1) {
                  @if (isItemizedCategory()) {
                    <p class="text-[14px] font-bold text-[#111113] truncate tabular-nums">
                      {{ collapsedStep1Summary() }}
                    </p>
                  } @else if (selectedService(); as svc) {
                    <p class="text-[14px] font-bold text-[#111113] truncate">
                      {{ svc.name }}
                    </p>
                  }
                }
              </div>
            </div>

            <span class="text-[12px] font-semibold text-[#8A5E00] inline-flex items-center gap-1 shrink-0">
              @if (activeStep() === 1) {
                <span class="hidden sm:inline">{{ currentCategory()?.name }}</span>
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">expand_less</mat-icon>
              } @else {
                <span>Edit</span>
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">expand_more</mat-icon>
              }
            </span>
          </button>

          <div class="vokko-accordion" [class.is-open]="activeStep() === 1">
            <div class="vokko-accordion-inner">
              <div class="px-4 sm:px-5 pb-4 sm:pb-5 pt-1 space-y-3 border-t border-[#E6E6DF]/80">
                <!-- Category Selector -->
                <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pt-2 pb-0.5">
                  @for (cat of store.categories(); track cat.id) {
                    <button
                      type="button"
                      (click)="selectCategory(cat.id)"
                      class="min-h-[38px] px-3 rounded-[11px] border text-[12px] font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                      [class]="
                        draft().categoryId === cat.id
                          ? 'bg-[#F5B800] border-[#F5B800] text-black shadow-sm'
                          : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#111113] hover:border-[#FDE68A]'
                      "
                    >
                      <mat-icon class="!text-[16px] !w-4 !h-4">{{ cat.icon }}</mat-icon>
                      <span>{{ cat.name }}</span>
                    </button>
                  }
                </div>

                <!-- Services or itemized catalogue inside selected category -->
                @if (isItemizedCategory()) {
                  @if (genderChoice() !== null || laundryServiceLabel()) {
                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div class="min-w-0">
                        <h3 class="text-[15px] font-bold text-[#111113] truncate">
                          {{ activeLaundryHeaderTitle() }}
                        </h3>
                        <p class="text-[12px] text-[#5E5E64]">
                          @if (isSharedOnly()) {
                            Shared bedding &amp; duvet catalogue
                          } @else {
                            Select items &amp; quantities · {{ genderSelectionLabel() }}
                          }
                        </p>
                      </div>
                      @if (!isSharedOnly()) {
                        <button
                          type="button"
                          (click)="genderModalOpen.set(true)"
                          class="min-h-[36px] px-3 rounded-[10px] bg-white border border-[#E6E6DF] hover:border-[#F5B800] text-[12px] font-semibold text-[#8A5E00] inline-flex items-center gap-1 shrink-0"
                        >
                          <mat-icon class="!text-[15px] !w-[15px] !h-[15px]">swap_horiz</mat-icon>
                          <span>Change section</span>
                        </button>
                      }
                    </div>
                  }

                  <app-category-item-selector
                    [categoryName]="currentCategory()?.name ?? 'Laundry'"
                    [subcategories]="categorySubcategories()"
                    [items]="categoryServices()"
                    [selectedItems]="draftSelectedItems()"
                    [summary]="selectionSummary()"
                    [catalogueStatus]="store.catalogueStatus()"
                    [catalogueError]="store.catalogueError()"
                    [usingCache]="store.catalogueUsingCache()"
                    [isOffline]="store.isOffline()"
                    [preselectedServiceId]="draft().serviceId"
                    [initialSubcategoryId]="initialSubcategoryId()"
                    [searchProducts]="searchCategoryProducts"
                    [genderChoice]="genderChoice()"
                    [activeGenderTab]="activeGenderTab()"
                    [menCount]="menItemCount()"
                    [womenCount]="womenItemCount()"
                    [serviceOptionSlug]="laundryServiceOption()"
                    (activeGenderTabChange)="activeGenderTab.set($event)"
                    (itemQuantityChange)="onItemQuantityChange($event)"
                    (variationQuantityChange)="onVariationQuantityChange($event)"
                    (operationChange)="onItemOperationChange($event)"
                    (notesChange)="onItemNotesChange($event)"
                    (removeItem)="onRemoveDraftItem($event)"
                    (removeEntry)="onRemoveDraftEntry($event)"
                    (clearCategory)="onClearCategoryItems()"
                    (retryLoad)="retryCatalogueLoad()"
                    (productInspect)="store.loadProductDetails($event)"
                    (continueRequested)="completeItemizedStep1()"
                  />
                } @else {
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    @for (svc of categoryServices(); track svc.id) {
                      <button
                        type="button"
                        (click)="selectServiceAndAdvance(svc.id)"
                        class="min-h-[58px] px-3.5 py-2.5 rounded-[14px] border text-left flex items-center justify-between gap-2"
                        [class]="
                          draft().serviceId === svc.id
                            ? 'bg-[#FEF6D8]/85 border-[1.5px] border-[#F5B800]'
                            : 'bg-white border-[#E6E6DF] hover:border-[#F5B800]/60 hover:bg-[#FAFAF7]'
                        "
                      >
                        <div class="min-w-0">
                          <p class="text-[14px] font-bold text-[#111113] truncate">{{ svc.name }}</p>
                          <p class="text-[12px] text-[#5E5E64]">
                            {{ svc.unitLabel ? 'Per ' + svc.unitLabel + ' · ' : '' }}Priced on match
                          </p>
                        </div>
                        <mat-icon
                          class="!text-[19px] !w-[19px] !h-[19px] shrink-0"
                          [class]="draft().serviceId === svc.id ? 'text-[#8A5E00]' : 'text-[#E4DFC8]'"
                        >
                          {{ draft().serviceId === svc.id ? 'check_circle' : 'arrow_forward_ios' }}
                        </mat-icon>
                      </button>
                    }
                  </div>
                }
              </div>
            </div>
          </div>
        </section>

        <!-- STEP 2: Where should the service happen? -->
        @if (highestStep() >= 2) {
          <section
            data-step-card="2"
            class="vokko-pop-in bg-white rounded-[20px] transition-all duration-300"
            [class]="
              activeStep() === 2
                ? 'border-[1.5px] border-[#F5B800]/45 shadow-[0_8px_26px_rgba(245,184,0,0.08)]'
                : 'border border-[#E6E6DF] shadow-[0_2px_8px_rgba(17,17,19,0.03)]'
            "
          >
            <button
              type="button"
              (click)="openStep(2)"
              [attr.aria-expanded]="activeStep() === 2"
              class="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left rounded-[20px]"
            >
              <div class="flex items-center gap-3 min-w-0">
                <span
                  class="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-extrabold shrink-0 transition-colors"
                  [class]="
                    isStepDone(2) && activeStep() !== 2
                      ? 'bg-[#F5B800] text-black'
                      : activeStep() === 2
                        ? 'bg-[#FEF6D8] text-[#8A5E00]'
                        : 'bg-[#F3F3EE] text-[#5E5E64]'
                  "
                >
                  @if (isStepDone(2) && activeStep() !== 2) {
                    <mat-icon class="!text-[16px] !w-4 !h-4">check</mat-icon>
                  } @else {
                    2
                  }
                </span>
                <div class="min-w-0">
                  <p
                    class="font-bold truncate"
                    [class]="activeStep() === 2 ? 'text-[#111113] text-[15px]' : 'text-[#5E5E64] text-[12px]'"
                  >
                    {{ isPickupService() ? 'Where should we pick up?' : 'Where should the service happen?' }}
                  </p>
                  @if (activeStep() !== 2) {
                    <p class="text-[14px] font-bold text-[#111113] truncate">
                      @if (selectedAddress(); as addr) {
                        {{ addr.label }} · {{ addr.area }}
                      } @else {
                        Select service location
                      }
                    </p>
                  }
                </div>
              </div>

              <span class="text-[12px] font-semibold text-[#8A5E00] inline-flex items-center gap-1 shrink-0">
                @if (activeStep() === 2) {
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">expand_less</mat-icon>
                } @else {
                  <span>Edit</span>
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">expand_more</mat-icon>
                }
              </span>
            </button>

            <div class="vokko-accordion" [class.is-open]="activeStep() === 2">
              <div class="vokko-accordion-inner">
                <div class="px-4 sm:px-5 pb-4 sm:pb-5 pt-2 space-y-3 border-t border-[#E6E6DF]/80">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <p class="text-[12px] text-[#5E5E64]">Choose a saved address with pinned GPS coordinates</p>
                    <a
                      routerLink="/profile/addresses"
                      class="min-h-[34px] px-2.5 rounded-[9px] text-[12px] font-semibold text-[#8A5E00] hover:bg-[#FEF6D8] inline-flex items-center gap-1"
                    >
                      <mat-icon class="!text-[16px] !w-4 !h-4">add_location_alt</mat-icon>
                      <span>Manage addresses</span>
                    </a>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    @for (addr of store.addresses(); track addr.id) {
                      <button
                        type="button"
                        (click)="selectAddressAndAdvance(addr.id)"
                        class="p-3 rounded-[14px] border text-left flex items-start justify-between gap-2.5"
                        [class]="
                          draft().addressId === addr.id
                            ? 'bg-[#FEF6D8]/80 border-[1.5px] border-[#F5B800]'
                            : 'bg-white border-[#E6E6DF] hover:border-[#F5B800]/60 hover:bg-[#FAFAF7]'
                        "
                      >
                        <div class="flex items-start gap-2.5 min-w-0">
                          <mat-icon class="!text-[19px] !w-[19px] !h-[19px] text-[#8A5E00] mt-0.5 shrink-0">
                            location_on
                          </mat-icon>
                          <div class="min-w-0">
                            <p class="text-[13px] font-bold text-[#111113] truncate">
                              {{ addr.label }} · {{ addr.area }}
                            </p>
                            <p class="text-[12px] text-[#5E5E64] truncate">{{ addr.street }}</p>
                            @if (hasExactCoords(addr)) {
                              <p class="text-[11px] text-[#1A7F4B] font-medium mt-0.5">GPS pin verified</p>
                            } @else {
                              <p class="text-[11px] text-[#C78316] font-semibold mt-0.5">Needs GPS pin</p>
                            }
                          </div>
                        </div>
                        <mat-icon
                          class="!text-[18px] !w-[18px] !h-[18px] shrink-0 mt-0.5"
                          [class]="draft().addressId === addr.id ? 'text-[#8A5E00]' : 'text-[#E4DFC8]'"
                        >
                          {{ draft().addressId === addr.id ? 'check_circle' : 'arrow_forward_ios' }}
                        </mat-icon>
                      </button>
                    } @empty {
                      <div class="sm:col-span-2 p-3.5 rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF] text-[13px] text-[#5E5E64] flex items-center justify-between gap-3 flex-wrap">
                        <span>No saved addresses yet. Add a pinned address to continue.</span>
                        <a
                          routerLink="/location-setup"
                          class="text-[12px] font-semibold text-[#8A5E00] hover:underline"
                        >
                          Set location
                        </a>
                      </div>
                    }
                  </div>

                  @if (selectedAddress(); as addr) {
                    @if (!hasExactCoords(addr)) {
                      <div class="p-3 rounded-[12px] bg-[#FFF5DF] border border-[#EED9A5] flex items-start justify-between gap-3">
                        <p class="text-[12px] text-[#6E4900]">
                          This address is missing exact GPS coordinates. Pin it on the map before finding providers.
                        </p>
                        <a
                          routerLink="/profile/addresses"
                          class="text-[12px] font-bold text-[#8A5E00] hover:underline shrink-0"
                        >
                          Pin now
                        </a>
                      </div>
                    }
                  }

                  @if (isPickupService() && pickupEnabled() && store.addresses().length > 0) {
                    <div class="pt-3 border-t border-[#E6E6DF] space-y-1.5">
                      <label for="booking-return-addr" class="block text-[12px] font-semibold text-[#5E5E64]">
                        Return delivery address (kept separate from pickup)
                      </label>
                      <select
                        id="booking-return-addr"
                        [value]="draft().deliveryAddressId || draft().addressId"
                        (change)="onReturnAddressChange($event)"
                        class="w-full h-11 px-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px] text-[#111113]"
                      >
                        <option [value]="draft().addressId">Same as pickup address</option>
                        @for (addr of store.addresses(); track addr.id) {
                          @if (addr.id !== draft().addressId) {
                            <option [value]="addr.id">
                              {{ addr.label }} · {{ addr.street }} ({{ hasExactCoords(addr) ? 'GPS verified' : 'Needs pin' }})
                            </option>
                          }
                        }
                      </select>
                      <p class="text-[11px] text-[#5E5E64]">
                        Exact coordinates are preserved separately for pickup and return delivery.
                      </p>
                    </div>
                  }
                </div>
              </div>
            </div>
          </section>
        }

        <!-- STEP 3: What do you need done? -->
        @if (highestStep() >= 3) {
          <section
            data-step-card="3"
            class="vokko-pop-in bg-white rounded-[20px] transition-all duration-300"
            [class]="
              activeStep() === 3
                ? 'border-[1.5px] border-[#F5B800]/45 shadow-[0_8px_26px_rgba(245,184,0,0.08)]'
                : 'border border-[#E6E6DF] shadow-[0_2px_8px_rgba(17,17,19,0.03)]'
            "
          >
            <button
              type="button"
              (click)="openStep(3)"
              [attr.aria-expanded]="activeStep() === 3"
              class="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left rounded-[20px]"
            >
              <div class="flex items-center gap-3 min-w-0">
                <span
                  class="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-extrabold shrink-0 transition-colors"
                  [class]="
                    isStepDone(3) && activeStep() !== 3
                      ? 'bg-[#F5B800] text-black'
                      : activeStep() === 3
                        ? 'bg-[#FEF6D8] text-[#8A5E00]'
                        : 'bg-[#F3F3EE] text-[#5E5E64]'
                  "
                >
                  @if (isStepDone(3) && activeStep() !== 3) {
                    <mat-icon class="!text-[16px] !w-4 !h-4">check</mat-icon>
                  } @else {
                    3
                  }
                </span>
                <div class="min-w-0">
                  <p
                    class="font-bold truncate"
                    [class]="activeStep() === 3 ? 'text-[#111113] text-[15px]' : 'text-[#5E5E64] text-[12px]'"
                  >
                    What do you need done?
                  </p>
                  @if (activeStep() !== 3) {
                    <p class="text-[14px] font-bold text-[#111113] truncate">
                      {{ draft().additionalDetails.trim() || 'Standard service scope' }}
                    </p>
                  }
                </div>
              </div>

              <span class="text-[12px] font-semibold text-[#8A5E00] inline-flex items-center gap-1 shrink-0">
                @if (activeStep() === 3) {
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">expand_less</mat-icon>
                } @else {
                  <span>Edit</span>
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">expand_more</mat-icon>
                }
              </span>
            </button>

            <div class="vokko-accordion" [class.is-open]="activeStep() === 3">
              <div class="vokko-accordion-inner">
                <div class="px-4 sm:px-5 pb-4 sm:pb-5 pt-2 space-y-3 border-t border-[#E6E6DF]/80">
                  <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                    @for (chip of quickPrompts(); track chip) {
                      <button
                        type="button"
                        (click)="applyQuickPrompt(chip)"
                        class="min-h-[34px] px-3 rounded-[10px] border text-[12px] font-semibold whitespace-nowrap shrink-0"
                        [class]="
                          draft().additionalDetails === chip
                            ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                            : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#5E5E64] hover:text-[#111113]'
                        "
                      >
                        {{ chip }}
                      </button>
                    }
                  </div>

                  <label for="need-done" class="sr-only">Describe what you need done</label>
                  <textarea
                    id="need-done"
                    rows="2"
                    [value]="draft().additionalDetails"
                    (input)="onDetailsInput($event)"
                    placeholder="Briefly describe rooms, items, stains, or access instructions..."
                    class="w-full p-3 rounded-[14px] bg-[#FAFAF7] border border-[#DDDCD4] focus:bg-white focus:border-[#F5B800] focus:outline-none text-[14px] text-[#111113]"
                  ></textarea>

                  <!-- Optional Collapsible Details -->
                  <div>
                    <button
                      type="button"
                      (click)="showOptionalDetails.set(!showOptionalDetails())"
                      class="text-[12px] font-semibold text-[#8A5E00] inline-flex items-center gap-1"
                    >
                      <mat-icon class="!text-[16px] !w-4 !h-4">
                        {{ showOptionalDetails() ? 'expand_less' : 'tune' }}
                      </mat-icon>
                      <span>{{ showOptionalDetails() ? 'Hide optional preferences' : 'Optional preferences (pickup, extras)' }}</span>
                    </button>

                    @if (showOptionalDetails()) {
                      <div class="mt-2.5 pt-2.5 border-t border-[#E6E6DF] space-y-2.5">
                        @if (isPickupService()) {
                          <button
                            type="button"
                            (click)="togglePickupDeliveryOption()"
                            class="w-full p-3 rounded-[12px] border flex items-center justify-between text-left"
                            [class]="
                              pickupEnabled()
                                ? 'bg-[#FEF6D8]/70 border-[#F5B800]'
                                : 'bg-[#FAFAF7] border-[#E6E6DF]'
                            "
                          >
                            <div>
                              <p class="text-[13px] font-semibold text-[#111113]">Doorstep rider pickup & return</p>
                              <p class="text-[12px] text-[#5E5E64]">Include rider collection and return delivery</p>
                            </div>
                            <mat-icon [class]="pickupEnabled() ? 'text-[#8A5E00]' : 'text-[#919198]'">
                              {{ pickupEnabled() ? 'check_box' : 'check_box_outline_blank' }}
                            </mat-icon>
                          </button>
                        }

                        <div>
                          <label for="special-instr" class="block text-[12px] font-semibold text-[#5E5E64] mb-1">
                            Special instructions (optional)
                          </label>
                          <input
                            id="special-instr"
                            type="text"
                            [value]="draft().specialInstructions"
                            (input)="onInstructionsInput($event)"
                            placeholder="e.g. Call at the security gate"
                            class="w-full h-11 px-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px] text-[#111113]"
                          />
                        </div>
                      </div>
                    }
                  </div>

                  <button
                    type="button"
                    (click)="completeStep3()"
                    class="w-full h-11 rounded-[13px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <span>{{ draft().additionalDetails.trim() ? 'Done, next' : 'Continue' }}</span>
                    <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">arrow_forward</mat-icon>
                  </button>
                </div>
              </div>
            </div>
          </section>
        }

        <!-- STEP 4: When do you need this done? -->
        @if (highestStep() >= 4) {
          <section
            data-step-card="4"
            class="vokko-pop-in bg-white rounded-[20px] transition-all duration-300"
            [class]="
              activeStep() === 4
                ? 'border-[1.5px] border-[#F5B800]/45 shadow-[0_8px_26px_rgba(245,184,0,0.08)]'
                : 'border border-[#E6E6DF] shadow-[0_2px_8px_rgba(17,17,19,0.03)]'
            "
          >
            <button
              type="button"
              (click)="openStep(4)"
              [attr.aria-expanded]="activeStep() === 4"
              class="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left rounded-[20px]"
            >
              <div class="flex items-center gap-3 min-w-0">
                <span
                  class="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-extrabold shrink-0 transition-colors"
                  [class]="
                    isStepDone(4) && activeStep() !== 4
                      ? 'bg-[#F5B800] text-black'
                      : activeStep() === 4
                        ? 'bg-[#FEF6D8] text-[#8A5E00]'
                        : 'bg-[#F3F3EE] text-[#5E5E64]'
                  "
                >
                  @if (isStepDone(4) && activeStep() !== 4) {
                    <mat-icon class="!text-[16px] !w-4 !h-4">check</mat-icon>
                  } @else {
                    4
                  }
                </span>
                <div class="min-w-0">
                  <p
                    class="font-bold truncate"
                    [class]="activeStep() === 4 ? 'text-[#111113] text-[15px]' : 'text-[#5E5E64] text-[12px]'"
                  >
                    When do you need this done?
                  </p>
                  @if (activeStep() !== 4) {
                    <p class="text-[14px] font-bold text-[#111113] truncate tabular-nums">
                      {{ draft().scheduledDate }} · {{ draft().scheduledSlot }}
                    </p>
                  }
                </div>
              </div>

              <span class="text-[12px] font-semibold text-[#8A5E00] inline-flex items-center gap-1 shrink-0">
                @if (activeStep() === 4) {
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">expand_less</mat-icon>
                } @else {
                  <span>Edit</span>
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">expand_more</mat-icon>
                }
              </span>
            </button>

            <div class="vokko-accordion" [class.is-open]="activeStep() === 4">
              <div class="vokko-accordion-inner">
                <div class="px-4 sm:px-5 pb-4 sm:pb-5 pt-2 space-y-3 border-t border-[#E6E6DF]/80">
                  <div class="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      (click)="chooseTimingPreset('now')"
                      class="min-h-[48px] px-3 rounded-[13px] border text-[13px] font-semibold flex items-center justify-center gap-1.5"
                      [class]="
                        timingPreset() === 'now'
                          ? 'bg-[#FFF5DF] border-[#C78316] text-[#C78316]'
                          : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#111113] hover:border-[#C78316]/60'
                      "
                    >
                      <mat-icon class="!text-[16px] !w-4 !h-4">bolt</mat-icon>
                      <span>Now</span>
                    </button>
                    <button
                      type="button"
                      (click)="chooseTimingPreset('today')"
                      class="min-h-[48px] px-3 rounded-[13px] border text-[13px] font-semibold flex items-center justify-center"
                      [class]="
                        timingPreset() === 'today'
                          ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                          : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#111113] hover:border-[#F5B800]/60'
                      "
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      (click)="chooseTimingPreset('custom')"
                      class="min-h-[48px] px-3 rounded-[13px] border text-[13px] font-semibold flex items-center justify-center"
                      [class]="
                        timingPreset() === 'custom'
                          ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                          : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#111113] hover:border-[#F5B800]/60'
                      "
                    >
                      Schedule
                    </button>
                  </div>

                  @if (timingPreset() === 'custom') {
                    <div class="space-y-3 pt-1">
                      <div class="grid grid-cols-2 gap-2.5">
                        <div>
                          <label for="sched-date" class="block text-[12px] font-semibold text-[#5E5E64] mb-1">
                            Date
                          </label>
                          <input
                            id="sched-date"
                            type="date"
                            [min]="todayIso"
                            [value]="draft().scheduledDate"
                            (input)="onDateInput($event)"
                            class="w-full h-11 px-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px] text-[#111113] tabular-nums"
                          />
                        </div>
                        <div>
                          <label for="sched-slot" class="block text-[12px] font-semibold text-[#5E5E64] mb-1">
                            Time slot
                          </label>
                          <select
                            id="sched-slot"
                            [value]="draft().scheduledSlot"
                            (change)="onSlotChange($event)"
                            class="w-full h-11 px-3 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[13px] text-[#111113]"
                          >
                            <option value="09:00 AM">09:00 AM</option>
                            <option value="10:00 AM">10:00 AM</option>
                            <option value="12:00 PM">12:00 PM</option>
                            <option value="02:00 PM">02:00 PM</option>
                            <option value="04:00 PM">04:00 PM</option>
                          </select>
                        </div>
                      </div>
                      <p class="text-[11px] text-[#5E5E64]">
                        Preferred time windows are checked against provider availability during matching.
                      </p>
                      @if (scheduleError(); as err) {
                        <p class="text-[12px] font-semibold text-[#D64545]">{{ err }}</p>
                      }
                      <button
                        type="button"
                        (click)="confirmCustomSchedule()"
                        class="w-full h-11 rounded-[13px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold"
                      >
                        Confirm date & time
                      </button>
                    </div>
                  }
                </div>
              </div>
            </div>
          </section>
        }

        <!-- STEP 5: What is your budget? -->
        @if (highestStep() >= 5) {
          <section
            data-step-card="5"
            class="vokko-pop-in bg-white rounded-[20px] transition-all duration-300"
            [class]="
              activeStep() === 5
                ? 'border-[1.5px] border-[#F5B800]/45 shadow-[0_8px_26px_rgba(245,184,0,0.08)]'
                : 'border border-[#E6E6DF] shadow-[0_2px_8px_rgba(17,17,19,0.03)]'
            "
          >
            <button
              type="button"
              (click)="openStep(5)"
              [attr.aria-expanded]="activeStep() === 5"
              class="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left rounded-[20px]"
            >
              <div class="flex items-center gap-3 min-w-0">
                <span
                  class="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-extrabold shrink-0 transition-colors"
                  [class]="
                    isStepDone(5) && activeStep() !== 5
                      ? 'bg-[#F5B800] text-black'
                      : activeStep() === 5
                        ? 'bg-[#FEF6D8] text-[#8A5E00]'
                        : 'bg-[#F3F3EE] text-[#5E5E64]'
                  "
                >
                  @if (isStepDone(5) && activeStep() !== 5) {
                    <mat-icon class="!text-[16px] !w-4 !h-4">check</mat-icon>
                  } @else {
                    5
                  }
                </span>
                <div class="min-w-0">
                  <p
                    class="font-bold truncate"
                    [class]="activeStep() === 5 ? 'text-[#111113] text-[15px]' : 'text-[#5E5E64] text-[12px]'"
                  >
                    {{ isItemizedCategory() ? 'Pricing & order total' : 'What is your budget?' }}
                  </p>
                  @if (activeStep() !== 5) {
                    <p class="text-[14px] font-extrabold text-[#8A5E00] tabular-nums truncate">
                      {{ collapsedStep5Summary() }}
                    </p>
                  }
                </div>
              </div>

              <span class="text-[12px] font-semibold text-[#8A5E00] inline-flex items-center gap-1 shrink-0">
                @if (activeStep() === 5) {
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">expand_less</mat-icon>
                } @else {
                  <span>Edit</span>
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">expand_more</mat-icon>
                }
              </span>
            </button>

            <div class="vokko-accordion" [class.is-open]="activeStep() === 5">
              <div class="vokko-accordion-inner">
                <div class="px-4 sm:px-5 pb-4 sm:pb-5 pt-2 space-y-3 border-t border-[#E6E6DF]/80">
                  @if (isItemizedCategory()) {
                    <div class="p-3.5 rounded-[14px] bg-[#FAFAF7] border border-[#E6E6DF] space-y-2.5">
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-[12px] font-bold text-[#111113]">
                          Provider-calculated item pricing
                        </span>
                        <span class="text-[12px] font-semibold text-[#8A5E00] tabular-nums">
                          {{ selectionSummary().totalItemCount }} items
                        </span>
                      </div>

                      @if (selectionSummary().lines.length > 0) {
                        <ul class="space-y-1.5 text-[12px]">
                          @for (line of selectionSummary().lines; track summaryLineKey(line)) {
                            <li class="flex items-start justify-between gap-2">
                              <div class="min-w-0">
                                <span class="font-semibold text-[#111113]">
                                  {{ line.item.productName }} × {{ line.quantity }}
                                </span>
                                @if (line.item.genderGroup) {
                                  <span class="text-[#8A5E00] font-medium">
                                    · {{ formatGenderLabel(line.item.genderGroup) }}
                                  </span>
                                }
                                @if (line.item.serviceGroupLabel) {
                                  <span class="text-[#5E5E64]">
                                    · {{ line.item.serviceGroupLabel }}
                                  </span>
                                }
                                @if (line.variations.length > 0) {
                                  <span class="text-[#5E5E64]">
                                    (
                                    @for (v of line.variations; track v.optionId; let last = $last) {
                                      <span>{{ v.label }}: {{ v.quantity }}</span>@if (!last) {<span>, </span>}
                                    }
                                    )
                                  </span>
                                }
                                @if (line.item.notes?.trim()) {
                                  <span class="block text-[11px] text-[#5E5E64] italic">
                                    Note: {{ line.item.notes }}
                                  </span>
                                }
                              </div>
                            </li>
                          }
                        </ul>
                      }

                      <p class="text-[12px] text-[#5E5E64] leading-relaxed">
                        Final order totals are calculated on the server using each matched provider's predefined item prices and applicable platform fees.
                      </p>
                    </div>

                    <button
                      type="button"
                      [disabled]="selectionSummary().totalItemCount === 0"
                      (click)="confirmBudget()"
                      class="w-full h-11 rounded-[13px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold disabled:opacity-45"
                    >
                      Continue to review
                    </button>
                  } @else {
                    @if (selectedService()?.budgetGuidance; as guide) {
                      <p class="text-[12px] text-[#5E5E64] tabular-nums">
                        Typical range: {{ store.formatNgn(guide.min) }} – {{ store.formatNgn(guide.max) }}
                      </p>
                    }

                    <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      @for (amt of budgetChips(); track amt) {
                        <button
                          type="button"
                          (click)="setBudgetAndAdvance(amt)"
                          class="min-h-[40px] px-3.5 rounded-[11px] border text-[13px] font-bold tabular-nums whitespace-nowrap shrink-0"
                          [class]="
                            (draft().budgetAmount ?? 0) === amt
                              ? 'bg-[#FEF6D8] border-[#F5B800] text-[#8A5E00]'
                              : 'bg-[#FAFAF7] border-[#E6E6DF] text-[#111113] hover:border-[#F5B800]/60'
                          "
                        >
                          {{ store.formatNgn(amt) }}
                        </button>
                      }
                    </div>

                    <div class="flex items-center gap-2">
                      <span class="h-12 px-3.5 rounded-[13px] bg-[#FAFAF7] border border-[#DDDCD4] flex items-center text-[16px] font-bold text-[#5E5E64]">
                        ₦
                      </span>
                      <label for="budget-input" class="sr-only">Custom budget amount</label>
                      <input
                        id="budget-input"
                        type="number"
                        [value]="draft().budgetAmount ?? 15000"
                        (input)="onBudgetInput($event)"
                        min="3000"
                        step="500"
                        class="flex-1 h-12 px-3.5 rounded-[13px] bg-[#FAFAF7] border border-[#DDDCD4] focus:bg-white focus:border-[#F5B800] focus:outline-none text-[18px] font-extrabold text-[#111113] tabular-nums"
                      />
                      <button
                        type="button"
                        (click)="confirmBudget()"
                        class="h-12 px-5 rounded-[13px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold shrink-0"
                      >
                        Done
                      </button>
                    </div>
                  }
                </div>
              </div>
            </div>
          </section>
        }

        <!-- STEP 6: Final Find Provider Action Card (pops in once budget closes) -->
        @if (highestStep() >= 6) {
          <section
            data-step-card="6"
            class="vokko-pop-in bg-gradient-to-br from-[#111113] to-[#1F1F24] text-white border border-[#F5B800]/35 rounded-[22px] p-5 shadow-[0_10px_28px_rgba(245,184,0,0.28)] space-y-4"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="text-[12px] font-semibold text-white/80">Everything is set</p>
                <h2 class="text-[19px] font-extrabold leading-snug mt-0.5">
                  @if (isItemizedCategory()) {
                    {{ currentCategory()?.name ?? 'Laundry' }} ({{ selectionSummary().totalItemCount }} items){{ selectedAddress()?.area ? ' in ' + selectedAddress()!.area : '' }}
                  } @else {
                    {{ selectedService()?.name ?? 'Service request' }}{{ selectedAddress()?.area ? ' in ' + selectedAddress()!.area : '' }}
                  }
                </h2>
                <p class="text-[13px] text-white/85 mt-1 tabular-nums">
                  {{ draft().bookingMode === 'instant' ? 'Instant booking' : 'Scheduled booking' }} · {{ draft().scheduledDate }} · {{ draft().scheduledSlot }} · {{ collapsedStep5Summary() }}
                </p>
                @if (selectedAddress(); as addr) {
                  <p class="text-[12px] text-white/75 mt-1 truncate">
                    Pickup: {{ addr.formattedAddress || addr.street }} ({{ hasExactCoords(addr) ? 'GPS pinned' : 'Missing GPS pin' }})
                  </p>
                }
                @if (isPickupService() && pickupEnabled() && returnAddress(); as retAddr) {
                  <p class="text-[12px] text-white/75 truncate">
                    Return: {{ retAddr.id === selectedAddress()?.id ? 'Same as pickup address' : (retAddr.formattedAddress || retAddr.street) }}
                  </p>
                }
                @if (isItemizedCategory() && selectionSummary().lines.length > 0) {
                  <p class="text-[12px] text-white/75 mt-1.5 truncate">
                    {{ collapsedStep1Summary() }}
                  </p>
                }
              </div>
              <span class="w-10 h-10 rounded-[12px] bg-[#F5B800]/15 text-[#FACC15] flex items-center justify-center shrink-0">
                <mat-icon class="!text-[22px] !w-[22px] !h-[22px]">near_me</mat-icon>
              </span>
            </div>

            @if (submitError(); as err) {
              <p class="text-[12px] font-semibold bg-[#FDECEC] text-[#D64545] rounded-[11px] px-3 py-2">
                {{ err }}
              </p>
            }

            <button
              type="button"
              [disabled]="!canSubmitRequest()"
              (click)="findProviders()"
              class="w-full h-[52px] rounded-[14px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[15px] font-extrabold inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition-colors"
            >
              <span>{{ submitting() ? 'Finding providers...' : 'Find providers' }}</span>
              <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">arrow_forward</mat-icon>
            </button>
          </section>
        }
      </main>

      <!-- Always-reachable compact footer bar when still filling steps 1-5 -->
      @if (activeStep() <= 5) {
        <div class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6E6DF] px-5 py-3 pb-safe">
          <div class="max-w-3xl mx-auto space-y-2">
            @if (submitError(); as err) {
              <p class="text-[12px] font-semibold text-[#D64545]">{{ err }}</p>
            }
            <div class="flex items-center justify-between gap-3">
              <div class="min-w-0">
                <p class="text-[11px] font-semibold text-[#5E5E64] truncate">
                  @if (isItemizedCategory()) {
                    {{ collapsedStep1Summary() }}{{ selectedAddress()?.area ? ' · ' + selectedAddress()!.area : '' }}
                  } @else {
                    {{ selectedService()?.name ?? 'Select service' }}{{ selectedAddress()?.area ? ' · ' + selectedAddress()!.area : '' }}
                  }
                </p>
                <p class="text-[16px] font-extrabold text-[#8A5E00] tabular-nums truncate">
                  {{ collapsedStep5Summary() }}
                </p>
              </div>
              <button
                type="button"
                [disabled]="!canSubmitRequest()"
                (click)="findProviders()"
                class="min-h-[46px] px-5 rounded-[13px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[14px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-60 shrink-0"
              >
                <span>{{ submitting() ? 'Matching...' : 'Find providers' }}</span>
                <mat-icon class="!text-[17px] !w-[17px] !h-[17px]">arrow_forward</mat-icon>
              </button>
            </div>
          </div>
        </div>
      }
      <!-- Gender Section Change Modal -->
      @if (genderModalOpen()) {
        <div
          class="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Select garment section"
          tabindex="-1"
          (click)="genderModalOpen.set(false)"
          (keydown.escape)="genderModalOpen.set(false)"
        >
          <div
            class="w-full max-w-md bg-white rounded-t-[24px] sm:rounded-[24px] p-5 space-y-4 shadow-xl"
            role="document"
            tabindex="0"
            (click)="$event.stopPropagation()"
            (keydown)="$event.stopPropagation()"
          >
            <div class="flex items-start justify-between gap-3">
              <div>
                <h2 class="text-[18px] font-bold text-[#111113]">Who are these clothes for?</h2>
                <p class="text-[13px] text-[#5E5E64] mt-0.5">
                  Choose a section. Selecting Both lets you switch between Men and Women tabs without losing selections.
                </p>
              </div>
              <button
                type="button"
                (click)="genderModalOpen.set(false)"
                aria-label="Close"
                class="w-9 h-9 rounded-full bg-[#FAFAF7] flex items-center justify-center text-[#111113]"
              >
                <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">close</mat-icon>
              </button>
            </div>

            <div class="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                (click)="confirmGender('women')"
                class="min-h-[54px] px-4 rounded-[14px] border border-[#E6E6DF] hover:border-[#F5B800] hover:bg-[#FEF6D8]/50 flex items-center justify-between text-left"
              >
                <div class="flex items-center gap-3">
                  <span class="w-9 h-9 rounded-[10px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center">
                    <mat-icon class="!text-[20px] !w-5 !h-5">female</mat-icon>
                  </span>
                  <div>
                    <p class="text-[14px] font-bold text-[#111113]">Women</p>
                    <p class="text-[12px] text-[#5E5E64]">Show women's garment items</p>
                  </div>
                </div>
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#5E5E64]">chevron_right</mat-icon>
              </button>

              <button
                type="button"
                (click)="confirmGender('men')"
                class="min-h-[54px] px-4 rounded-[14px] border border-[#E6E6DF] hover:border-[#F5B800] hover:bg-[#FEF6D8]/50 flex items-center justify-between text-left"
              >
                <div class="flex items-center gap-3">
                  <span class="w-9 h-9 rounded-[10px] bg-[#FEF6D8] text-[#8A5E00] flex items-center justify-center">
                    <mat-icon class="!text-[20px] !w-5 !h-5">male</mat-icon>
                  </span>
                  <div>
                    <p class="text-[14px] font-bold text-[#111113]">Men</p>
                    <p class="text-[12px] text-[#5E5E64]">Show men's garment items</p>
                  </div>
                </div>
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#5E5E64]">chevron_right</mat-icon>
              </button>

              <button
                type="button"
                (click)="confirmGender('both')"
                class="min-h-[54px] px-4 rounded-[14px] border border-[#F5B800] bg-[#FEF6D8]/45 hover:bg-[#FEF6D8]/80 flex items-center justify-between text-left"
              >
                <div class="flex items-center gap-3">
                  <span class="w-9 h-9 rounded-[10px] bg-[#F5B800] text-black flex items-center justify-center">
                    <mat-icon class="!text-[20px] !w-5 !h-5">people</mat-icon>
                  </span>
                  <div>
                    <p class="text-[14px] font-bold text-[#111113]">Both</p>
                    <p class="text-[12px] text-[#5E5E64]">Men &amp; Women tabs with preserved selections</p>
                  </div>
                </div>
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00]">chevron_right</mat-icon>
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class BookingFlowPage implements OnInit {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly flowContainer = viewChild<ElementRef<HTMLElement>>('flowContainer');

  readonly draft = this.store.bookingDraft;
  readonly activeStep = signal<RequestStep>(1);
  readonly highestStep = signal<RequestStep>(1);
  readonly completedSteps = signal<number[]>([]);

  readonly showAddAddress = signal(this.store.addresses().length === 0);
  readonly showOptionalDetails = signal(false);
  readonly submitting = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly scheduleError = signal<string | null>(null);
  readonly timingPreset = signal<'now' | 'today' | 'custom'>('today');
  readonly todayIso = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  })();

  readonly laundryMode = signal<'laundry' | 'dry_cleaning' | null>(null);
  readonly laundryServiceOption = signal<string | undefined>(undefined);
  readonly initialSubcategoryId = signal<string | undefined>(undefined);
  readonly laundryServiceLabel = signal<string | undefined>(undefined);
  readonly genderChoice = signal<'women' | 'men' | 'both' | 'shared' | null>(null);
  readonly activeGenderTab = signal<'men' | 'women'>('men');
  readonly genderModalOpen = signal(false);

  readonly addressForm = new FormGroup({
    street: new FormControl('', [Validators.required]),
    area: new FormControl('Victoria Island', [Validators.required]),
  });

  readonly currentCategory = computed(() => this.store.getCategory(this.draft().categoryId));
  readonly categorySubcategories = computed(() =>
    this.store.getSubcategoriesForCategory(this.draft().categoryId),
  );
  readonly categoryServices = computed(() =>
    this.store.services().filter((s) => s.categoryId === this.draft().categoryId),
  );
  readonly searchCategoryProducts = (query: string) =>
    this.store.searchCatalogueProducts(this.draft().categoryId, query);
  readonly selectedService = computed(() => this.store.getService(this.draft().serviceId));
  readonly preselectedProvider = computed(() => {
    const id = this.draft().preselectedProviderId;
    return id ? this.store.getProvider(id) : undefined;
  });

  readonly selectedAddress = computed(
    () => this.store.addresses().find((a) => a.id === this.draft().addressId) ?? this.store.activeAddress(),
  );

  readonly returnAddress = computed(() => {
    const returnId = this.draft().deliveryAddressId;
    if (!returnId) return this.selectedAddress();
    return this.store.addresses().find((a) => a.id === returnId) ?? this.selectedAddress();
  });

  readonly isItemizedCategory = computed(() =>
    this.store.isCategoryItemized(this.draft().categoryId),
  );
  readonly draftSelectedItems = this.store.activeDraftSelectedItems;
  readonly selectionSummary = this.store.activeDraftSelectionSummary;

  readonly isSharedOnly = computed(() => this.genderChoice() === 'shared');

  readonly activeLaundryHeaderTitle = computed(() => {
    const label = this.laundryServiceLabel();
    if (label) return label;
    if (this.laundryMode() === 'dry_cleaning') return 'Dry Cleaning';
    return this.currentCategory()?.name ?? 'Laundry';
  });

  readonly genderSelectionLabel = computed(() => {
    const choice = this.genderChoice();
    if (choice === 'women') return 'Women';
    if (choice === 'men') return 'Men';
    if (choice === 'both') return 'Women & Men';
    if (choice === 'shared') return 'Shared';
    return '';
  });

  readonly currentGenderGroup = computed<LaundryGenderGroup | undefined>(() => {
    const choice = this.genderChoice();
    if (choice === 'shared') return 'shared';
    if (choice === 'men' || choice === 'women') return choice;
    if (choice === 'both') return this.activeGenderTab();
    return undefined;
  });

  readonly currentGenderMeta = computed(() => {
    const genderGroup = this.currentGenderGroup();
    if (!genderGroup) return undefined;
    return {
      genderGroup,
      serviceOptionSlug: this.laundryServiceOption(),
      serviceGroupLabel: this.laundryServiceLabel(),
    };
  });

  readonly menItemCount = computed(() => {
    const slug = this.laundryServiceOption();
    return this.draftSelectedItems()
      .filter((i) => i.genderGroup === 'men' && (!slug || (i.serviceOptionSlug ?? '') === slug))
      .reduce((sum, i) => {
        const svc = this.store.getService(i.serviceId);
        return sum + computeSelectedItemQuantity(i, svc?.variationGroup);
      }, 0);
  });

  readonly womenItemCount = computed(() => {
    const slug = this.laundryServiceOption();
    return this.draftSelectedItems()
      .filter((i) => i.genderGroup === 'women' && (!slug || (i.serviceOptionSlug ?? '') === slug))
      .reduce((sum, i) => {
        const svc = this.store.getService(i.serviceId);
        return sum + computeSelectedItemQuantity(i, svc?.variationGroup);
      }, 0);
  });

  readonly collapsedStep1Summary = computed(() => {
    const summary = this.selectionSummary();
    if (summary.totalItemCount === 0) {
      return 'Select items and quantities';
    }
    const preview = summary.lines
      .slice(0, 2)
      .map((l) => `${l.quantity} × ${l.item.productName}`)
      .join(', ');
    const extra = summary.lines.length > 2 ? ` +${summary.lines.length - 2} more` : '';
    return `${preview}${extra} (${summary.totalItemCount} total)`;
  });

  readonly collapsedStep5Summary = computed(() => {
    if (this.isItemizedCategory()) {
      return 'Provider item rates';
    }
    const amt = this.draft().budgetAmount ?? 0;
    return amt > 0 ? this.store.formatNgn(amt) : 'Enter target budget';
  });

  readonly canSubmitRequest = computed(
    () => !this.submitting() && (!this.isItemizedCategory() || this.selectionSummary().totalItemCount > 0),
  );

  readonly isPickupService = computed(() =>
    this.store.isLaundryCategory(this.draft().categoryId),
  );

  readonly pickupEnabled = computed(() => {
    const ans = this.draft().answers['pickupDelivery'];
    return ans === true || (this.isPickupService() && ans !== false);
  });

  readonly pickupPin = computed<MapPin>(() => {
    const addr = this.selectedAddress();
    const area = addr?.area ?? 'Victoria Island';
    const coords = coordsForArea(area);
    return {
      label: addr?.label ?? 'Pickup',
      area,
      x: coords.x,
      y: coords.y,
      latitude: addr?.latitude,
      longitude: addr?.longitude,
    };
  });

  hasExactCoords(addr: {latitude?: number; longitude?: number} | undefined): boolean {
    return (
      !!addr &&
      typeof addr.latitude === 'number' &&
      Number.isFinite(addr.latitude) &&
      typeof addr.longitude === 'number' &&
      Number.isFinite(addr.longitude)
    );
  }

  readonly quickPrompts = computed(() => {
    const cat = this.draft().categoryId;
    if (this.isPickupService()) {
      return ['Wash, fold & press', '2 suits + delicate fabrics', 'Bedding & curtains pickup'];
    }
    if (cat === 'sofa-cleaning') {
      return ['3-seater fabric sofa steam clean', 'L-shaped sectional + cushions'];
    }
    return ['Standard apartment clean', 'Deep clean kitchen & bathrooms', 'Post-event tidy up'];
  });

  readonly budgetChips = computed(() => {
    const min = this.selectedService()?.budgetGuidance?.min ?? this.selectedService()?.startingPrice ?? 12000;
    const base = Math.max(5000, Math.round(min / 100) * 100);
    return [base, base + 5000, base + 12000, base + 20000];
  });

  readonly progressPercent = computed(() => {
    const done = this.completedSteps().length;
    return Math.min(100, Math.max(12, Math.round((done / 5) * 100)));
  });

  ngOnInit(): void {
    void this.store.ensureCatalogueLoaded();

    const qp = this.route.snapshot.queryParamMap;
    const rawCategoryId = qp.get('categoryId') ?? undefined;
    const serviceId = qp.get('serviceId') ?? undefined;
    const providerId = qp.get('providerId') ?? undefined;
    const mode = qp.get('mode');
    const serviceOption = qp.get('serviceOption') ?? undefined;
    const serviceLabel = qp.get('serviceLabel') ?? undefined;
    const subcategoryId = qp.get('subcategoryId') ?? undefined;
    const gender = qp.get('gender');

    if (mode === 'laundry' || mode === 'dry_cleaning') {
      this.laundryMode.set(mode);
    }
    if (serviceOption) {
      this.laundryServiceOption.set(serviceOption);
    }
    if (subcategoryId) {
      this.initialSubcategoryId.set(subcategoryId);
    }
    if (serviceLabel) {
      this.laundryServiceLabel.set(serviceLabel);
    }
    if (gender === 'women' || gender === 'men' || gender === 'both' || gender === 'shared') {
      this.genderChoice.set(gender);
      this.activeGenderTab.set(gender === 'women' ? 'women' : 'men');
    }

    let categoryId = rawCategoryId;
    if (!categoryId && (mode === 'laundry' || mode === 'dry_cleaning')) {
      const cats = this.store.categories();
      if (mode === 'dry_cleaning') {
        categoryId = cats.find((c) => {
          const txt = `${c.id} ${c.slug ?? ''} ${c.name}`.toLowerCase();
          return txt.includes('dry') && txt.includes('clean');
        })?.id;
      }
      if (!categoryId) {
        categoryId = cats.find((c) => {
          const txt = `${c.id} ${c.slug ?? ''} ${c.name}`.toLowerCase();
          return txt.includes('laundry') || txt.includes('dry');
        })?.id;
      }
    }

    if (categoryId || serviceId || providerId) {
      this.store.initBookingDraft({categoryId, serviceId, providerId});
    } else if (!this.draft().categoryId && this.store.categories().length > 0) {
      this.store.initBookingDraft();
    }
    if (this.draft().bookingMode === 'instant') {
      this.timingPreset.set('now');
    }

    if (this.isItemizedCategory() && this.selectionSummary().totalItemCount > 0) {
      const done: number[] = [1];
      let highest: RequestStep = 2;
      if (this.selectedAddress()) {
        done.push(2);
        highest = 3;
      }
      this.completedSteps.set(done);
      this.highestStep.set(highest);
    }
  }

  isStepDone(step: number): boolean {
    return this.completedSteps().includes(step);
  }

  openStep(step: RequestStep): void {
    this.activeStep.set(step);
    this.animateCardPop(step);
  }

  private advanceFrom(current: 1 | 2 | 3 | 4 | 5): void {
    this.completedSteps.update((list) => (list.includes(current) ? list : [...list, current]));
    const next = (current + 1) as RequestStep;
    if (next > this.highestStep()) {
      this.highestStep.set(next);
    }
    this.activeStep.set(next);

    if (typeof window !== 'undefined') {
      requestAnimationFrame(() => {
        this.animateCardPop(next);
      });
    }
  }

  private animateCardPop(step: RequestStep): void {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const root = this.flowContainer()?.nativeElement;
    if (!root) return;
    const card = root.querySelector<HTMLElement>(`[data-step-card="${step}"]`);
    if (!card) return;
    if (typeof card.animate === 'function') {
      card.animate(
        [
          {opacity: 0.55, transform: 'translateY(14px) scale(0.985)'},
          {opacity: 1, transform: 'translateY(0) scale(1)'},
        ],
        {duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)'},
      );
    }
    card.scrollIntoView?.({behavior: 'smooth', block: 'nearest'});
  }

  goBack(): void {
    this.router.navigateByUrl('/');
  }

  toggleBookingMode(): void {
    const next: BookingMode = this.draft().bookingMode === 'instant' ? 'book' : 'instant';
    this.store.updateBookingDraft({bookingMode: next});
    this.timingPreset.set(next === 'instant' ? 'now' : 'today');
  }

  selectCategory(categoryId: string): void {
    const firstSvc = this.store.services().find((s) => s.categoryId === categoryId);
    const isLaundry = this.store.isLaundryCategory(categoryId);
    this.submitError.set(null);
    this.store.updateBookingDraft({
      categoryId,
      serviceId: firstSvc?.id ?? '',
      budgetAmount: 0,
      answers: {
        ...this.draft().answers,
        ...(isLaundry ? {pickupDelivery: true} : {}),
      },
    });
  }

  confirmGender(choice: 'women' | 'men' | 'both'): void {
    this.genderChoice.set(choice);
    this.activeGenderTab.set(choice === 'women' ? 'women' : 'men');
    this.genderModalOpen.set(false);
  }

  onItemQuantityChange(evt: {service: ServiceItem; quantity: number}): void {
    this.submitError.set(null);
    const defaultOp = this.laundryMode() === 'dry_cleaning' ? 'dry_clean' : undefined;
    this.store.setDraftItemQuantity(
      evt.service,
      evt.quantity,
      defaultOp,
      this.currentGenderMeta(),
    );
  }

  onVariationQuantityChange(evt: {
    service: ServiceItem;
    optionId: string;
    quantity: number;
  }): void {
    this.submitError.set(null);
    const defaultOp = this.laundryMode() === 'dry_cleaning' ? 'dry_clean' : undefined;
    this.store.setDraftItemVariationQuantity(
      evt.service,
      evt.optionId,
      evt.quantity,
      defaultOp,
      this.currentGenderMeta(),
    );
  }

  onItemOperationChange(evt: {service: ServiceItem; operation: ServiceOperation}): void {
    this.store.setDraftItemOperation(evt.service, evt.operation, this.currentGenderMeta());
  }

  onItemNotesChange(evt: {service: ServiceItem; notes: string}): void {
    this.store.setDraftItemNotes(evt.service, evt.notes, this.currentGenderMeta());
  }

  onRemoveDraftItem(serviceId: string): void {
    this.submitError.set(null);
    this.store.removeDraftItem(this.draft().categoryId, serviceId, this.currentGenderMeta());
  }

  onRemoveDraftEntry(evt: {
    serviceId: string;
    genderGroup?: LaundryGenderGroup;
    serviceOptionSlug?: string;
  }): void {
    this.submitError.set(null);
    this.store.removeDraftItem(this.draft().categoryId, evt.serviceId, {
      genderGroup: evt.genderGroup,
      serviceOptionSlug: evt.serviceOptionSlug,
    });
  }

  summaryLineKey(line: OrderSummaryLineItem): string {
    return `${line.item.serviceId}:${line.item.genderGroup ?? ''}:${line.item.serviceOptionSlug ?? ''}`;
  }

  formatGenderLabel(group: LaundryGenderGroup): string {
    if (group === 'women') return 'Women';
    if (group === 'men') return 'Men';
    return 'Shared';
  }

  onClearCategoryItems(): void {
    this.submitError.set(null);
    this.store.clearDraftCategoryItems(this.draft().categoryId);
  }

  retryCatalogueLoad(): void {
    void this.store.ensureCatalogueLoaded(true);
  }

  completeItemizedStep1(): void {
    if (this.selectionSummary().totalItemCount <= 0) {
      this.submitError.set('Please select at least one item before continuing.');
      return;
    }
    this.submitError.set(null);
    this.advanceFrom(1);
  }

  selectServiceAndAdvance(serviceId: string): void {
    this.store.updateBookingDraft({
      serviceId,
    });
    this.advanceFrom(1);
  }

  selectAddressAndAdvance(addressId: string): void {
    this.store.setActiveAddress(addressId);
    const currentReturn = this.draft().deliveryAddressId;
    this.store.updateBookingDraft({
      addressId,
      deliveryAddressId: currentReturn || addressId,
    });
    this.advanceFrom(2);
  }

  onReturnAddressChange(event: Event): void {
    const addressId = (event.target as HTMLSelectElement).value;
    this.store.updateBookingDraft({deliveryAddressId: addressId});
  }

  async onMapAreaSelected(area: string): Promise<void> {
    const match = this.store.addresses().find((a) => a.area === area && this.hasExactCoords(a));
    if (match) {
      this.store.setActiveAddress(match.id);
      this.store.updateBookingDraft({addressId: match.id});
      if (this.activeStep() === 2) {
        this.advanceFrom(2);
      }
      return;
    }
    this.submitError.set(
      `No pinned saved address found in ${area}. Open Manage addresses or Set location to pin an exact address.`,
    );
  }

  async saveNewAddress(): Promise<void> {
    if (this.addressForm.invalid) return;
    await this.router.navigateByUrl('/location-setup');
  }

  applyQuickPrompt(chip: string): void {
    this.store.updateBookingDraft({additionalDetails: chip});
  }

  onDetailsInput(event: Event): void {
    this.store.updateBookingDraft({
      additionalDetails: (event.target as HTMLTextAreaElement).value,
    });
  }

  onInstructionsInput(event: Event): void {
    this.store.updateBookingDraft({
      specialInstructions: (event.target as HTMLInputElement).value,
    });
  }

  togglePickupDeliveryOption(): void {
    const next = !this.pickupEnabled();
    this.store.updateBookingDraft({
      answers: {...this.draft().answers, pickupDelivery: next},
    });
  }

  completeStep3(): void {
    this.advanceFrom(3);
  }

  chooseTimingPreset(preset: 'now' | 'today' | 'custom'): void {
    this.timingPreset.set(preset);
    this.scheduleError.set(null);
    if (preset === 'now') {
      this.store.updateBookingDraft({
        bookingMode: 'instant',
        scheduledDate: this.todayIso,
        scheduledSlot: 'Immediate dispatch',
      });
      this.advanceFrom(4);
    } else if (preset === 'today') {
      this.store.updateBookingDraft({
        bookingMode: 'book',
        scheduledDate: this.todayIso,
        scheduledSlot: 'Next available slot',
      });
      this.advanceFrom(4);
    } else {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowIso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
      this.store.updateBookingDraft({
        bookingMode: 'book',
        scheduledDate: tomorrowIso,
        scheduledSlot: '10:00 AM',
      });
    }
  }

  confirmCustomSchedule(): void {
    const selectedDate = this.draft().scheduledDate;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate) || selectedDate < this.todayIso) {
      this.scheduleError.set('Please select today or a future date.');
      return;
    }
    this.scheduleError.set(null);
    this.advanceFrom(4);
  }

  onDateInput(event: Event): void {
    this.scheduleError.set(null);
    this.store.updateBookingDraft({
      scheduledDate: (event.target as HTMLInputElement).value,
    });
  }

  onSlotChange(event: Event): void {
    this.store.updateBookingDraft({
      scheduledSlot: (event.target as HTMLSelectElement).value,
    });
  }

  setBudgetAndAdvance(amount: number): void {
    this.store.updateBookingDraft({budgetAmount: amount});
    this.advanceFrom(5);
  }

  confirmBudget(): void {
    this.advanceFrom(5);
  }

  onBudgetInput(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    if (!Number.isNaN(val)) {
      this.store.updateBookingDraft({budgetAmount: Math.max(0, val)});
    }
  }

  async findProviders(): Promise<void> {
    if (this.submitting()) return;
    this.submitError.set(null);
    this.submitting.set(true);
    try {
      const req = await this.store.submitServiceRequestWithMatching();
      await this.router.navigate(['/requests', req.id, 'offers']);
    } catch (err: unknown) {
      this.submitError.set(
        err instanceof Error ? err.message : 'Could not submit your service request. Please check your details.',
      );
    } finally {
      this.submitting.set(false);
    }
  }
}
