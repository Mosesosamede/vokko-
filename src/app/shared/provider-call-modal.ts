import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ProviderBrand} from '../core/models';

@Component({
  selector: 'app-provider-call-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <div
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="'Calling ' + provider().name"
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5"
    >
      <button
        type="button"
        (click)="endCall()"
        aria-label="Close call overlay"
        class="fixed inset-0 bg-[#17211D]/70 backdrop-blur-sm cursor-default"
      ></button>

      <div class="relative z-10 w-full max-w-md bg-[#17211D] text-white rounded-t-[28px] sm:rounded-[28px] p-6 pb-8 space-y-6 shadow-[0_20px_48px_rgba(0,0,0,0.35)]">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2 text-[12px] font-semibold text-[#B7E4D4]">
            <span class="w-2 h-2 rounded-full bg-[#16834A] animate-pulse"></span>
            <span>Vokko in-app call</span>
          </div>
          @if (bookingRef()) {
            <span class="text-[12px] text-white/70 tabular-nums">{{ bookingRef() }}</span>
          }
        </div>

        <div class="flex flex-col items-center text-center space-y-3 py-2">
          <div
            class="w-20 h-20 rounded-[22px] flex items-center justify-center text-[24px] font-extrabold text-[#087F5B] shadow-md"
            [style.background-color]="provider().brandTint"
          >
            {{ provider().initials }}
          </div>

          <div>
            <div class="flex items-center justify-center gap-1.5">
              <h2 class="text-[22px] font-bold text-white">{{ provider().name }}</h2>
              @if (provider().verified) {
                <mat-icon class="!text-[18px] !w-[18px] !h-[18px] text-[#B7E4D4]">verified</mat-icon>
              }
            </div>
            @if (serviceName()) {
              <p class="text-[13px] text-white/75 mt-0.5">{{ serviceName() }}</p>
            }
            <p class="text-[13px] text-[#B7E4D4] tabular-nums mt-1">{{ provider().phone }}</p>
          </div>

          <p class="text-[16px] font-semibold text-white tabular-nums pt-1">
            @if (connected()) {
              <span>Connected · {{ formattedDuration() }}</span>
            } @else {
              <span>Connecting to provider...</span>
            }
          </p>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <button
            type="button"
            (click)="muted.set(!muted())"
            class="py-3.5 px-2 rounded-[16px] flex flex-col items-center gap-1.5 transition-colors"
            [class]="muted() ? 'bg-white text-[#17211D]' : 'bg-white/10 text-white hover:bg-white/15'"
          >
            <mat-icon>{{ muted() ? 'mic_off' : 'mic' }}</mat-icon>
            <span class="text-[12px] font-semibold">{{ muted() ? 'Muted' : 'Mute' }}</span>
          </button>

          <button
            type="button"
            (click)="speaker.set(!speaker())"
            class="py-3.5 px-2 rounded-[16px] flex flex-col items-center gap-1.5 transition-colors"
            [class]="speaker() ? 'bg-white text-[#17211D]' : 'bg-white/10 text-white hover:bg-white/15'"
          >
            <mat-icon>{{ speaker() ? 'volume_up' : 'phone_in_talk' }}</mat-icon>
            <span class="text-[12px] font-semibold">{{ speaker() ? 'Speaker on' : 'Speaker' }}</span>
          </button>

          <a
            [href]="telHref()"
            class="py-3.5 px-2 rounded-[16px] bg-white/10 hover:bg-white/15 text-white flex flex-col items-center gap-1.5 transition-colors"
          >
            <mat-icon>dialpad</mat-icon>
            <span class="text-[12px] font-semibold">Phone dialer</span>
          </a>
        </div>

        <button
          type="button"
          (click)="endCall()"
          class="w-full h-[54px] rounded-[16px] bg-[#D64545] hover:bg-[#b83737] text-white text-[15px] font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <mat-icon>call_end</mat-icon>
          <span>End call</span>
        </button>
      </div>
    </div>
  `,
})
export class ProviderCallModal implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  readonly provider = input.required<ProviderBrand>();
  readonly serviceName = input<string>('');
  readonly bookingRef = input<string>('');
  readonly closed = output<void>();

  readonly connected = signal(false);
  readonly seconds = signal(0);
  readonly muted = signal(false);
  readonly speaker = signal(false);

  readonly telHref = computed(() => `tel:${this.provider().phone.replace(/\s+/g, '')}`);

  readonly formattedDuration = computed(() => {
    const total = this.seconds();
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  });

  ngOnInit(): void {
    if (typeof window === 'undefined') return;
    const connectTimer = window.setTimeout(() => {
      this.connected.set(true);
    }, 900);

    const tickInterval = window.setInterval(() => {
      if (this.connected()) {
        this.seconds.update((s) => s + 1);
      }
    }, 1000);

    this.destroyRef.onDestroy(() => {
      window.clearTimeout(connectTimer);
      window.clearInterval(tickInterval);
    });
  }

  endCall(): void {
    this.closed.emit();
  }
}
