import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import * as L from 'leaflet';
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
  latitude?: number;
  longitude?: number;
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
  latitude?: number;
  longitude?: number;
  selected?: boolean;
}

export interface MapRiderMarker {
  name: string;
  x: number;
  y: number;
  latitude?: number;
  longitude?: number;
  etaMinutes?: number;
}

export interface LatLngPoint {
  latitude: number;
  longitude: number;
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

const AREA_LAT_LNG: Record<string, LatLngPoint> = {
  'Victoria Island': {latitude: 6.4281, longitude: 3.4219},
  Ikoyi: {latitude: 6.4549, longitude: 3.4346},
  'Lekki Phase 1': {latitude: 6.4474, longitude: 3.4706},
  Lekki: {latitude: 6.4698, longitude: 3.5852},
  Yaba: {latitude: 6.5095, longitude: 3.3711},
  Surulere: {latitude: 6.4969, longitude: 3.3552},
  Ikeja: {latitude: 6.6018, longitude: 3.3515},
};

const DEFAULT_LAGOS_CENTER: LatLngPoint = {latitude: 6.5244, longitude: 3.3792};

export function coordsForArea(area: string): MapCoordinate {
  const direct = AREA_COORDS[area];
  if (direct) return direct;
  const match = Object.keys(AREA_COORDS).find((k) =>
    area.toLowerCase().includes(k.toLowerCase()),
  );
  return match ? AREA_COORDS[match] : {x: 54, y: 58};
}

function viewportCenterForArea(area: string): LatLngPoint {
  const direct = AREA_LAT_LNG[area];
  if (direct) return direct;
  const match = Object.keys(AREA_LAT_LNG).find((k) =>
    area.toLowerCase().includes(k.toLowerCase()),
  );
  return match ? AREA_LAT_LNG[match] : DEFAULT_LAGOS_CENTER;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@Component({
  selector: 'app-vokko-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <div
      class="relative w-full overflow-hidden border border-[#E6E6DF] bg-[#F3F3EE]"
      [class]="containerClass()"
    >
      <div #mapHost class="w-full h-full z-0"></div>

      @if (draggable()) {
        <div
          class="absolute top-2.5 left-2.5 z-[400] px-2.5 py-1 rounded-[10px] bg-white/95 backdrop-blur-sm border border-[#E6E6DF] text-[11px] font-semibold text-[#111113] shadow-sm pointer-events-none inline-flex items-center gap-1.5"
        >
          <mat-icon class="!text-[14px] !w-3.5 !h-3.5 text-[#8A5E00]">touch_app</mat-icon>
          <span>Tap map or drag pin to refine</span>
        </div>
      }

      @if (showAreaShortcuts()) {
        <div
          class="absolute bottom-2.5 left-2.5 right-2.5 z-[400] flex items-center gap-1.5 overflow-x-auto no-scrollbar pointer-events-auto"
        >
          @for (spot of areaHotspots; track spot.area) {
            <button
              type="button"
              (click)="onAreaShortcut(spot.area)"
              class="px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border shadow-sm whitespace-nowrap shrink-0 transition-colors"
              [class]="
                pickupPin().area === spot.area
                  ? 'bg-[#F5B800] text-black border-[#F5B800] font-bold'
                  : 'bg-white/95 text-[#111113] border-[#E4DFC8] hover:border-[#F5B800]'
              "
            >
              {{ spot.short }}
            </button>
          }
        </div>
      }

      @if (tileError()) {
        <div class="absolute bottom-2.5 left-2.5 right-2.5 z-[410] flex justify-center pointer-events-none">
          <div class="px-3 py-1.5 rounded-[10px] bg-white/95 border border-[#E4DFC8] text-[11px] font-semibold text-[#5E5E64] shadow-sm inline-flex items-center gap-1.5">
            <mat-icon class="!text-[14px] !w-3.5 !h-3.5 text-[#C78316]">wifi_off</mat-icon>
            <span>Map tiles could not load offline. Coordinates are still preserved.</span>
          </div>
        </div>
      }

      @if (unavailableMessage(); as msg) {
        <div class="absolute bottom-3 left-3 right-3 flex justify-center pointer-events-none z-[410]">
          <div class="px-3 py-1.5 rounded-[10px] bg-white/95 backdrop-blur-sm border border-[#E6E6DF] text-[12px] font-semibold text-[#5E5E64] shadow-sm">
            {{ msg }}
          </div>
        </div>
      }

      <button
        type="button"
        (click)="recenter()"
        aria-label="Center map on selected pin"
        class="absolute top-2.5 right-2.5 z-[400] w-9 h-9 rounded-[10px] bg-white/95 border border-[#E6E6DF] shadow-sm flex items-center justify-center text-[#111113] hover:border-[#F5B800]"
      >
        <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">my_location</mat-icon>
      </button>
    </div>
  `,
})
export class VokkoMap implements OnDestroy {
  readonly store = inject(VokkoStore);
  private readonly mapHost = viewChild.required<ElementRef<HTMLDivElement>>('mapHost');

  readonly mode = input<'pickup' | 'discovery' | 'tracking'>('pickup');
  readonly pickupPin = input.required<MapPin>();
  readonly latitude = input<number | null | undefined>(null);
  readonly longitude = input<number | null | undefined>(null);
  readonly zoom = input<number>(15);
  readonly draggable = input<boolean>(false);
  readonly showAreaShortcuts = input<boolean>(false);
  readonly destinationPin = input<MapPin | null>(null);
  readonly providers = input<MapProviderMarker[]>([]);
  readonly riderPin = input<MapRiderMarker | null>(null);
  readonly showLiveRoute = input<boolean>(false);
  readonly unavailableMessage = input<string | null>(null);
  readonly containerClass = input<string>('h-[220px] rounded-[20px]');

  readonly providerSelected = output<string>();
  readonly areaSelected = output<string>();
  readonly pinMoved = output<LatLngPoint>();

  readonly tileError = signal(false);

  private map: L.Map | null = null;
  private pickupMarker: L.Marker | null = null;
  private destMarker: L.Marker | null = null;
  private riderMarker: L.Marker | null = null;
  private providerLayer: L.LayerGroup | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private lastUserDragAt = 0;

  readonly areaHotspots = [
    {area: 'Ikeja', short: 'Ikeja'},
    {area: 'Yaba', short: 'Yaba'},
    {area: 'Surulere', short: 'Surulere'},
    {area: 'Ikoyi', short: 'Ikoyi'},
    {area: 'Victoria Island', short: 'VI'},
    {area: 'Lekki Phase 1', short: 'Lekki'},
  ];

  private hasFiniteCoords(lat?: number | null, lng?: number | null): boolean {
    return (
      typeof lat === 'number' &&
      Number.isFinite(lat) &&
      typeof lng === 'number' &&
      Number.isFinite(lng)
    );
  }

  readonly resolvedCenter = computed<LatLngPoint>(() => {
    const explicitLat = this.latitude();
    const explicitLng = this.longitude();
    if (this.hasFiniteCoords(explicitLat, explicitLng)) {
      return {latitude: Number(explicitLat), longitude: Number(explicitLng)};
    }
    const pin = this.pickupPin();
    if (this.hasFiniteCoords(pin.latitude, pin.longitude)) {
      return {latitude: Number(pin.latitude), longitude: Number(pin.longitude)};
    }
    if (this.mode() === 'tracking') {
      const rider = this.riderPin();
      if (rider && this.hasFiniteCoords(rider.latitude, rider.longitude)) {
        return {latitude: Number(rider.latitude), longitude: Number(rider.longitude)};
      }
      const dest = this.destinationPin();
      if (dest && this.hasFiniteCoords(dest.latitude, dest.longitude)) {
        return {latitude: Number(dest.latitude), longitude: Number(dest.longitude)};
      }
    }
    return viewportCenterForArea(pin.area || '');
  });

  constructor() {
    afterNextRender(() => {
      this.initMap();
    });

    effect(() => {
      const center = this.resolvedCenter();
      const pin = this.pickupPin();
      const isDraggable = this.draggable();
      const zoomLevel = this.zoom();
      const providers = this.providers();
      const dest = this.destinationPin();
      const rider = this.riderPin();
      const mode = this.mode();

      if (!this.map) return;
      const hasPickupCoords =
        this.hasFiniteCoords(this.latitude(), this.longitude()) ||
        this.hasFiniteCoords(pin.latitude, pin.longitude);
      if (mode === 'tracking' && !hasPickupCoords) {
        if (this.pickupMarker) {
          this.map.removeLayer(this.pickupMarker);
          this.pickupMarker = null;
        }
      } else {
        this.updatePickupMarker(center, pin.label, isDraggable, zoomLevel);
      }
      this.updateDestinationMarker(dest);
      this.updateRiderMarker(rider);
      this.updateProviderMarkers(providers);
      if (mode === 'tracking') {
        this.fitTrackingBounds(false);
      }
    });
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
    this.pickupMarker = null;
    this.destMarker = null;
    this.riderMarker = null;
    this.providerLayer = null;
  }

  recenter(): void {
    if (!this.map) return;
    if (this.mode() === 'tracking' && this.fitTrackingBounds(true)) {
      return;
    }
    const center = this.resolvedCenter();
    this.map.setView([center.latitude, center.longitude], Math.max(this.map.getZoom(), this.zoom()), {
      animate: true,
    });
  }

  private fitTrackingBounds(animate: boolean): boolean {
    if (!this.map) return false;
    const pts: L.LatLngExpression[] = [];
    if (this.pickupMarker) pts.push(this.pickupMarker.getLatLng());
    if (this.destMarker) pts.push(this.destMarker.getLatLng());
    if (this.riderMarker) pts.push(this.riderMarker.getLatLng());
    if (pts.length >= 2) {
      this.map.fitBounds(L.latLngBounds(pts), {padding: [40, 40], maxZoom: 16, animate});
      return true;
    }
    if (pts.length === 1) {
      this.map.setView(pts[0], Math.max(this.map.getZoom(), this.zoom()), {animate});
      return true;
    }
    return false;
  }

  onAreaShortcut(area: string): void {
    this.areaSelected.emit(area);
    const pt = viewportCenterForArea(area);
    if (this.map) {
      this.map.setView([pt.latitude, pt.longitude], 14, {animate: true});
    }
  }

  private ensureLeafletStyles(): void {
    if (typeof document === 'undefined') return;
    if (document.getElementById('vokko-leaflet-css')) return;
    const link = document.createElement('link');
    link.id = 'vokko-leaflet-css';
    link.rel = 'stylesheet';
    link.href = '/leaflet.css';
    document.head.appendChild(link);
  }

  private initMap(): void {
    const el = this.mapHost().nativeElement;
    if (!el || this.map) return;

    this.ensureLeafletStyles();

    const center = this.resolvedCenter();
    const map = L.map(el, {
      center: [center.latitude, center.longitude],
      zoom: this.zoom(),
      zoomControl: true,
      attributionControl: true,
    });

    const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    });

    tiles.on('tileerror', () => {
      this.tileError.set(true);
    });
    tiles.on('tileload', () => {
      if (this.tileError()) {
        this.tileError.set(false);
      }
    });
    tiles.addTo(map);

    map.on('click', (event: L.LeafletMouseEvent) => {
      if (!this.draggable()) return;
      const lat = event.latlng.lat;
      const lng = event.latlng.lng;
      this.lastUserDragAt = Date.now();
      this.pickupMarker?.setLatLng([lat, lng]);
      this.pinMoved.emit({latitude: lat, longitude: lng});
    });

    this.providerLayer = L.layerGroup().addTo(map);
    this.map = map;

    const pin = this.pickupPin();
    const hasPickupCoords =
      this.hasFiniteCoords(this.latitude(), this.longitude()) ||
      this.hasFiniteCoords(pin.latitude, pin.longitude);
    if (this.mode() !== 'tracking' || hasPickupCoords) {
      this.updatePickupMarker(center, pin.label, this.draggable(), this.zoom());
    }
    this.updateDestinationMarker(this.destinationPin());
    this.updateRiderMarker(this.riderPin());
    this.updateProviderMarkers(this.providers());
    if (this.mode() === 'tracking') {
      this.fitTrackingBounds(false);
    }

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.map?.invalidateSize({pan: false});
      });
      this.resizeObserver.observe(el);
    }

    setTimeout(() => this.map?.invalidateSize({pan: false}), 120);
  }

  private updatePickupMarker(
    center: LatLngPoint,
    label: string,
    isDraggable: boolean,
    zoomLevel: number,
  ): void {
    if (!this.map) return;
    const safeLabel = escapeHtml(label || 'Selected pin');
    const icon = L.divIcon({
      className: 'vokko-leaflet-pin',
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:auto;">
          <div style="padding:2px 8px;border-radius:6px;background:#111113;color:#FACC15;font-size:10px;font-weight:700;white-space:nowrap;margin-bottom:4px;border:1px solid rgba(245,184,0,0.45);box-shadow:0 2px 6px rgba(0,0,0,0.22);">${safeLabel}</div>
          <div style="width:18px;height:18px;border-radius:9999px;background:#F5B800;border:3px solid #111113;box-shadow:0 0 0 5px rgba(245,184,0,0.28),0 4px 10px rgba(0,0,0,0.28);"></div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    if (!this.pickupMarker) {
      const marker = L.marker([center.latitude, center.longitude], {
        icon,
        draggable: isDraggable,
      }).addTo(this.map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        this.lastUserDragAt = Date.now();
        this.pinMoved.emit({latitude: pos.lat, longitude: pos.lng});
      });

      this.pickupMarker = marker;
      return;
    }

    this.pickupMarker.setIcon(icon);
    const currentPos = this.pickupMarker.getLatLng();
    const movedSignificantly =
      Math.abs(currentPos.lat - center.latitude) > 0.00001 ||
      Math.abs(currentPos.lng - center.longitude) > 0.00001;

    if (isDraggable) {
      this.pickupMarker.dragging?.enable();
    } else {
      this.pickupMarker.dragging?.disable();
    }

    if (movedSignificantly) {
      this.pickupMarker.setLatLng([center.latitude, center.longitude]);
      if (Date.now() - this.lastUserDragAt > 600) {
        this.map.setView([center.latitude, center.longitude], Math.max(this.map.getZoom(), zoomLevel), {
          animate: true,
        });
      }
    }
  }

  private updateDestinationMarker(dest: MapPin | null): void {
    if (!this.map) return;
    const hasExplicitDest = Boolean(
      dest && this.hasFiniteCoords(dest.latitude, dest.longitude),
    );
    if (!dest || (this.mode() === 'tracking' && !hasExplicitDest)) {
      if (this.destMarker) {
        this.map.removeLayer(this.destMarker);
        this.destMarker = null;
      }
      return;
    }
    const point = hasExplicitDest
      ? {latitude: Number(dest.latitude), longitude: Number(dest.longitude)}
      : viewportCenterForArea(dest.area);
    const safeLabel = escapeHtml(dest.label || 'Destination');
    const icon = L.divIcon({
      className: 'vokko-leaflet-dest',
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
          <div style="padding:2px 8px;border-radius:6px;background:#FFFFFF;color:#111113;font-size:10px;font-weight:700;white-space:nowrap;margin-bottom:4px;border:1px solid #E4DFC8;box-shadow:0 2px 6px rgba(0,0,0,0.16);">${safeLabel}</div>
          <div style="width:14px;height:14px;border-radius:4px;background:#111113;border:2px solid #F5B800;box-shadow:0 3px 8px rgba(0,0,0,0.25);"></div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    if (!this.destMarker) {
      this.destMarker = L.marker([point.latitude, point.longitude], {icon}).addTo(this.map);
    } else {
      this.destMarker.setIcon(icon);
      this.destMarker.setLatLng([point.latitude, point.longitude]);
    }
  }

  private updateRiderMarker(rider: MapRiderMarker | null): void {
    if (!this.map) return;
    if (
      !rider ||
      typeof rider.latitude !== 'number' ||
      !Number.isFinite(rider.latitude) ||
      typeof rider.longitude !== 'number' ||
      !Number.isFinite(rider.longitude)
    ) {
      if (this.riderMarker) {
        this.map.removeLayer(this.riderMarker);
        this.riderMarker = null;
      }
      return;
    }
    const safeName = escapeHtml(rider.name || 'Rider');
    const etaBadge =
      typeof rider.etaMinutes === 'number' && Number.isFinite(rider.etaMinutes)
        ? `<div style="padding:2px 6px;border-radius:6px;background:#F5B800;color:#000;font-size:10px;font-weight:700;margin-bottom:3px;">${Math.round(rider.etaMinutes)} min</div>`
        : '';
    const icon = L.divIcon({
      className: 'vokko-leaflet-rider',
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
          ${etaBadge}
          <div style="width:32px;height:32px;border-radius:9999px;background:#F5B800;color:#000;border:2px solid #111113;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;box-shadow:0 4px 12px rgba(0,0,0,0.28);">R</div>
          <div style="margin-top:2px;padding:1px 6px;border-radius:5px;background:rgba(255,255,255,0.95);color:#111113;font-size:10px;font-weight:700;border:1px solid #E6E6DF;">${safeName}</div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    if (!this.riderMarker) {
      this.riderMarker = L.marker([rider.latitude, rider.longitude], {icon}).addTo(this.map);
    } else {
      this.riderMarker.setIcon(icon);
      this.riderMarker.setLatLng([rider.latitude, rider.longitude]);
    }
  }

  private updateProviderMarkers(providers: MapProviderMarker[]): void {
    if (!this.providerLayer) return;
    this.providerLayer.clearLayers();
    if (this.mode() !== 'discovery' || providers.length === 0) return;

    for (const prov of providers) {
      const point =
        typeof prov.latitude === 'number' &&
        Number.isFinite(prov.latitude) &&
        typeof prov.longitude === 'number' &&
        Number.isFinite(prov.longitude)
          ? {latitude: prov.latitude, longitude: prov.longitude}
          : viewportCenterForArea(prov.area);

      const safePrice = escapeHtml(prov.priceLabel);
      const safeInitials = escapeHtml(prov.initials);
      const badgeBg = prov.selected ? '#F5B800' : '#FFFFFF';
      const badgeColor = prov.selected ? '#000000' : '#111113';
      const badgeBorder = prov.selected ? '#111113' : '#E4DFC8';
      const avatarBg = prov.selected ? '#111113' : '#F5B800';
      const avatarColor = prov.selected ? '#FACC15' : '#000000';

      const icon = L.divIcon({
        className: 'vokko-leaflet-provider',
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);cursor:pointer;">
            <span style="padding:3px 8px;border-radius:9px;background:${badgeBg};color:${badgeColor};border:1px solid ${badgeBorder};font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 3px 8px rgba(0,0,0,0.18);">${safePrice}</span>
            <span style="margin-top:2px;width:24px;height:24px;border-radius:9999px;background:${avatarBg};color:${avatarColor};border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:800;box-shadow:0 2px 6px rgba(0,0,0,0.2);">${safeInitials}</span>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([point.latitude, point.longitude], {icon});
      marker.on('click', () => {
        this.providerSelected.emit(prov.id);
      });
      marker.addTo(this.providerLayer);
    }
  }
}
