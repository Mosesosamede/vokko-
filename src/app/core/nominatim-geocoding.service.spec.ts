import {TestBed} from '@angular/core/testing';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {NominatimGeocodingService} from './nominatim-geocoding.service';

describe('NominatimGeocodingService', () => {
  let service: NominatimGeocodingService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(NominatimGeocodingService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('preserves exact input latitude and longitude during reverse geocoding', async () => {
    const exactLat = 6.42814732;
    const exactLng = 3.42195814;

    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        place_id: 99123,
        lat: '6.4280000',
        lon: '3.4220000',
        display_name: '12 Adeola Odeku St, Victoria Island, Lagos, Nigeria',
        address: {
          house_number: '12',
          road: 'Adeola Odeku St',
          suburb: 'Victoria Island',
          city: 'Lagos',
          state: 'Lagos State',
          country: 'Nigeria',
        },
      }),
    } as Response);

    const result = await service.reverseGeocode(exactLat, exactLng);

    expect(result.latitude).toBe(exactLat);
    expect(result.longitude).toBe(exactLng);
    expect(result.street).toBe('12 Adeola Odeku St');
    expect(result.city).toBe('Lagos');
    expect(result.source).toBe('nominatim');
  });

  it('returns empty results for search queries shorter than 3 characters without fetching', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const results = await service.search('vi');
    expect(results).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('throws a clear error when reverse geocoding receives non-finite coordinates', async () => {
    await expect(service.reverseGeocode(Number.NaN, 3.42)).rejects.toThrow(
      'Invalid coordinates provided for reverse geocoding.',
    );
  });

  it('maps Nominatim search results with exact parsed coordinates', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => [
        {
          place_id: 42,
          lat: '6.4474123',
          lon: '3.4723456',
          display_name: 'Admiralty Way, Lekki Phase 1, Lagos, Nigeria',
          address: {
            road: 'Admiralty Way',
            neighbourhood: 'Lekki Phase 1',
            city: 'Lagos',
            state: 'Lagos',
            country: 'Nigeria',
          },
        },
      ],
    } as Response);

    const results = await service.search('Admiralty Way Lekki');
    expect(results).toHaveLength(1);
    expect(results[0].latitude).toBe(6.4474123);
    expect(results[0].longitude).toBe(3.4723456);
    expect(results[0].street).toBe('Admiralty Way');
    expect(results[0].source).toBe('nominatim');
  });
});
