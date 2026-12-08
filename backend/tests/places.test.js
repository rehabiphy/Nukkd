import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { cityAt, cityFromComponents, searchCities } from '../services/placesService.js';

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
    assert.deepEqual(city, { city: 'Mumbai', state: 'Maharashtra', country: 'India' });
    const url = google.urls[0];
    assert.equal(url.pathname, '/maps/api/geocode/json');
    assert.equal(url.searchParams.get('latlng'), '19.1197,72.8468');
    assert.equal(url.searchParams.get('key'), 'test-key');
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
