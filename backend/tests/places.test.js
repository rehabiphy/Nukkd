import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { areaCenter, cityAt, cityFromComponents, placeDetails, placeFromGeocode, searchCities, searchPlaces } from '../services/placesService.js';

const env = { GOOGLE_MAPS_API_KEY: 'test-key' };

// Stands in for Google: records each URL and answers with `body`.
const fakeFetch = (body, { fail } = {}) => {
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(new URL(url));
    if (fail) {
      throw new Error('socket hang up');
    }
    return { json: async () => body };
  };
  return { urls, fetchImpl };
};

const part = (long_name, ...types) => ({ long_name, short_name: long_name, types: [...types, 'political'] });

const MUMBAI = [
  part('Mumbai', 'locality'),
  part('Mumbai Suburban', 'administrative_area_level_2'),
  part('Maharashtra', 'administrative_area_level_1'),
  part('India', 'country'),
];

const rejects = (promise, status) => assert.rejects(promise, (err) => err.status === status);

describe('city from location', () => {
  test('reads the city, state and country from a geocoding result', async () => {
    const google = fakeFetch({ status: 'OK', results: [{ address_components: MUMBAI }] });
    const city = await cityAt('19.1197', '72.8468', { env, fetchImpl: google.fetchImpl });
    assert.deepEqual(city, { city: 'Mumbai', state: 'Maharashtra', country: 'India', area: '' });
    const url = google.urls[0];
    assert.equal(url.pathname, '/maps/api/geocode/json');
    assert.equal(url.searchParams.get('latlng'), '19.1197,72.8468');
    assert.equal(url.searchParams.get('key'), 'test-key');
  });

  test('also names the neighbourhood, from the most specific result in that city', () => {
    const lucknow = [part('Lucknow', 'locality'), part('Uttar Pradesh', 'administrative_area_level_1'), part('India', 'country')];
    const results = [
      { address_components: [part('Sector 12', 'sublocality_level_3', 'sublocality'), part('Telibagh', 'sublocality_level_1', 'sublocality'), ...lucknow] },
      { address_components: lucknow },
    ];
    assert.deepEqual(placeFromGeocode(results), { city: 'Lucknow', state: 'Uttar Pradesh', country: 'India', area: 'Telibagh' });
    // Only a city: no neighbourhood.
    assert.equal(placeFromGeocode([{ address_components: lucknow }]).area, '');
    assert.equal(placeFromGeocode([{ address_components: [part('India', 'country')] }]), null);
  });

  test('falls back to the district where Google has no city', () => {
    const village = [part('Palghar', 'administrative_area_level_2'), part('Maharashtra', 'administrative_area_level_1')];
    assert.deepEqual(cityFromComponents(village), { city: 'Palghar', state: 'Maharashtra', country: '' });
    assert.equal(cityFromComponents([part('India', 'country')]), null);
  });

  test('no city at that spot is an answer, not an error', async () => {
    const google = fakeFetch({ status: 'ZERO_RESULTS', results: [] });
    assert.equal(await cityAt(0, 0, { env, fetchImpl: google.fetchImpl }), null);
  });

  test('missing or impossible coordinates are refused before calling Google', async () => {
    const google = fakeFetch({ status: 'OK', results: [] });
    await rejects(cityAt(undefined, '72.8', { env, fetchImpl: google.fetchImpl }), 400);
    await rejects(cityAt('91', '72.8', { env, fetchImpl: google.fetchImpl }), 400);
    await rejects(cityAt('abc', '72.8', { env, fetchImpl: google.fetchImpl }), 400);
    assert.equal(google.urls.length, 0);
  });

  test('a refused key or an unreachable Google is a server-side failure', async () => {
    const denied = fakeFetch({ status: 'REQUEST_DENIED', error_message: 'API key not valid' });
    await rejects(cityAt(19, 72, { env, fetchImpl: denied.fetchImpl }), 502);
    const offline = fakeFetch(null, { fail: true });
    await rejects(cityAt(19, 72, { env, fetchImpl: offline.fetchImpl }), 502);
  });

  test('without a key the server says lookup is not set up', async () => {
    const google = fakeFetch({ status: 'OK', results: [] });
    await rejects(cityAt(19, 72, { env: {}, fetchImpl: google.fetchImpl }), 503);
  });
});

describe('city search', () => {
  test('searches Indian cities and returns name and state', async () => {
    const google = fakeFetch({
      status: 'OK',
      predictions: [
        {
          place_id: 'pune',
          description: 'Pune, Maharashtra, India',
          structured_formatting: { main_text: 'Pune' },
          terms: [{ value: 'Pune' }, { value: 'Maharashtra' }, { value: 'India' }],
        },
        {
          place_id: 'punalur',
          description: 'Punalur, Kollam, Kerala, India',
          structured_formatting: { main_text: 'Punalur' },
          terms: [{ value: 'Punalur' }, { value: 'Kollam' }, { value: 'Kerala' }, { value: 'India' }],
        },
      ],
    });
    const items = await searchCities('  pun ', { env, fetchImpl: google.fetchImpl });
    assert.deepEqual(items, [
      { placeId: 'pune', city: 'Pune', state: 'Maharashtra', description: 'Pune, Maharashtra, India' },
      { placeId: 'punalur', city: 'Punalur', state: 'Kerala', description: 'Punalur, Kollam, Kerala, India' },
    ]);
    const url = google.urls[0];
    assert.equal(url.pathname, '/maps/api/place/autocomplete/json');
    assert.equal(url.searchParams.get('input'), 'pun');
    assert.equal(url.searchParams.get('types'), '(cities)');
    assert.equal(url.searchParams.get('components'), 'country:in');
  });

  test('one letter is too short to search', async () => {
    const google = fakeFetch({ status: 'OK', predictions: [] });
    assert.deepEqual(await searchCities('p', { env, fetchImpl: google.fetchImpl }), []);
    assert.equal(google.urls.length, 0);
  });
});

describe('venue search', () => {
  // Answers geocoding (the city centre) and autocomplete differently.
  const googleFor = (answers) => {
    const urls = [];
    const fetchImpl = async (url) => {
      const parsed = new URL(url);
      urls.push(parsed);
      const body = parsed.pathname.includes('geocode') ? answers.geocode : answers.autocomplete;
      return { json: async () => body };
    };
    return { urls, fetchImpl };
  };

  test("prefers places in the user's city and keeps the search session", async () => {
    const google = googleFor({
      geocode: { status: 'OK', results: [{ geometry: { location: { lat: 26.85, lng: 80.95 } } }] },
      autocomplete: {
        status: 'OK',
        predictions: [
          { place_id: 'ground1', description: 'x', structured_formatting: { main_text: 'Cricket Ground', secondary_text: 'Gomti Nagar, Lucknow' } },
        ],
      },
    });
    const items = await searchPlaces('cricket ground', { city: 'Lucknow', session: 'sess_12345678' }, { env, fetchImpl: google.fetchImpl });
    assert.deepEqual(items, [{ placeId: 'ground1', name: 'Cricket Ground', address: 'Gomti Nagar, Lucknow' }]);
    const search = google.urls.find((u) => u.pathname.includes('autocomplete'));
    assert.equal(search.searchParams.get('location'), '26.85,80.95');
    assert.equal(search.searchParams.get('sessiontoken'), 'sess_12345678');

    // The city centre is looked up once.
    await searchPlaces('park', { city: 'lucknow' }, { env, fetchImpl: google.fetchImpl });
    assert.equal(google.urls.filter((u) => u.pathname.includes('geocode')).length, 1);
  });

  test('a picked place gives its area and city', async () => {
    const google = fakeFetch({
      status: 'OK',
      result: {
        place_id: 'shivaji',
        name: 'Shivaji Park',
        formatted_address: 'Shivaji Park, Dadar West, Mumbai',
        geometry: { location: { lat: 19.026, lng: 72.8378 } },
        address_components: [
          part('Shivaji Park', 'sublocality_level_3', 'sublocality'),
          part('Dadar West', 'sublocality_level_2', 'sublocality'),
          part('Dadar', 'sublocality_level_1', 'sublocality'),
          ...MUMBAI,
        ],
      },
    });
    const place = await placeDetails('ChIJshivajiPark', { session: 'sess_12345678' }, { env, fetchImpl: google.fetchImpl });
    assert.deepEqual(place, {
      placeId: 'shivaji',
      name: 'Shivaji Park',
      address: 'Shivaji Park, Dadar West, Mumbai',
      lat: 19.026,
      lng: 72.8378,
      area: 'Dadar West',
      areaNames: ['Shivaji Park', 'Dadar West', 'Dadar'],
      city: 'Mumbai',
      state: 'Maharashtra',
    });
    assert.equal(google.urls[0].searchParams.get('sessiontoken'), 'sess_12345678');
  });

  test('a made-up place id is refused before calling Google', async () => {
    const google = fakeFetch({ status: 'OK' });
    await rejects(placeDetails('../etc', {}, { env, fetchImpl: google.fetchImpl }), 400);
    assert.equal(google.urls.length, 0);
  });
});

describe('where an area is', () => {
  test('geocodes the area within its city and state, in India', async () => {
    const google = fakeFetch({ status: 'OK', results: [{ geometry: { location: { lat: 26.79, lng: 80.94 } } }] });
    const center = await areaCenter({ area: 'Telibagh', city: 'Lucknow', state: 'Uttar Pradesh' }, { env, fetchImpl: google.fetchImpl });
    assert.deepEqual(center, { lat: 26.79, lng: 80.94 });
    assert.equal(google.urls[0].searchParams.get('address'), 'Telibagh, Lucknow, Uttar Pradesh, India');
    assert.equal(google.urls[0].searchParams.get('components'), 'country:IN');
  });

  test('a whole city, or a state named like it, is not repeated', async () => {
    const google = fakeFetch({ status: 'OK', results: [{ geometry: { location: { lat: 28.6, lng: 77.2 } } }] });
    await areaCenter({ area: '', city: 'Delhi', state: 'delhi' }, { env, fetchImpl: google.fetchImpl });
    assert.equal(google.urls[0].searchParams.get('address'), 'Delhi, India');
  });

  test('nothing found is null, and no city asks Google nothing', async () => {
    const google = fakeFetch({ status: 'ZERO_RESULTS', results: [] });
    assert.equal(await areaCenter({ area: 'Nowhere', city: 'Lucknow' }, { env, fetchImpl: google.fetchImpl }), null);
    assert.equal(await areaCenter({ area: 'Telibagh' }, { env, fetchImpl: google.fetchImpl }), null);
    assert.equal(google.urls.length, 1);
  });
});
