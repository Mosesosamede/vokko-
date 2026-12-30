import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import {FormControl, ReactiveFormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {Subscription} from 'rxjs';
import {
  DispatchRiderInfo,
  GETCustomerTrackingBookingsBookingIdResponse,
  LogisticsQuoteOption,
} from '../../core/customer-api.models';
import {
  CustomerApiError,
  CustomerApiService,
  formatApiErrorMessage,
  sanitizeExternalHttpsUrl,
} from '../../core/customer-api.service';
import {LogisticsTrackingService} from '../../core/logistics-tracking.service';
import {VokkoStore} from '../../core/vokko-store';
import {MapPin, MapRiderMarker, VokkoMap} from '../../shared/vokko-map';

const STALE_LOCATION_THRESHOLD_MS = 5 * 60 * 1000;

@Component({
  selector: 'app-rider-tracking-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, ReactiveFormsModule, RouterLink, VokkoMap],
  template: `
    <div class="min-h-screen bg-[#FAFAF7] pb-16">
      <header class="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E6E6DF] px-4 py-3">
        <div class="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <a
              [routerLink]="['/bookings', bookingId()]"
              aria-label="Back to booking"
              class="w-10 h-10 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] flex items-center justify-center text-[#111113] shrink-0"
            >
              <mat-icon class="!text-[20px] !w-5 !h-5">arrow_back</mat-icon>
            </a>
            <div class="min-w-0">
              <h1 class="text-[17px] font-bold text-[#111113] truncate">
                {{ isReturnLeg() ? 'Return delivery &amp; rider tracking' : 'Pickup &amp; rider tracking' }}
              </h1>
              <p class="text-[12px] text-[#5E5E64] tabular-nums truncate">
                {{ booking()?.reference || bookingId() }}
              </p>
            </div>
          </div>

          <button
            type="button"
            [disabled]="loading()"
            (click)="loadTracking()"
            class="min-h-[38px] px-3 rounded-[10px] bg-white border border-[#E6E6DF] hover:border-[#F5B800] text-[12px] font-semibold text-[#111113] inline-flex items-center gap-1 disabled:opacity-50 shrink-0"
          >
            <mat-icon
              class="!text-[16px] !w-4 !h-4"
              [class]="loading() ? 'animate-spin' : ''"
            >
              refresh
            </mat-icon>
            <span>{{ loading() ? 'Refreshing' : 'Refresh' }}</span>
          </button>
        </div>
      </header>

      <main class="max-w-2xl mx-auto px-4 sm:px-5 py-5 space-y-4">
        @if (store.isOffline()) {
          <div
            role="status"
            class="p-3.5 rounded-[14px] bg-[#FFF5DF] border border-[#EED9A5] text-[#6E4900] text-[13px] flex items-center justify-between gap-3"
          >
            <div class="flex items-center gap-2">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">wifi_off</mat-icon>
              <span>You are offline. Showing your last confirmed pickup and rider details.</span>
            </div>
            <button
              type="button"
              [disabled]="loading()"
              (click)="loadTracking()"
              class="px-3 py-1.5 rounded-[8px] bg-white text-[#111113] text-[12px] font-bold shrink-0"
            >
              Retry
            </button>
          </div>
        }

        @if (errorMsg() && tracking()) {
          <div
            role="alert"
            class="p-3.5 rounded-[14px] bg-[#FDECEC] border border-[#F5C2C2] text-[#9B1C1C] text-[13px] flex items-center justify-between gap-3"
          >
            <div class="flex items-center gap-2">
              <mat-icon class="!text-[18px] !w-[18px] !h-[18px] shrink-0">cloud_off</mat-icon>
              <span>{{ errorMsg() }}</span>
            </div>
            <button
              type="button"
              [disabled]="loading()"
              (click)="loadTracking()"
              class="px-3 py-1.5 rounded-[8px] bg-white text-[#9B1C1C] text-[12px] font-bold shrink-0"
            >
              Retry
            </button>
          </div>
        }

        <!-- Logistics Route Details (Pickup OR Return depending on active leg) -->
        @if (booking(); as bk) {
          <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="text-[11px] font-bold uppercase tracking-wide text-[#8A5E00]">
                  {{ isReturnLeg() ? 'Return delivery logistics' : 'Pickup logistics' }}
                </p>
                <h2 class="text-[17px] font-bold text-[#111113] mt-0.5">
                  {{ bk.serviceName }}
                </h2>
              </div>
              <span class="px-2.5 py-1 rounded-[8px] bg-[#FEF6D8] text-[#8A5E00] text-[12px] font-bold capitalize shrink-0">
                {{ tracking() ? statusLabel(tracking()!.status) : (bk.backendStatus || bk.status).replaceAll('_', ' ') }}
              </span>
            </div>

            <div class="space-y-3 pt-2 border-t border-[#E6E6DF] text-[13px]">
              @if (isReturnLeg()) {
                <div class="flex items-start gap-2.5">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#111113] mt-0.5 shrink-0">
                    storefront
                  </mat-icon>
                  <div class="min-w-0 flex-1">
                    <p class="text-[11px] font-semibold text-[#5E5E64]">Return pickup origin (Provider branch)</p>
                    <p class="font-semibold text-[#111113] break-words">{{ providerBranchName() }}</p>
                    @if (providerBranchAddress(); as branchAddr) {
                      <p class="text-[12px] text-[#5E5E64] break-words">{{ branchAddr }}</p>
                    }
                  </div>
                </div>

                <div class="flex items-start gap-2.5">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00] mt-0.5 shrink-0">
                    home_pin
                  </mat-icon>
                  <div class="min-w-0 flex-1">
                    <p class="text-[11px] font-semibold text-[#5E5E64]">Confirmed return destination</p>
                    <p class="font-semibold text-[#111113] break-words">{{ returnAddressText() }}</p>
                    @if (hasReturnCoords()) {
                      <p class="text-[11px] text-[#5E5E64] tabular-nums mt-0.5">
                        GPS: {{ returnAddress()!.latitude!.toFixed(5) }}, {{ returnAddress()!.longitude!.toFixed(5) }}
                      </p>
                    }
                    @if (bk.deliveryRecipient; as rec) {
                      <p class="text-[12px] text-[#8A5E00] mt-0.5 font-medium">
                        Recipient: {{ rec.fullName }} · {{ rec.phone }}
                      </p>
                    }
                  </div>
                </div>
              } @else {
                <div class="flex items-start gap-2.5">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#8A5E00] mt-0.5 shrink-0">
                    trip_origin
                  </mat-icon>
                  <div class="min-w-0 flex-1">
                    <p class="text-[11px] font-semibold text-[#5E5E64]">Confirmed pickup address</p>
                    <p class="font-semibold text-[#111113] break-words">{{ pickupAddressText() }}</p>
                    @if (hasPickupCoords()) {
                      <p class="text-[11px] text-[#5E5E64] tabular-nums mt-0.5">
                        GPS: {{ bk.address.latitude!.toFixed(5) }}, {{ bk.address.longitude!.toFixed(5) }}
                      </p>
                    }
                  </div>
                </div>

                <div class="flex items-start gap-2.5">
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#111113] mt-0.5 shrink-0">
                    storefront
                  </mat-icon>
                  <div class="min-w-0 flex-1">
                    <p class="text-[11px] font-semibold text-[#5E5E64]">Selected provider branch</p>
                    <p class="font-semibold text-[#111113] break-words">{{ providerBranchName() }}</p>
                    @if (providerBranchAddress(); as branchAddr) {
                      <p class="text-[12px] text-[#5E5E64] break-words">{{ branchAddr }}</p>
                    }
                  </div>
                </div>
              }
            </div>

            <!-- Quote, Allocation & Dispatch Metadata -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[#E6E6DF] text-[12px]">
              <div class="p-3 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF]">
                <p class="text-[11px] font-semibold text-[#5E5E64]">
                  {{ isReturnLeg() ? 'Return quote' : 'Pickup quote' }}
                </p>
                <p class="font-bold text-[#111113] tabular-nums mt-0.5">
                  {{ isReturnLeg() ? returnQuoteLabel() : pickupQuoteLabel() }}
                </p>
              </div>
              <div class="p-3 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF]">
                <p class="text-[11px] font-semibold text-[#5E5E64]">Allocation status</p>
                <p class="font-bold text-[#111113] capitalize mt-0.5">
                  {{ allocationStatusLabel() }}
                </p>
              </div>
              <div class="p-3 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF]">
                <p class="text-[11px] font-semibold text-[#5E5E64]">Dispatch status</p>
                <p class="font-bold text-[#111113] capitalize mt-0.5">
                  {{ dispatchStatusLabel() }}
                </p>
              </div>
            </div>
          </section>
        }

        @if (loading() && !tracking()) {
          <div class="bg-white border border-[#E6E6DF] rounded-[20px] p-6 text-center space-y-2">
            <mat-icon class="!text-[28px] !w-7 !h-7 text-[#8A5E00] animate-spin">progress_activity</mat-icon>
            <p class="text-[14px] text-[#5E5E64]">Loading live tracking from server...</p>
          </div>
        } @else if (errorMsg() && !tracking()) {
          <div class="bg-white border border-[#E6E6DF] rounded-[20px] p-6 text-center space-y-3">
            <mat-icon class="!text-[32px] !w-8 !h-8 text-[#8A5E00]">
              {{ noDispatchYet() ? 'two_wheeler' : 'location_off' }}
            </mat-icon>
            <h2 class="text-[16px] font-bold text-[#111113]">
              {{ noDispatchYet() ? 'No active rider dispatch yet' : 'Tracking unavailable' }}
            </h2>
            <p class="text-[13px] text-[#5E5E64]">{{ errorMsg() }}</p>
            <div class="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                [disabled]="loading()"
                (click)="loadTracking()"
                class="min-h-[42px] px-5 rounded-[12px] bg-[#F5B800] text-black text-[13px] font-bold disabled:opacity-50"
              >
                Retry
              </button>
              @if (canLoadQuotes()) {
                <button
                  type="button"
                  [disabled]="quotesLoading()"
                  (click)="fetchPickupQuotes()"
                  class="min-h-[42px] px-4 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] text-[#111113] text-[13px] font-semibold disabled:opacity-50"
                >
                  {{ quotesLoading() ? 'Loading quotes...' : 'Check pickup quotes' }}
                </button>
              }
            </div>

            @if (quotesError()) {
              <p class="text-[12px] text-[#D64545]">{{ quotesError() }}</p>
            }

            @if (pickupQuotes().length > 0) {
              <div class="mt-3 text-left space-y-2 border-t border-[#E6E6DF] pt-3">
                <p class="text-[12px] font-bold text-[#111113]">Available pickup quotes</p>
                @for (q of pickupQuotes(); track q.quoteId) {
                  <div class="p-3 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] flex items-center justify-between gap-2 text-[12px]">
                    <div>
                      <p class="font-bold text-[#111113]">{{ q.providerName }} · {{ q.serviceLevel }}</p>
                      <p class="text-[#5E5E64]">Est. pickup {{ formatTimestamp(q.estimatedPickupAt) }}</p>
                    </div>
                    <span class="font-bold text-[#8A5E00] tabular-nums shrink-0">
                      {{ store.formatNgn(Math.round(q.deliveryFeeKobo / 100)) }}
                    </span>
                  </div>
                }
              </div>
            }
          </div>
        }

        @if (tracking(); as tr) {
          <!-- Failure & Pending Dispatch States -->
          @if (isDispatchFailed()) {
            <div role="alert" class="rounded-[18px] bg-[#FDECEC] border border-[#F5C2C2] p-4 space-y-2">
              <div class="flex items-start gap-2.5">
                <mat-icon class="!text-[20px] !w-5 !h-5 text-[#D64545] mt-0.5 shrink-0">error_outline</mat-icon>
                <div class="space-y-1">
                  <h3 class="text-[15px] font-bold text-[#111113]">
                    {{ isReturnLeg() ? 'Return dispatch failed' : 'Pickup dispatch failed' }}
                  </h3>
                  <p class="text-[13px] text-[#47474D]">
                    {{ tr.failureReason || 'The logistics partner could not complete rider assignment.' }}
                  </p>
                </div>
              </div>
              <button
                type="button"
                [disabled]="loading()"
                (click)="loadTracking()"
                class="min-h-[40px] px-4 rounded-[10px] bg-[#D64545] text-white text-[12px] font-bold"
              >
                Check updated dispatch status
              </button>
            </div>
          } @else if (isDispatchCancelled()) {
            <div class="rounded-[18px] bg-[#FAFAF7] border border-[#E6E6DF] p-4 flex items-start gap-2.5">
              <mat-icon class="!text-[20px] !w-5 !h-5 text-[#5E5E64] mt-0.5 shrink-0">cancel</mat-icon>
              <div>
                <h3 class="text-[15px] font-bold text-[#111113]">Dispatch cancelled</h3>
                <p class="text-[13px] text-[#5E5E64]">
                  {{ tr.failureReason || 'This pickup dispatch was cancelled.' }}
                </p>
              </div>
            </div>
          } @else if (isRiderReassigning()) {
            <div class="rounded-[18px] bg-[#FFF5DF] border border-[#EED9A5] p-4 flex items-start gap-2.5">
              <mat-icon class="!text-[20px] !w-5 !h-5 text-[#C78316] mt-0.5 shrink-0">sync</mat-icon>
              <div>
                <h3 class="text-[15px] font-bold text-[#111113]">Reassigning rider</h3>
                <p class="text-[13px] text-[#5E5E64]">
                  Your previous rider is no longer assigned. Waiting for confirmation of the new rider.
                </p>
              </div>
            </div>
          } @else if (isNoRiderAssigned()) {
            <div class="rounded-[18px] bg-[#FEF6D8]/75 border border-[#FDE68A] p-4 flex items-start gap-2.5">
              <mat-icon class="!text-[20px] !w-5 !h-5 text-[#8A5E00] mt-0.5 shrink-0 animate-spin">sync</mat-icon>
              <div>
                <h3 class="text-[15px] font-bold text-[#111113]">
                  {{ isReturnLeg() ? 'Finding a rider for your return delivery' : 'Finding a rider for your pickup' }}
                </h3>
                <p class="text-[13px] text-[#5E5E64]">
                  Dispatch reference {{ tr.dispatchReference }} is queued. Rider details will appear once assigned.
                </p>
              </div>
            </div>
          }

          <!-- Embedded Leaflet Live Tracking Map -->
          <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h3 class="text-[15px] font-bold text-[#111113]">Live tracking map</h3>
                <p class="text-[12px] text-[#5E5E64]">
                  @if (lastLocationUpdateLabel(); as updatedLabel) {
                    Last GPS update: {{ updatedLabel }}
                  } @else {
                    Awaiting live rider GPS coordinates
                  }
                </p>
              </div>
              @if (isLocationStale()) {
                <span class="px-2.5 py-1 rounded-[8px] bg-[#FFF5DF] border border-[#EED9A5] text-[#C78316] text-[11px] font-bold shrink-0">
                  Stale location
                </span>
              }
            </div>

            @if (hasAnyMapCoordinates()) {
              <app-vokko-map
                mode="tracking"
                [pickupPin]="mapPickupPin()"
                [latitude]="mapCenterLat()"
                [longitude]="mapCenterLng()"
                [destinationPin]="mapDestinationPin()"
                [riderPin]="mapRiderPin()"
                [unavailableMessage]="mapUnavailableBanner()"
                containerClass="h-[250px] rounded-[16px]"
              />
            } @else {
              <div class="h-[170px] rounded-[16px] bg-[#FAFAF7] border border-[#E6E6DF] flex flex-col items-center justify-center text-center p-4 space-y-1.5">
                <mat-icon class="!text-[28px] !w-7 !h-7 text-[#919198]">location_off</mat-icon>
                <p class="text-[13px] font-semibold text-[#111113]">Live coordinates unavailable</p>
                <p class="text-[12px] text-[#5E5E64]">
                  {{
                    isReturnLeg()
                      ? 'Waiting for GPS coordinates from the return rider or destination address.'
                      : 'Waiting for GPS coordinates from the rider or pickup address.'
                  }}
                </p>
              </div>
            }

            <div class="flex flex-wrap items-center gap-3 text-[11px] text-[#5E5E64]">
              @if (hasOriginCoords()) {
                <span class="inline-flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-full bg-[#F5B800] border border-[#111113]"></span>
                  {{ isReturnLeg() ? 'Provider branch (Return origin)' : 'Pickup origin' }}
                </span>
              }
              @if (mapDestinationPin()) {
                <span class="inline-flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-[3px] bg-[#111113] border border-[#F5B800]"></span>
                  {{ isReturnLeg() ? 'Return destination' : 'Provider branch' }}
                </span>
              }
              @if (mapRiderPin()) {
                <span class="inline-flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-full bg-[#F5B800]"></span>
                  Rider GPS ({{ tr.riderLocation!.latitude!.toFixed(4) }}, {{ tr.riderLocation!.longitude!.toFixed(4) }})
                </span>
              }
            </div>

            @if (!isReturnLeg() && !mapDestinationPin()) {
              <p class="text-[11px] text-[#5E5E64]">
                Provider branch GPS coordinates were not returned for map pinning; the confirmed branch address is listed above.
              </p>
            } @else if (isReturnLeg() && !hasBranchCoords()) {
              <p class="text-[11px] text-[#5E5E64]">
                Provider branch GPS coordinates were not returned for map pinning; the confirmed branch address is listed above.
              </p>
            }

            @if (isGpsUnavailable()) {
              <div class="p-3 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] text-[12px] text-[#5E5E64] flex items-center justify-between gap-2">
                <span class="inline-flex items-center gap-1.5">
                  <mat-icon class="!text-[16px] !w-4 !h-4 text-[#C78316]">gps_off</mat-icon>
                  <span>Rider GPS position is currently unavailable.</span>
                </span>
                <button
                  type="button"
                  [disabled]="loading()"
                  (click)="loadTracking()"
                  class="text-[12px] font-bold text-[#8A5E00] shrink-0"
                >
                  Refresh
                </button>
              </div>
            } @else if (isLocationStale()) {
              <div class="p-3 rounded-[12px] bg-[#FFF5DF] border border-[#EED9A5] text-[12px] text-[#6E4900] flex items-center justify-between gap-2">
                <span>Rider location update is older than 5 minutes. Tap refresh to request the latest GPS ping.</span>
                <button
                  type="button"
                  [disabled]="loading()"
                  (click)="loadTracking()"
                  class="px-2.5 py-1 rounded-[8px] bg-white text-[#111113] font-bold shrink-0"
                >
                  Refresh
                </button>
              </div>
            }
          </section>

          <!-- Assigned Rider Details (Only real backend rider info) -->
          <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="text-[12px] font-semibold text-[#5E5E64] uppercase tracking-wide">
                  {{ legLabel(tr.leg) }}
                </p>
                <h2 class="text-[19px] font-bold text-[#111113] mt-0.5 capitalize">
                  {{ statusLabel(tr.status) }}
                </h2>
                <p class="text-[12px] text-[#5E5E64] tabular-nums mt-0.5">
                  Dispatch Ref: {{ tr.dispatchReference }}
                </p>
              </div>
              <span class="px-3 py-1 rounded-lg bg-[#FEF6D8] text-[#8A5E00] text-[12px] font-bold">
                Live
              </span>
            </div>

            @if (hasAssignedRider()) {
              <div class="flex items-center gap-3.5 pt-2 border-t border-[#E6E6DF]">
                @if (safeRiderPhotoUrl(); as photoUrl) {
                  <img
                    [src]="photoUrl"
                    [alt]="tr.riderName"
                    class="w-12 h-12 rounded-full object-cover border border-[#E6E6DF] shrink-0"
                  />
                } @else {
                  <div class="w-12 h-12 rounded-full bg-[#FEF6D8] border border-[#FDE68A] text-[#8A5E00] font-bold text-[15px] flex items-center justify-center shrink-0">
                    {{ riderInitials() }}
                  </div>
                }
                <div class="min-w-0 flex-1">
                  <p class="text-[11px] font-semibold text-[#5E5E64]">Assigned rider</p>
                  <p class="text-[15px] font-bold text-[#111113] truncate">{{ tr.riderName }}</p>
                  @if (vehicleLabel(); as vehicle) {
                    <p class="text-[12px] text-[#5E5E64] truncate">{{ vehicle }}</p>
                  }
                </div>
              </div>
            }

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px] pt-2 border-t border-[#E6E6DF]">
              <div>
                <p class="text-[11px] font-semibold text-[#5E5E64]">Estimated arrival</p>
                <p class="font-bold text-[#111113] mt-0.5">
                  {{ etaLabel() }}
                </p>
              </div>
              @if (tr.callEnabled && tr.callPhoneNumber) {
                <div>
                  <p class="text-[11px] font-semibold text-[#5E5E64]">Authorized rider contact</p>
                  <p class="font-bold text-[#111113] tabular-nums mt-0.5">{{ tr.callPhoneNumber }}</p>
                </div>
              }
            </div>

            <!-- Authorized Call / Chat / External Tracking Controls -->
            @if ((tr.callEnabled && tr.callPhoneNumber) || (tr.chatEnabled && tr.chatChannelId) || safeTrackingUrl()) {
              <div class="flex flex-wrap gap-2 pt-1">
                @if (tr.callEnabled && tr.callPhoneNumber) {
                  <a
                    [href]="'tel:' + tr.callPhoneNumber"
                    class="min-h-[42px] px-4 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] text-[13px] font-bold inline-flex items-center gap-1.5"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">call</mat-icon>
                    <span>Call rider</span>
                  </a>
                }
                @if (tr.chatEnabled && tr.chatChannelId) {
                  @if (safeChatUrl(); as chatUrl) {
                    <a
                      [href]="chatUrl"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="min-h-[42px] px-4 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] text-[#111113] text-[13px] font-bold inline-flex items-center gap-1.5"
                    >
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">chat</mat-icon>
                      <span>Chat with rider</span>
                    </a>
                  } @else {
                    <button
                      type="button"
                      (click)="showRiderChatInfo.set(!showRiderChatInfo())"
                      class="min-h-[42px] px-4 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] text-[#111113] text-[13px] font-bold inline-flex items-center gap-1.5"
                    >
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">chat</mat-icon>
                      <span>Chat with rider</span>
                    </button>
                  }
                }
                @if (safeTrackingUrl(); as url) {
                  <a
                    [href]="url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="min-h-[42px] px-4 rounded-[12px] bg-[#111113] text-white text-[13px] font-bold inline-flex items-center gap-1.5"
                  >
                    <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">open_in_new</mat-icon>
                    <span>Open carrier link</span>
                  </a>
                }
              </div>
            }

            @if (showRiderChatInfo() && tr.chatEnabled && tr.chatChannelId) {
              <div class="p-3.5 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] text-[12px] text-[#47474D] space-y-1">
                <p class="font-bold text-[#111113]">Rider chat channel enabled ({{ tr.chatChannelId }})</p>
                <p>
                  Direct rider messaging channel is registered on the server; contact the rider via the authorized call button or your booking chat if messages are not available here.
                </p>
              </div>
            }
          </section>

          <!-- Pickup / Delivery Handover Confirmation Card -->
          <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-3">
            @if (isDeliveryConfirmed() && tr.leg === 'provider_to_customer') {
              <div class="space-y-3">
                <div class="flex items-start gap-2.5 text-[#16834A]">
                  <mat-icon class="!text-[22px] !w-[22px] !h-[22px] shrink-0">verified</mat-icon>
                  <div class="space-y-1">
                    <h3 class="text-[15px] font-bold text-[#111113]">Delivery confirmed</h3>
                    <p class="text-[13px] text-[#5E5E64]">
                      @if (booking()?.deliveryConfirmedAt; as ts) {
                        Confirmed on {{ formatTimestamp(ts) }}.
                      } @else {
                        Backend confirmed return delivery completion.
                      }
                    </p>
                    @if (deliveryHoldUntil() || booking()?.payoutHoldUntil; as holdUntil) {
                      <p class="text-[12px] text-[#47474D]">
                        Payout hold window until {{ formatTimestamp(holdUntil) }}.
                      </p>
                    }
                    @if (deliveryTransactionRef() || booking()?.deliveryTransactionRef; as txRef) {
                      <p class="text-[12px] text-[#47474D] tabular-nums">
                        Settlement ref: {{ txRef }}
                      </p>
                    }
                  </div>
                </div>
                <div class="flex flex-wrap gap-2">
                  <a
                    [routerLink]="['/bookings', bookingId(), 'complete']"
                    class="flex-1 min-h-[44px] px-4 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] text-[#111113] text-[13px] font-bold flex items-center justify-center"
                  >
                    Completed summary
                  </a>
                  @if (!booking()?.reviewed && !store.getReviewForBooking(booking())) {
                    <a
                      [routerLink]="['/bookings', bookingId(), 'review']"
                      class="flex-1 min-h-[44px] px-4 rounded-[12px] bg-[#F5B800] text-black text-[13px] font-bold flex items-center justify-center"
                    >
                      Rate your experience
                    </a>
                  }
                </div>
              </div>
            } @else if (isPickupConfirmed() && tr.leg !== 'provider_to_customer') {
              <div class="flex items-start gap-2.5 text-[#16834A]">
                <mat-icon class="!text-[22px] !w-[22px] !h-[22px] shrink-0">check_circle</mat-icon>
                <div>
                  <h3 class="text-[15px] font-bold text-[#111113]">Pickup confirmed</h3>
                  <p class="text-[13px] text-[#5E5E64]">
                    @if (pickupConfirmedTimestamp(); as ts) {
                      Confirmed at {{ formatTimestamp(ts) }}. Your items are heading to the provider.
                    } @else {
                      Backend confirmed your items were picked up by the rider.
                    }
                  </p>
                </div>
              </div>
            } @else if (!isDispatchFailed() && !isDispatchCancelled()) {
              <h3 class="text-[15px] font-bold text-[#111113]">
                {{ tr.leg === 'provider_to_customer' ? 'Confirm delivery received' : 'Confirm pickup handover' }}
              </h3>
              <p class="text-[12px] text-[#5E5E64]">
                {{
                  tr.leg === 'provider_to_customer'
                    ? 'Confirm receipt once your returned items arrive safely.'
                    : 'Confirm only after handing over your items to the rider. Enter the one-time PIN if supplied.'
                }}
              </p>
              <input
                type="text"
                [formControl]="pinControl"
                aria-label="Handover PIN"
                placeholder="Optional handover PIN"
                class="w-full h-11 px-3.5 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[14px] text-[#111113]"
              />
              <input
                type="text"
                [formControl]="notesControl"
                aria-label="Handover notes"
                placeholder="Optional handover note (e.g. 2 garment bags)"
                class="w-full h-11 px-3.5 rounded-[12px] bg-[#FAFAF7] border border-[#DDDCD4] text-[14px] text-[#111113]"
              />
              @if (tr.leg === 'provider_to_customer') {
                <button
                  type="button"
                  [disabled]="actionBusy()"
                  (click)="confirmDelivery()"
                  class="w-full min-h-[46px] rounded-[12px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[13px] font-bold disabled:opacity-50"
                >
                  {{ actionBusy() ? 'Confirming...' : 'Confirm delivery received' }}
                </button>
              } @else {
                <button
                  type="button"
                  [disabled]="actionBusy()"
                  (click)="confirmPickup()"
                  class="w-full min-h-[46px] rounded-[12px] bg-[#F5B800] hover:bg-[#E0A800] text-black text-[13px] font-bold disabled:opacity-50"
                >
                  {{ actionBusy() ? 'Confirming...' : 'Confirm pickup' }}
                </button>
              }
            }
            @if (actionMsg()) {
              <p class="text-[12px] font-semibold" [class]="actionError() ? 'text-[#D64545]' : 'text-[#16834A]'">
                {{ actionMsg() }}
              </p>
            }
          </section>
        }

        <!-- Independent Return Delivery Section (always separate from pickup) -->
        @if (booking(); as bk) {
          @if (bk.pickupDeliveryIncluded && bk.status !== 'cancelled' && !isReturnLeg()) {
            <section class="bg-white border border-[#E6E6DF] rounded-[20px] p-5 space-y-3.5">
              <div class="flex items-start justify-between gap-3">
                <div>
                  <p class="text-[11px] font-bold uppercase tracking-wide text-[#8A5E00]">
                    Independent leg · Return delivery
                  </p>
                  <h3 class="text-[16px] font-bold text-[#111113] mt-0.5">
                    Provider to customer
                  </h3>
                </div>
                <span class="px-2.5 py-1 rounded-[8px] bg-[#FAFAF7] border border-[#E6E6DF] text-[#5E5E64] text-[12px] font-semibold capitalize shrink-0">
                  {{ returnDispatchStatusLabel() }}
                </span>
              </div>

              <div class="space-y-2 text-[13px] pt-2 border-t border-[#E6E6DF]">
                <div>
                  <p class="text-[11px] font-semibold text-[#5E5E64]">Return pickup origin (Provider branch)</p>
                  <p class="font-semibold text-[#111113]">{{ providerBranchName() }}</p>
                  @if (providerBranchAddress(); as branchAddr) {
                    <p class="text-[12px] text-[#5E5E64]">{{ branchAddr }}</p>
                  }
                </div>
                <div>
                  <p class="text-[11px] font-semibold text-[#5E5E64]">Return destination</p>
                  <p class="font-semibold text-[#111113]">{{ returnAddressText() }}</p>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px]">
                <div class="p-3 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF]">
                  <p class="text-[11px] font-semibold text-[#5E5E64]">Return quote</p>
                  <p class="font-bold text-[#111113] tabular-nums mt-0.5">{{ returnQuoteLabel() }}</p>
                </div>
                <div class="p-3 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF]">
                  <p class="text-[11px] font-semibold text-[#5E5E64]">Return allocation</p>
                  <p class="font-bold text-[#111113] capitalize mt-0.5">{{ returnAllocationLabel() }}</p>
                </div>
              </div>

              <div class="flex flex-wrap gap-2">
                @if (canLoadQuotes()) {
                  <button
                    type="button"
                    [disabled]="returnQuotesLoading()"
                    (click)="fetchReturnQuotes()"
                    class="min-h-[42px] px-4 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] hover:border-[#F5B800] text-[#111113] text-[12px] font-bold disabled:opacity-50"
                  >
                    {{ returnQuotesLoading() ? 'Loading return quotes...' : 'Check return quotes' }}
                  </button>
                }
                <a
                  [routerLink]="['/bookings', bk.id, 'progress']"
                  class="min-h-[42px] px-4 rounded-[12px] bg-[#FEF6D8] text-[#8A5E00] text-[12px] font-bold inline-flex items-center"
                >
                  View service progress
                </a>
              </div>

              @if (returnQuotesError()) {
                <p class="text-[12px] text-[#D64545]">{{ returnQuotesError() }}</p>
              }

              @if (returnQuotes().length > 0) {
                <div class="space-y-2 border-t border-[#E6E6DF] pt-3">
                  <p class="text-[12px] font-bold text-[#111113]">Available return delivery quotes</p>
                  @for (q of returnQuotes(); track q.quoteId) {
                    <div class="p-3 rounded-[12px] bg-[#FAFAF7] border border-[#E6E6DF] flex items-center justify-between gap-2 text-[12px]">
                      <div>
                        <p class="font-bold text-[#111113]">{{ q.providerName }} · {{ q.serviceLevel }}</p>
                        <p class="text-[#5E5E64]">Est. delivery {{ formatTimestamp(q.estimatedDeliveryAt) }}</p>
                      </div>
                      <span class="font-bold text-[#8A5E00] tabular-nums shrink-0">
                        {{ store.formatNgn(Math.round(q.deliveryFeeKobo / 100)) }}
                      </span>
                    </div>
                  }
                </div>
              }
            </section>
          }
        }

        <div class="bg-white border border-[#E6E6DF] rounded-[18px] p-4 flex items-center justify-between gap-3">
          <div>
            <p class="text-[13px] font-bold text-[#111113]">Need full order details?</p>
            <p class="text-[12px] text-[#5E5E64]">View items, payment status, and booking history.</p>
          </div>
          <a
            [routerLink]="['/bookings', bookingId()]"
            class="min-h-[40px] px-4 rounded-[11px] bg-[#FAFAF7] border border-[#E6E6DF] text-[12px] font-bold text-[#111113] inline-flex items-center shrink-0"
          >
            View booking
          </a>
        </div>
      </main>
    </div>
  `,
})
export class RiderTrackingPage implements OnInit, OnDestroy {
  readonly Math = Math;
  readonly store = inject(VokkoStore);
  private readonly api = inject(CustomerApiService);
  private readonly logistics = inject(LogisticsTrackingService);
  private readonly route = inject(ActivatedRoute);

  private routeSub: Subscription | null = null;

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });

  readonly loading = signal(false);
  readonly errorMsg = signal<string | null>(null);
  readonly noDispatchYet = signal(false);
  readonly tracking = signal<GETCustomerTrackingBookingsBookingIdResponse | null>(null);

  readonly quotesLoading = signal(false);
  readonly quotesError = signal<string | null>(null);
  readonly pickupQuotes = signal<LogisticsQuoteOption[]>([]);
  readonly returnQuotesLoading = signal(false);
  readonly returnQuotesError = signal<string | null>(null);
  readonly returnQuotes = signal<LogisticsQuoteOption[]>([]);
  readonly showRiderChatInfo = signal(false);

  readonly pinControl = new FormControl('');
  readonly notesControl = new FormControl('');
  readonly actionBusy = signal(false);
  readonly actionMsg = signal<string | null>(null);
  readonly actionError = signal(false);
  readonly deliveryHoldUntil = signal<string | null>(null);
  readonly deliveryTransactionRef = signal<string | null>(null);

  readonly isReturnLeg = computed(() => this.tracking()?.leg === 'provider_to_customer');

  readonly returnAddress = computed(() => {
    const bk = this.booking();
    return bk?.deliveryAddress ?? bk?.address;
  });

  readonly safeTrackingUrl = computed(() => sanitizeExternalHttpsUrl(this.tracking()?.trackingUrl));
  readonly safeChatUrl = computed(() => sanitizeExternalHttpsUrl(this.tracking()?.chatChannelId));
  readonly safeRiderPhotoUrl = computed(() => {
    const raw = this.tracking()?.riderPhotoUrl ?? this.cachedRiderDetails()?.photoUrl;
    return sanitizeExternalHttpsUrl(raw);
  });

  private readonly cachedRiderDetails = computed<DispatchRiderInfo | null>(() => {
    const id = this.bookingId();
    const backendId = this.booking()?.backendBookingId;
    return (
      this.logistics.riderDetailsByBooking()[id] ??
      (backendId ? this.logistics.riderDetailsByBooking()[backendId] : null) ??
      null
    );
  });

  readonly hasPickupCoords = computed(() => {
    const addr = this.booking()?.address;
    return (
      typeof addr?.latitude === 'number' &&
      Number.isFinite(addr.latitude) &&
      typeof addr?.longitude === 'number' &&
      Number.isFinite(addr.longitude)
    );
  });

  readonly hasReturnCoords = computed(() => {
    const addr = this.returnAddress();
    return (
      typeof addr?.latitude === 'number' &&
      Number.isFinite(addr.latitude) &&
      typeof addr?.longitude === 'number' &&
      Number.isFinite(addr.longitude)
    );
  });

  readonly hasBranchCoords = computed(() => {
    const bk = this.booking();
    const prov = this.provider();
    const lat = bk?.branchLatitude ?? prov?.facilityAddress.latitude;
    const lng = bk?.branchLongitude ?? prov?.facilityAddress.longitude;
    return (
      typeof lat === 'number' &&
      Number.isFinite(lat) &&
      typeof lng === 'number' &&
      Number.isFinite(lng)
    );
  });

  readonly hasOriginCoords = computed(() =>
    this.isReturnLeg() ? this.hasBranchCoords() : this.hasPickupCoords(),
  );

  readonly hasRiderCoords = computed(() => {
    const loc = this.tracking()?.riderLocation;
    return (
      Boolean(loc) &&
      typeof loc?.latitude === 'number' &&
      Number.isFinite(loc.latitude) &&
      typeof loc?.longitude === 'number' &&
      Number.isFinite(loc.longitude)
    );
  });

  readonly hasAnyMapCoordinates = computed(
    () =>
      this.hasPickupCoords() ||
      this.hasReturnCoords() ||
      this.hasBranchCoords() ||
      this.hasRiderCoords(),
  );

  readonly mapCenterLat = computed(() => {
    if (this.isReturnLeg()) {
      return this.returnAddress()?.latitude ?? this.mapPickupPin().latitude ?? null;
    }
    return this.booking()?.address?.latitude ?? null;
  });

  readonly mapCenterLng = computed(() => {
    if (this.isReturnLeg()) {
      return this.returnAddress()?.longitude ?? this.mapPickupPin().longitude ?? null;
    }
    return this.booking()?.address?.longitude ?? null;
  });

  readonly mapPickupPin = computed<MapPin>(() => {
    const bk = this.booking();
    const prov = this.provider();
    if (this.isReturnLeg()) {
      const lat = bk?.branchLatitude ?? prov?.facilityAddress.latitude;
      const lng = bk?.branchLongitude ?? prov?.facilityAddress.longitude;
      return {
        label: this.providerBranchName(),
        area: prov?.facilityAddress.area || '',
        x: 50,
        y: 50,
        latitude: typeof lat === 'number' && Number.isFinite(lat) ? lat : undefined,
        longitude: typeof lng === 'number' && Number.isFinite(lng) ? lng : undefined,
      };
    }
    return {
      label: 'Pickup origin',
      area: bk?.address.area || '',
      x: 50,
      y: 50,
      latitude: bk?.address.latitude,
      longitude: bk?.address.longitude,
    };
  });

  readonly mapDestinationPin = computed<MapPin | null>(() => {
    const bk = this.booking();
    const prov = this.provider();
    if (this.isReturnLeg()) {
      const ret = this.returnAddress();
      if (
        !ret ||
        typeof ret.latitude !== 'number' ||
        !Number.isFinite(ret.latitude) ||
        typeof ret.longitude !== 'number' ||
        !Number.isFinite(ret.longitude)
      ) {
        return null;
      }
      return {
        label: 'Return destination',
        area: ret.area || '',
        x: 50,
        y: 50,
        latitude: ret.latitude,
        longitude: ret.longitude,
      };
    }
    const lat = bk?.branchLatitude ?? prov?.facilityAddress.latitude;
    const lng = bk?.branchLongitude ?? prov?.facilityAddress.longitude;
    if (
      typeof lat !== 'number' ||
      !Number.isFinite(lat) ||
      typeof lng !== 'number' ||
      !Number.isFinite(lng)
    ) {
      return null;
    }
    return {
      label: this.providerBranchName(),
      area: prov?.facilityAddress.area || '',
      x: 50,
      y: 50,
      latitude: lat,
      longitude: lng,
    };
  });

  readonly mapRiderPin = computed<MapRiderMarker | null>(() => {
    const tr = this.tracking();
    const loc = tr?.riderLocation;
    if (
      !tr ||
      !loc ||
      typeof loc.latitude !== 'number' ||
      !Number.isFinite(loc.latitude) ||
      typeof loc.longitude !== 'number' ||
      !Number.isFinite(loc.longitude)
    ) {
      return null;
    }
    return {
      name: tr.riderName?.trim() || 'Rider',
      x: 50,
      y: 50,
      latitude: loc.latitude,
      longitude: loc.longitude,
    };
  });

  readonly mapUnavailableBanner = computed(() => {
    if (this.isGpsUnavailable()) {
      return 'Rider GPS position unavailable';
    }
    if (this.isLocationStale()) {
      return 'Rider GPS update is stale';
    }
    return null;
  });

  readonly pickupAddressText = computed(() => {
    const addr = this.booking()?.address;
    if (!addr) return 'Confirmed booking address';
    return (
      addr.formattedAddress ||
      [addr.street, addr.area, addr.city].filter(Boolean).join(', ') ||
      'Confirmed booking address'
    );
  });

  readonly returnAddressText = computed(() => {
    const addr = this.returnAddress();
    if (!addr) return 'Confirmed return address';
    return (
      addr.formattedAddress ||
      [addr.street, addr.area, addr.city].filter(Boolean).join(', ') ||
      'Confirmed return address'
    );
  });

  readonly providerBranchName = computed(() => {
    const bk = this.booking();
    const prov = this.provider();
    return bk?.branchName || prov?.name || 'Assigned provider branch';
  });

  readonly providerBranchAddress = computed(() => {
    const bk = this.booking();
    const prov = this.provider();
    return (
      bk?.branchAddress ||
      [prov?.facilityAddress.street, prov?.facilityAddress.area, prov?.facilityAddress.city]
        .filter(Boolean)
        .join(', ') ||
      ''
    );
  });

  readonly pickupQuoteLabel = computed(() => {
    const quotes = this.pickupQuotes();
    if (quotes.length > 0) {
      return this.store.formatNgn(Math.round(quotes[0].deliveryFeeKobo / 100));
    }
    const bk = this.booking();
    if (bk?.pickupFeeKobo && bk.pickupFeeKobo > 0) {
      return this.store.formatNgn(Math.round(bk.pickupFeeKobo / 100));
    }
    if (bk?.deliveryFeeKobo && bk.deliveryFeeKobo > 0) {
      return this.store.formatNgn(Math.round(bk.deliveryFeeKobo / 100));
    }
    if (bk && bk.pickupFee > 0) {
      return this.store.formatNgn(bk.pickupFee);
    }
    return 'Managed by backend';
  });

  readonly returnQuoteLabel = computed(() => {
    const quotes = this.returnQuotes();
    if (quotes.length > 0) {
      return this.store.formatNgn(Math.round(quotes[0].deliveryFeeKobo / 100));
    }
    const bk = this.booking();
    if (bk?.returnFeeKobo && bk.returnFeeKobo > 0) {
      return this.store.formatNgn(Math.round(bk.returnFeeKobo / 100));
    }
    if (bk && bk.deliveryFee > 0) {
      return this.store.formatNgn(bk.deliveryFee);
    }
    return 'Pending quote';
  });

  readonly returnDispatchRow = computed(() => {
    const dispatches = this.booking()?.backendDispatches ?? [];
    for (let i = dispatches.length - 1; i >= 0; i--) {
      if (String(dispatches[i]?.['leg'] ?? '').toLowerCase() === 'provider_to_customer') {
        return dispatches[i];
      }
    }
    return null;
  });

  readonly returnDispatchStatusLabel = computed(() => {
    const row = this.returnDispatchRow();
    if (row && typeof row['status'] === 'string') {
      return String(row['status']).replaceAll('_', ' ');
    }
    const raw = (this.booking()?.backendStatus ?? '').toLowerCase();
    if (raw === 'ready_for_return') return 'Ready for return dispatch';
    if (raw === 'service_completed') return 'Service completed · Awaiting return';
    if (raw === 'completed' || raw === 'delivered') return 'Delivered';
    return 'Not yet dispatched';
  });

  readonly returnAllocationLabel = computed(() => {
    const row = this.returnDispatchRow();
    if (row && typeof row['allocation_status'] === 'string') {
      return String(row['allocation_status']).replaceAll('_', ' ');
    }
    const bk = this.booking();
    if (bk?.returnFeeKobo && bk.returnFeeKobo > 0 && bk.paymentStatus === 'paid') {
      return 'Funded with order';
    }
    return bk?.allocationStatus ? bk.allocationStatus.replaceAll('_', ' ') : 'Pending return leg';
  });

  readonly isDeliveryConfirmed = computed(() => {
    const bk = this.booking();
    if (!bk) return false;
    const raw = (bk.backendStatus ?? '').toLowerCase();
    const trStatus = (this.tracking()?.status ?? '').toLowerCase();
    return (
      bk.status === 'completed' ||
      raw === 'completed' ||
      raw === 'delivered' ||
      (this.isReturnLeg() && (trStatus === 'delivered' || trStatus === 'items_delivered_to_recipient'))
    );
  });

  readonly allocationStatusLabel = computed(() => {
    const tr = this.tracking();
    const bk = this.booking();
    const cachedAlloc =
      this.logistics.allocationStatusByBooking()[this.bookingId()] ??
      (bk?.backendBookingId ? this.logistics.allocationStatusByBooking()[bk.backendBookingId] : null);
    const dispatchAlloc = this.extractDispatchField('allocation_status');
    const raw = tr?.allocationStatus || bk?.allocationStatus || cachedAlloc || dispatchAlloc;
    if (raw) return String(raw).replaceAll('_', ' ');
    return bk?.paymentStatus === 'paid' ? 'Funded with order' : 'Awaiting payment';
  });

  readonly dispatchStatusLabel = computed(() => {
    const tr = this.tracking();
    if (tr?.status) return this.statusLabel(tr.status);
    if (this.noDispatchYet()) return 'Awaiting dispatch';
    return 'Pending';
  });

  readonly hasAssignedRider = computed(() => Boolean(this.tracking()?.riderName?.trim()));

  readonly riderInitials = computed(() => {
    const name = this.tracking()?.riderName?.trim() || 'R';
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  });

  readonly vehicleLabel = computed(() => {
    const tr = this.tracking();
    const cached = this.cachedRiderDetails();
    const type = tr?.vehicleType ?? cached?.vehicleType ?? this.extractDispatchField('vehicle_type');
    const plate =
      tr?.vehiclePlate ?? cached?.vehiclePlate ?? this.extractDispatchField('vehicle_plate');
    return [type, plate].filter(Boolean).join(' · ');
  });

  readonly etaLabel = computed(() => {
    const tr = this.tracking();
    if (!tr) return 'Awaiting update';
    const raw =
      tr.leg === 'provider_to_customer'
        ? tr.estimatedDeliveryArrival || tr.estimatedPickupArrival
        : tr.estimatedPickupArrival || tr.estimatedDeliveryArrival;
    return raw ? this.formatTimestamp(raw) : 'Awaiting ETA from dispatcher';
  });

  readonly lastLocationUpdateLabel = computed(() => {
    const ts = this.tracking()?.riderLocation?.updatedAt;
    return ts ? this.formatTimestamp(ts) : null;
  });

  readonly isGpsUnavailable = computed(() => {
    const tr = this.tracking();
    if (!tr) return false;
    return !this.hasRiderCoords();
  });

  readonly isLocationStale = computed(() => {
    const tr = this.tracking();
    if (!tr || !this.hasRiderCoords()) return false;
    const raw = tr.riderLocation?.updatedAt;
    if (!raw) return true;
    const parsed = Date.parse(raw);
    if (!Number.isFinite(parsed)) return false;
    return Date.now() - parsed > STALE_LOCATION_THRESHOLD_MS;
  });

  readonly isNoRiderAssigned = computed(() => {
    const tr = this.tracking();
    if (!tr) return false;
    if (this.isDispatchFailed() || this.isDispatchCancelled() || this.isRiderReassigning()) {
      return false;
    }
    const s = String(tr.status || '').toLowerCase();
    return (
      !tr.riderName?.trim() ||
      s === 'pending' ||
      s === 'finding_rider' ||
      s === 'dispatch_requested' ||
      s === 'searching' ||
      s === 'queued'
    );
  });

  readonly isRiderReassigning = computed(() => {
    const s = String(this.tracking()?.status || '').toLowerCase();
    return s.includes('reassign');
  });

  readonly isDispatchFailed = computed(() => {
    const s = String(this.tracking()?.status || '').toLowerCase();
    return s.includes('fail') || s === 'error' || s === 'expired';
  });

  readonly isDispatchCancelled = computed(() => {
    const s = String(this.tracking()?.status || '').toLowerCase();
    return s.includes('cancel');
  });

  readonly isPickupConfirmed = computed(() => {
    const tr = this.tracking();
    const bk = this.booking();
    if (tr?.pickupConfirmedAt || bk?.pickupConfirmedAt) return true;
    const s = String(tr?.status || '').toLowerCase();
    return (
      s === 'picked_up' ||
      s === 'items_collected' ||
      s === 'in_transit' ||
      s === 'items_in_transit' ||
      s === 'delivered' ||
      s === 'items_delivered_to_provider' ||
      s === 'completed'
    );
  });

  readonly pickupConfirmedTimestamp = computed(() => {
    return (
      this.tracking()?.pickupConfirmedAt ??
      this.booking()?.pickupConfirmedAt ??
      this.extractDispatchField('pickup_confirmed_at') ??
      null
    );
  });

  readonly canLoadQuotes = computed(() => {
    const bk = this.booking();
    return Boolean(bk && bk.pickupDeliveryIncluded && bk.status !== 'cancelled');
  });

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const nextId = params.get('bookingId') ?? '';
      if (nextId && nextId !== this.bookingId()) {
        this.bookingId.set(nextId);
        this.tracking.set(null);
        this.pickupQuotes.set([]);
        this.errorMsg.set(null);
        this.noDispatchYet.set(false);
        void this.loadTracking();
      }
    });
    void this.loadTracking();
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.routeSub = null;
  }

  legLabel(leg: string): string {
    return leg === 'provider_to_customer' ? 'Return delivery' : 'Pickup to provider';
  }

  statusLabel(status: string): string {
    return String(status || 'pending').replaceAll('_', ' ');
  }

  formatTimestamp(raw: string): string {
    const ms = Date.parse(raw);
    if (!Number.isFinite(ms)) return raw;
    return new Date(ms).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  async loadTracking(): Promise<void> {
    const id = this.booking()?.backendBookingId ?? this.bookingId();
    if (!id) return;
    if (!this.api.hasLiveSession()) {
      this.errorMsg.set('Please sign in to view live order tracking.');
      return;
    }
    this.loading.set(true);
    this.errorMsg.set(null);
    this.noDispatchYet.set(false);
    try {
      const [trackResult] = await Promise.allSettled([
        this.api.trackBooking(id),
        this.store.refreshBookingFromBackend(id),
      ]);

      if (trackResult.status === 'fulfilled') {
        this.tracking.set(trackResult.value);
        this.noDispatchYet.set(false);
      } else {
        const err = trackResult.reason;
        const isNotFound = err instanceof CustomerApiError && err.apiError.statusCode === 404;
        this.noDispatchYet.set(isNotFound);
        this.errorMsg.set(
          isNotFound
            ? 'No active rider dispatch was found for this booking yet.'
            : formatApiErrorMessage(err, 'Could not refresh live tracking right now.'),
        );
      }
    } finally {
      this.loading.set(false);
    }
  }

  async fetchPickupQuotes(): Promise<void> {
    const id = this.booking()?.backendBookingId ?? this.bookingId();
    if (!id || this.quotesLoading()) return;
    this.quotesLoading.set(true);
    this.quotesError.set(null);
    const res = await this.logistics.loadQuotes(id, 'customer_to_provider');
    this.quotesLoading.set(false);
    if (!res.ok) {
      this.quotesError.set(res.error ?? 'Could not load pickup quotes.');
      return;
    }
    this.pickupQuotes.set(res.quotes);
    if (res.quotes.length === 0) {
      this.quotesError.set('No pickup quotes are available right now.');
    }
  }

  async fetchReturnQuotes(): Promise<void> {
    const id = this.booking()?.backendBookingId ?? this.bookingId();
    if (!id || this.returnQuotesLoading()) return;
    this.returnQuotesLoading.set(true);
    this.returnQuotesError.set(null);
    const res = await this.logistics.loadQuotes(id, 'provider_to_customer');
    this.returnQuotesLoading.set(false);
    if (!res.ok) {
      this.returnQuotesError.set(res.error ?? 'Could not load return delivery quotes.');
      return;
    }
    this.returnQuotes.set(res.quotes);
    if (res.quotes.length === 0) {
      this.returnQuotesError.set('No return delivery quotes are available right now.');
    }
  }

  async confirmPickup(): Promise<void> {
    const id = this.booking()?.backendBookingId ?? this.bookingId();
    if (!id || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.actionMsg.set(null);
    this.actionError.set(false);
    try {
      const pin = this.pinControl.value?.trim() || undefined;
      const notes = this.notesControl.value?.trim() || undefined;
      await this.api.confirmLogisticsPickup(id, {pin, notes});
      this.actionMsg.set('Pickup confirmed with server.');
      await this.loadTracking();
    } catch (err: unknown) {
      this.actionError.set(true);
      this.actionMsg.set(formatApiErrorMessage(err, 'Could not confirm pickup.'));
    } finally {
      this.actionBusy.set(false);
    }
  }

  async confirmDelivery(): Promise<void> {
    const id = this.booking()?.backendBookingId ?? this.bookingId();
    if (!id || this.actionBusy()) return;
    this.actionBusy.set(true);
    this.actionMsg.set(null);
    this.actionError.set(false);
    try {
      const res = await this.store.confirmDeliveryWithBackend(id, {
        pin: this.pinControl.value ?? undefined,
        notes: this.notesControl.value ?? undefined,
      });
      if (!res.ok) {
        this.actionError.set(true);
        this.actionMsg.set(res.error ?? 'Could not confirm delivery.');
        return;
      }
      if (res.holdUntil) this.deliveryHoldUntil.set(res.holdUntil);
      if (res.transactionRef) this.deliveryTransactionRef.set(res.transactionRef);
      this.actionMsg.set('Delivery confirmed. Booking completed and payout hold started.');
      await this.loadTracking();
    } finally {
      this.actionBusy.set(false);
    }
  }

  private extractDispatchField(key: string): string | null {
    const dispatches = this.booking()?.backendDispatches;
    if (!Array.isArray(dispatches) || dispatches.length === 0) return null;
    for (let i = dispatches.length - 1; i >= 0; i--) {
      const val = dispatches[i]?.[key];
      if (typeof val === 'string' && val.trim()) {
        return val.trim();
      }
    }
    return null;
  }
}
