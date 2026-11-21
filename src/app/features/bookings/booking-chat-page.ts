import {ChangeDetectionStrategy, Component, computed, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {VokkoStore} from '../../core/vokko-store';
import {ProviderCallModal} from '../../shared/provider-call-modal';

@Component({
  selector: 'app-booking-chat-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, ReactiveFormsModule, RouterLink, ProviderCallModal],
  template: `
    <div class="min-h-screen bg-[#F8FAF9] flex flex-col">
      @if (booking(); as bk) {
        @if (provider(); as prov) {
          <!-- Chat Header with Back & Direct Call -->
          <header class="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E8EEEB]">
            <div class="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
              <div class="flex items-center gap-2.5 min-w-0">
                <a
                  [routerLink]="['/bookings', bk.id]"
                  aria-label="Back to booking details"
                  class="-ml-1 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#17211D] hover:bg-[#E6F4EF] shrink-0"
                >
                  <mat-icon>arrow_back</mat-icon>
                </a>
                <div
                  class="w-10 h-10 rounded-[11px] border border-[#E8EEEB] flex items-center justify-center font-bold text-[13px] text-[#087F5B] shrink-0"
                  [style.background-color]="prov.brandTint"
                >
                  {{ prov.initials }}
                </div>
                <div class="min-w-0">
                  <div class="flex items-center gap-1">
                    <h1 class="text-[15px] font-bold text-[#17211D] truncate">{{ prov.name }}</h1>
                    @if (prov.verified) {
                      <mat-icon class="!text-[15px] !w-[15px] !h-[15px] text-[#087F5B] shrink-0">
                        verified
                      </mat-icon>
                    }
                  </div>
                  <p class="text-[12px] text-[#75827C] truncate tabular-nums">
                    {{ bk.reference }} · Replies in a few mins
                  </p>
                </div>
              </div>

              <button
                type="button"
                (click)="showCallModal.set(true)"
                class="h-10 px-3.5 rounded-[12px] bg-[#E6F4EF] hover:bg-[#B7E4D4]/70 text-[#087F5B] text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">call</mat-icon>
                <span>Call</span>
              </button>
            </div>
          </header>

          <!-- Context Strip -->
          <div class="bg-[#E6F4EF]/65 border-b border-[#B7E4D4]/70">
            <div class="max-w-3xl mx-auto px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span class="font-semibold text-[#17211D]">
                {{ bk.serviceName }} · {{ bk.scheduledDate }} ({{ bk.scheduledSlot }})
              </span>
              <span class="font-semibold text-[#087F5B] tabular-nums">
                @if (bk.pickupDeliveryIncluded) {
                  Pickup & delivery included · Total {{ store.formatNgn(store.getBookingTotal(bk)) }}
                } @else {
                  Total {{ store.formatNgn(store.getBookingTotal(bk)) }}
                }
              </span>
            </div>
          </div>

          <!-- Message Thread -->
          <main class="flex-1 max-w-3xl w-full mx-auto px-5 py-5 pb-40 space-y-3">
            @for (msg of messages(); track msg.id) {
              <div
                class="flex flex-col"
                [class]="msg.sender === 'customer' ? 'items-end' : 'items-start'"
              >
                <div
                  class="max-w-[82%] rounded-[18px] px-4 py-3 text-[14px] leading-relaxed"
                  [class]="
                    msg.sender === 'customer'
                      ? 'bg-[#087F5B] text-white rounded-br-[6px]'
                      : 'bg-white border border-[#E8EEEB] text-[#17211D] rounded-bl-[6px]'
                  "
                >
                  <p>{{ msg.text }}</p>
                </div>
                <span class="text-[11px] text-[#75827C] mt-1 px-1 tabular-nums">
                  {{ msg.senderName }} · {{ msg.timestamp }}
                </span>
              </div>
            } @empty {
              <div class="bg-white border border-[#E8EEEB] rounded-[16px] p-6 text-center space-y-2 mt-6">
                <mat-icon class="!text-[32px] !w-8 !h-8 text-[#087F5B]">chat_bubble_outline</mat-icon>
                <p class="text-[15px] font-semibold text-[#17211D]">Start chatting with {{ prov.name }}</p>
                <p class="text-[13px] text-[#75827C]">
                  Coordinate arrival, gate access, or pickup & delivery instructions directly in the app.
                </p>
              </div>
            }
          </main>

          <!-- Quick Replies + Message Composer -->
          <div class="fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E8EEEB] px-4 py-3 pb-safe">
            <div class="max-w-3xl mx-auto space-y-2.5">
              <div class="flex items-center gap-2 overflow-x-auto no-scrollbar">
                @for (chip of quickReplies(); track chip) {
                  <button
                    type="button"
                    (click)="sendQuickReply(chip)"
                    class="h-8 px-3 rounded-full bg-[#F8FAF9] hover:bg-[#E6F4EF] border border-[#E8EEEB] text-[12px] font-medium text-[#17211D] whitespace-nowrap shrink-0 transition-colors"
                  >
                    {{ chip }}
                  </button>
                }
              </div>

              <form [formGroup]="chatForm" (ngSubmit)="sendMessage()" class="flex items-center gap-2">
                <input
                  type="text"
                  formControlName="message"
                  aria-label="Write a message to provider"
                  placeholder="Write a message..."
                  class="flex-1 h-[48px] px-4 rounded-[14px] bg-[#F8FAF9] border border-[#E1E9E5] focus:bg-white focus:border-[#087F5B] focus:outline-none text-[14px] text-[#17211D]"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  class="h-[48px] px-4 rounded-[14px] bg-[#087F5B] hover:bg-[#066447] text-white font-semibold text-[14px] inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">send</mat-icon>
                  <span class="hidden sm:inline">Send</span>
                </button>
              </form>
            </div>
          </div>

          @if (showCallModal()) {
            <app-provider-call-modal
              [provider]="prov"
              [serviceName]="bk.serviceName"
              [bookingRef]="bk.reference"
              (closed)="showCallModal.set(false)"
            />
          }
        }
      } @else {
        <div class="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-3">
          <p class="text-[16px] font-semibold text-[#17211D]">Booking conversation not found.</p>
          <a
            routerLink="/bookings"
            class="h-11 px-5 rounded-[12px] bg-[#087F5B] text-white text-[14px] font-semibold inline-flex items-center"
          >
            Back to bookings
          </a>
        </div>
      }
    </div>
  `,
})
export class BookingChatPage {
  readonly store = inject(VokkoStore);
  private readonly route = inject(ActivatedRoute);

  readonly bookingId = signal(this.route.snapshot.paramMap.get('bookingId') ?? '');
  readonly showCallModal = signal(false);

  readonly booking = computed(() => this.store.getBooking(this.bookingId()));
  readonly provider = computed(() => {
    const bk = this.booking();
    return bk ? this.store.getProvider(bk.providerId) : undefined;
  });
  readonly messages = computed(() => this.store.getChatMessages(this.bookingId()));

  readonly quickReplies = computed(() => {
    const bk = this.booking();
    if (bk?.pickupDeliveryIncluded) {
      return [
        'Laundry bag is ready for pickup',
        'Confirming pickup & delivery time',
        'Please call at the gate',
        'Any ETA update?',
      ];
    }
    return [
      'I am available at the address',
      'Please call at the security gate',
      'Any ETA update?',
    ];
  });

  readonly chatForm = new FormGroup({
    message: new FormControl('', [Validators.required]),
  });

  constructor() {
    this.route.paramMap.subscribe((p) => {
      this.bookingId.set(p.get('bookingId') ?? '');
    });
  }

  sendMessage(): void {
    const raw = this.chatForm.controls.message.value ?? '';
    if (!raw.trim()) return;
    this.store.sendChatMessage(this.bookingId(), raw);
    this.chatForm.reset({message: ''});
  }

  sendQuickReply(text: string): void {
    this.store.sendChatMessage(this.bookingId(), text);
  }
}
