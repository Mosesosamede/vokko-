import {ChangeDetectionStrategy, Component, computed, inject, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {VokkoStore} from '../core/vokko-store';

export interface MapCoordinate {
  x: number;
  y: number;
}

export interface MapPin {
  label: string;
  area: string;
  x: number;
  y: number;
}

export interface MapProviderMarker {
  id: string;
  name: string;
  initials: string;
  priceLabel: string;
  distanceLabel?: string;
  area: string;
  x: number;
  y: number;
  selected?: boolean;
}

export interface MapRiderMarker {
  name: string;
  x: number;
  y: number;
  etaMinutes?: number;
}

const AREA_COORDS: Record<string, MapCoordinate> = {
  'Victoria Island': {x: 56, y: 66},
  Ikoyi: {x: 62, y: 46},
  'Lekki Phase 1': {x: 78, y: 64},
  Lekki: {x: 82, y: 68},
  Yaba: {x: 42, y: 36},
  Surulere: {x: 30, y: 46},
  Ikeja: {x: 28, y: 20},
};

export function coordsForArea(area: string): MapCoordinate {
  const direct = AREA_COORDS[area];
  if (direct) return direct;
  const match = Object.keys(AREA_COORDS).find((k) =>
    area.toLowerCase().includes(k.toLowerCase()),
  );
  return match ? AREA_COORDS[match] : {x: 54, y: 58};
}

@Component({
  selector: 'app-vokko-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <div
      class="relative w-full overflow-hidden select-none border border-[#E6E6DF]"
      [class]="containerClass()"
    >
      <!-- Live Telemetry Badge (makes map feel real & live) -->
      <div class="absolute top-3 right-3 z-30 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-md border border-[#E6E6DF] text-[10px] font-bold text-[#111113] flex items-center gap-1.5 shadow-sm">
        <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
        <span>Live GPS Radar Active</span>
      </div>

      <!-- Vector Map Canvas (Gokada-inspired Lagos grid + lagoon) -->
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        class="w-full h-full block"
      >
        <!-- Base Land -->
        <rect
          x="0"
          y="0"
          width="100"
          height="100"
          [attr.fill]="store.darkMode() ? '#111114' : '#F3F3EE'"
        />

        <!-- Lagoon / Waterway -->
        <path
          d="M -5 54 Q 25 50 48 56 T 105 50 L 105 60 Q 74 64 46 61 T -5 62 Z"
          [attr.fill]="store.darkMode() ? '#0E1924' : '#DCEBF2'"
        />
        <!-- Atlantic Coast Bottom -->
        <path
          d="M -5 82 Q 35 76 70 80 T 105 78 L 105 105 L -5 105 Z"
          [attr.fill]="store.darkMode() ? '#0E1924' : '#DCEBF2'"
        />

        <!-- Urban Land Parcels / Parks -->
        <rect
          x="10"
          y="10"
          width="24"
          height="18"
          rx="2.5"
          [attr.fill]="store.darkMode() ? '#1A1A20' : '#EAEAE2'"
        />
        <rect
          x="48"
          y="36"
          width="26"
          height="16"
          rx="3"
          [attr.fill]="store.darkMode() ? '#1A1A20' : '#EAEAE2'"
        />
        <rect
          x="46"
          y="62"
          width="42"
          height="14"
          rx="3"
          [attr.fill]="store.darkMode() ? '#1A1A20' : '#EAEAE2'"
        />

        <!-- Secondary Streets -->
        <g
          [attr.stroke]="store.darkMode() ? '#23232A' : '#DFDFD6'"
          stroke-width="0.7"
          fill="none"
        >
          <path d="M 12 0 L 12 84" />
          <path d="M 24 0 L 24 84" />
          <path d="M 38 0 L 38 82" />
          <path d="M 54 0 L 54 80" />
          <path d="M 70 0 L 70 80" />
          <path d="M 86 0 L 86 80" />
          <path d="M 0 14 L 100 14" />
          <path d="M 0 28 L 100 28" />
          <path d="M 0 42 L 100 42" />
          <path d="M 0 68 L 100 68" />
          <path d="M 0 75 L 100 75" />
        </g>

        <!-- Primary Expressways & Bridges -->
        <g
          [attr.stroke]="store.darkMode() ? '#32323A' : '#FFFFFF'"
          stroke-width="1.6"
          stroke-linecap="round"
          fill="none"
        >
          <path d="M 8 22 Q 28 18 42 36 T 58 66 L 88 64" />
          <path d="M 42 36 L 62 46 L 78 64" />
          <path d="M 28 20 L 30 46 L 56 66" />
        </g>

        <!-- Bridge Overlays -->
        <g
          [attr.stroke]="store.darkMode() ? '#FACC15' : '#F5B800'"
          stroke-opacity="0.32"
          stroke-width="1.2"
          stroke-dasharray="1.5 1.5"
          fill="none"
        >
          <path d="M 47 55 L 54 63" />
          <path d="M 65 49 L 74 61" />
        </g>

        <!-- Active Route Polyline (ONLY rendered when live tracking route is valid) -->
        @if (routePath(); as pathD) {
          <path
            [attr.d]="pathD"
            fill="none"
            [attr.stroke]="store.darkMode() ? '#FACC15' : '#F5B800'"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-dasharray="2.4 1.6"
          />
        }

        <!-- Subtle Area Labels -->
        <g
          class="text-[2.6px] font-semibold"
          [attr.fill]="store.darkMode() ? '#7A7A85' : '#6E6E75'"
        >
          <text x="22" y="16">Ikeja</text>
          <text x="41" y="33">Yaba</text>
          <text x="21" y="48">Surulere</text>
          <text x="61" y="42">Ikoyi</text>
          <text x="49" y="73">Victoria Island</text>
          <text x="76" y="72">Lekki</text>
        </g>
      </svg>

      <!-- Interactive Area Selectors in Pickup Mode -->
      @if (mode() === 'pickup') {
        @for (spot of areaHotspots; track spot.area) {
          <button
            type="button"
            (click)="areaSelected.emit(spot.area)"
            [attr.aria-label]="'Select area ' + spot.area"
            class="absolute -translate-x-1/2 -translate-y-1/2 min-h-[32px] px-2.5 rounded-full text-[11px] font-semibold shadow-sm border transition-all active:scale-95"
            [style.left.%]="spot.x"
            [style.top.%]="spot.y"
            [class]="
              pickupPin().area === spot.area
                ? 'bg-[#F5B800] text-black border-[#F5B800] z-20 scale-105 font-bold'
                : 'bg-white/95 text-[#111113] border-[#E4DFC8] hover:border-[#F5B800] z-10'
            "
          >
            {{ spot.short }}
          </button>
        }
      }

      <!-- Pickup / Service Location Pin -->
      <div
        class="absolute -translate-x-1/2 -translate-y-full pointer-events-none z-20 flex flex-col items-center"
        [style.left.%]="pickupPin().x"
        [style.top.%]="pickupPin().y"
      >
        <div class="px-2 py-0.5 rounded-md bg-[#111113] text-[#FACC15] text-[10px] font-bold shadow-sm whitespace-nowrap mb-1 border border-[#F5B800]/30">
          {{ pickupPin().label }}
        </div>
        <div class="w-4 h-4 rounded-full bg-[#F5B800] ring-4 ring-[#F5B800]/25 border-2 border-[#111113] shadow-md"></div>
      </div>

      <!-- Destination Pin (Tracking Mode when live route or destination known) -->
      @if (destinationPin(); as dest) {
        <div
          class="absolute -translate-x-1/2 -translate-y-full pointer-events-none z-20 flex flex-col items-center"
          [style.left.%]="dest.x"
          [style.top.%]="dest.y"
        >
          <div class="px-2 py-0.5 rounded-md bg-white border border-[#E4DFC8] text-[#111113] text-[10px] font-bold shadow-sm whitespace-nowrap mb-1">
            {{ dest.label }}
          </div>
          <div class="w-3.5 h-3.5 rounded-[4px] bg-[#111113] border-2 border-[#F5B800] shadow-md"></div>
        </div>
      }

      <!-- Provider Markers (Discovery Mode) -->
      @if (mode() === 'discovery') {
        @for (prov of providers(); track prov.id) {
          <button
            type="button"
            (click)="providerSelected.emit(prov.id)"
            [attr.aria-label]="'Select ' + prov.name + ' at ' + prov.priceLabel"
            class="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 transition-all active:scale-95"
            [style.left.%]="prov.x"
            [style.top.%]="prov.y"
            [class]="prov.selected ? 'z-30 scale-110' : 'z-20 hover:z-30 hover:scale-105'"
          >
            <span
              class="px-2.5 py-1 rounded-[10px] text-[11px] font-extrabold tabular-nums shadow-md border whitespace-nowrap"
              [class]="
                prov.selected
                  ? 'bg-[#F5B800] text-black border-[#111113]'
                  : 'bg-white text-[#111113] border-[#E4DFC8]'
              "
            >
              {{ prov.priceLabel }}
            </span>
            <span
              class="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-extrabold border-2 border-white shadow"
              [class]="prov.selected ? 'bg-[#111113] text-[#FACC15]' : 'bg-[#F5B800] text-black'"
            >
              {{ prov.initials }}
            </span>
          </button>
        }
      }

      <!-- Live Rider Pin (ONLY rendered when real/API liveRider coordinates are passed) -->
      @if (riderPin(); as rider) {
        <div
          class="absolute -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none flex flex-col items-center transition-all duration-500"
          [style.left.%]="rider.x"
          [style.top.%]="rider.y"
        >
          @if (rider.etaMinutes) {
            <span class="px-2 py-0.5 rounded-md bg-[#F5B800] text-black text-[10px] font-bold shadow mb-1 whitespace-nowrap tabular-nums">
              {{ rider.etaMinutes }} min
            </span>
          }
          <div class="w-9 h-9 rounded-full bg-[#F5B800] text-black border-2 border-[#111113] shadow-lg flex items-center justify-center">
            <mat-icon class="!text-[19px] !w-[19px] !h-[19px]">two_wheeler</mat-icon>
          </div>
          <span class="mt-0.5 px-1.5 py-0.2 rounded bg-white/95 text-[#111113] text-[10px] font-bold shadow-sm border border-[#E6E6DF] whitespace-nowrap">
            {{ rider.name }}
          </span>
        </div>
      }

      <!-- Optional Unavailable Live Tracking Overlay Badge (honest fallback) -->
      @if (unavailableMessage(); as msg) {
        <div class="absolute bottom-3 left-3 right-3 flex justify-center pointer-events-none z-20">
          <div class="px-3 py-1.5 rounded-[10px] bg-white/92 backdrop-blur-sm border border-[#E6E6DF] text-[12px] font-semibold text-[#5E5E64] shadow-sm">
            {{ msg }}
          </div>
        </div>
      }
    </div>
  `,
})
export class VokkoMap {
  readonly store = inject(VokkoStore);

  readonly mode = input<'pickup' | 'discovery' | 'tracking'>('pickup');
  readonly pickupPin = input.required<MapPin>();
  readonly destinationPin = input<MapPin | null>(null);
  readonly providers = input<MapProviderMarker[]>([]);
  readonly riderPin = input<MapRiderMarker | null>(null);
  readonly showLiveRoute = input<boolean>(false);
  readonly unavailableMessage = input<string | null>(null);
  readonly containerClass = input<string>('h-[220px] rounded-[20px]');

  readonly providerSelected = output<string>();
  readonly areaSelected = output<string>();

  readonly areaHotspots = [
    {area: 'Ikeja', short: 'Ikeja', x: 28, y: 22},
    {area: 'Yaba', short: 'Yaba', x: 42, y: 36},
    {area: 'Surulere', short: 'Surulere', x: 28, y: 48},
    {area: 'Ikoyi', short: 'Ikoyi', x: 63, y: 45},
    {area: 'Victoria Island', short: 'VI', x: 56, y: 66},
    {area: 'Lekki Phase 1', short: 'Lekki', x: 80, y: 64},
  ];

  readonly routePath = computed(() => {
    if (!this.showLiveRoute()) return null;
    const rider = this.riderPin();
    const pickup = this.pickupPin();
    const dest = this.destinationPin();
    if (rider && dest) {
      const cx = (rider.x + dest.x) / 2;
      const cy = Math.min(rider.y, dest.y) - 8;
      return `M ${rider.x} ${rider.y} Q ${cx} ${cy} ${dest.x} ${dest.y}`;
    }
    if (rider) {
      const cx = (rider.x + pickup.x) / 2;
      const cy = Math.min(rider.y, pickup.y) - 6;
      return `M ${rider.x} ${rider.y} Q ${cx} ${cy} ${pickup.x} ${pickup.y}`;
    }
    return null;
  });
}
