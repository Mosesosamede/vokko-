import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  input,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type {Map as LeafletMap, Marker} from 'leaflet';

export interface SelectedMapPoint {
  latitude: number;
  longitude: number;
}

@Component({
  selector: 'app-leaflet-location-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-2">
      <div
        #mapHost
        class="w-full h-64 overflow-hidden rounded-[16px] border border-[#E6E6DF] bg-[#F3F3EE]"
        role="application"
        aria-label="OpenStreetMap location picker. Tap or drag the marker to select exact coordinates."
      ></div>
      @if (mapError()) {
        <p role="status" class="text-[12px] text-[#D64545]">{{ mapError() }}</p>
      } @else {
        <p class="text-[11px] text-[#5E5E64]">
          Move the pin or tap the map to select the exact location. © OpenStreetMap contributors.
        </p>
      }
    </div>
  `,
})
export class LeafletLocationMap implements AfterViewInit, OnChanges, OnDestroy {
  readonly latitude = input<number | null>(null);
  readonly longitude = input<number | null>(null);
  readonly locationSelected = output<SelectedMapPoint>();
  readonly mapError = signal<string | null>(null);

  private readonly mapHost = viewChild<ElementRef<HTMLDivElement>>('mapHost');
  private readonly zone = inject(NgZone);
  private leaflet: typeof import('leaflet') | null = null;
  private map: LeafletMap | null = null;
  private marker: Marker | null = null;

  async ngAfterViewInit(): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
      const L = await import('leaflet');
      const host = this.mapHost()?.nativeElement;
      if (!host) return;
      this.leaflet = L;

      const hasPoint = this.hasValidPoint();
      const center: [number, number] = hasPoint
        ? [this.latitude() as number, this.longitude() as number]
        : [6.5244, 3.3792];

      this.map = L.map(host, {
        zoomControl: true,
        scrollWheelZoom: false,
        attributionControl: true,
      }).setView(center, hasPoint ? 16 : 12);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(this.map);

      if (hasPoint) this.setMarker(center[0], center[1], false);
      this.map.on('click', (event) => this.setMarker(event.latlng.lat, event.latlng.lng, true));
      requestAnimationFrame(() => this.map?.invalidateSize());
    } catch {
      this.mapError.set('The map could not load. You can still search for or enter your address manually.');
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.map || (!changes['latitude'] && !changes['longitude']) || !this.hasValidPoint()) return;
    const lat = this.latitude() as number;
    const lon = this.longitude() as number;
    this.setMarker(lat, lon, false);
    this.map.setView([lat, lon], Math.max(this.map.getZoom(), 15));
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = null;
    this.marker = null;
  }

  private hasValidPoint(): boolean {
    const lat = this.latitude();
    const lon = this.longitude();
    return typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90 &&
      typeof lon === 'number' && Number.isFinite(lon) && lon >= -180 && lon <= 180;
  }

  private setMarker(latitude: number, longitude: number, emit: boolean): void {
    if (!this.leaflet || !this.map) return;
    const point: [number, number] = [latitude, longitude];
    if (!this.marker) {
      this.marker = this.leaflet.marker(point, {
        draggable: true,
        icon: this.leaflet.divIcon({
          className: 'vokko-leaflet-marker',
          html: '<span></span>',
          iconSize: [28, 28],
          iconAnchor: [14, 26],
        }),
      }).addTo(this.map);
      this.marker.on('dragend', () => {
        const position = this.marker?.getLatLng();
        if (position) this.emitPoint(position.lat, position.lng);
      });
    } else {
      this.marker.setLatLng(point);
    }
    if (emit) this.emitPoint(latitude, longitude);
  }

  private emitPoint(latitude: number, longitude: number): void {
    this.zone.run(() => this.locationSelected.emit({latitude, longitude}));
  }
}
