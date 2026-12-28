import {Injectable} from '@angular/core';
import {GeocodedLocationResult} from './customer-api.models';

interface NominatimAddressParts {
  house_number?: string;
  road?: string;
  neighbourhood?: string;
  suburb?: string;
  city_district?: string;
  city?: string;
  town?: string;
  village?: string;
  county?: string;
  state?: string;
  country?: string;
  postcode?: string;
}

interface NominatimRawPlace {
  place_id?: number | string;
  osm_id?: number | string;
  lat?: string;
  lon?: string;
  display_name?: string;
  address?: NominatimAddressParts;
}

const NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org';
const REQUEST_TIMEOUT_MS = 12000;

@Injectable({providedIn: 'root'})
export class NominatimGeocodingService {
  private searchController: AbortController | null = null;
  private reverseController: AbortController | null = null;

  async search(
    query: string,
    options?: {limit?: number; countryCodes?: string},
  ): Promise<GeocodedLocationResult[]> {
    const clean = query.trim();
    if (clean.length < 3) return [];

    this.searchController?.abort();
    const controller = new AbortController();
    this.searchController = controller;
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const params = new URLSearchParams({
        q: clean,
        format: 'jsonv2',
        addressdetails: '1',
        limit: String(Math.min(Math.max(options?.limit ?? 5, 1), 8)),
      });
      const countryCodes = options?.countryCodes ?? 'ng';
      if (countryCodes) {
        params.set('countrycodes', countryCodes);
      }

      const response = await fetch(`${NOMINATIM_BASE_URL}/search?${params.toString()}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Address search failed (HTTP ${response.status}).`);
      }

      const rows = (await response.json()) as unknown;
      if (!Array.isArray(rows)) return [];

      return rows
        .map((row) => this.mapNominatimResult(row as NominatimRawPlace))
        .filter((item): item is GeocodedLocationResult => item !== null);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (this.searchController !== controller) {
          return [];
        }
        throw new Error('Address search timed out. Please check your connection and try again.');
      }
      throw new Error('Could not search OpenStreetMap right now. Try again or move the map pin.');
    } finally {
      clearTimeout(timeoutId);
      if (this.searchController === controller) {
        this.searchController = null;
      }
    }
  }

  async reverseGeocode(
    latitude: number,
    longitude: number,
  ): Promise<GeocodedLocationResult> {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      throw new Error('Invalid coordinates provided for reverse geocoding.');
    }

    this.reverseController?.abort();
    const controller = new AbortController();
    this.reverseController = controller;
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const params = new URLSearchParams({
        lat: String(latitude),
        lon: String(longitude),
        format: 'jsonv2',
        addressdetails: '1',
      });

      const response = await fetch(`${NOMINATIM_BASE_URL}/reverse?${params.toString()}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Reverse geocoding failed (HTTP ${response.status}).`);
      }

      const raw = (await response.json()) as NominatimRawPlace;
      const mapped = this.mapNominatimResult(raw, {latitude, longitude});
      if (!mapped) {
        throw new Error('No address details found for this pin location.');
      }
      return mapped;
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error('Location lookup timed out. Your exact coordinates are still preserved.');
      }
      if (err instanceof Error && err.message.startsWith('No address details')) {
        throw err;
      }
      throw new Error('Unable to look up the street name right now. Your exact pin coordinates are preserved.');
    } finally {
      clearTimeout(timeoutId);
      if (this.reverseController === controller) {
        this.reverseController = null;
      }
    }
  }

  cancelPending(): void {
    this.searchController?.abort();
    this.reverseController?.abort();
    this.searchController = null;
    this.reverseController = null;
  }

  private mapNominatimResult(
    raw: NominatimRawPlace,
    preserveCoords?: {latitude: number; longitude: number},
  ): GeocodedLocationResult | null {
    const parsedLat = Number(raw.lat);
    const parsedLng = Number(raw.lon);
    const latitude = preserveCoords ? preserveCoords.latitude : parsedLat;
    const longitude = preserveCoords ? preserveCoords.longitude : parsedLng;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return null;
    }

    const parts = raw.address ?? {};
    const streetParts = [parts.house_number, parts.road].filter(Boolean).join(' ').trim();
    const areaPart = parts.neighbourhood || parts.suburb || parts.city_district || null;
    const street = streetParts || areaPart || null;
    const city = parts.city || parts.town || parts.village || parts.county || null;
    const state = parts.state || null;
    const country = parts.country || 'Nigeria';
    const postalCode = parts.postcode || null;
    const formattedAddress =
      (raw.display_name ?? '').trim() ||
      [street, areaPart && areaPart !== street ? areaPart : null, city, state, country]
        .filter(Boolean)
        .join(', ');

    return {
      formattedAddress,
      street,
      city,
      state,
      country,
      postalCode,
      latitude,
      longitude,
      placeId: String(raw.place_id ?? raw.osm_id ?? `${latitude},${longitude}`),
      source: 'nominatim',
    };
  }
}
