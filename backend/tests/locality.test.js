import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { LOCALITIES } from '../config/catalog.js';
import { NEARBY_KM, browseArea, ensureCenter, homeLocalityId, localityIdFor, sameText, slug, withinKm } from '../services/localityService.js';

describe('localities from location', () => {
  test('a neighbourhood gets a readable id with its city', () => {
    assert.equal(localityIdFor({ area: 'Telibagh', city: 'Lucknow' }), 'loc_lucknow_telibagh');
    assert.equal(localityIdFor({ area: 'Gomti Nagar', city: 'Lucknow' }), 'loc_lucknow_gomti_nagar');
  });

  test('without a neighbourhood, or one named like the city, the city is the area', () => {
    assert.equal(localityIdFor({ area: '', city: 'Lucknow' }), 'loc_lucknow');
    assert.equal(localityIdFor({ area: 'lucknow', city: 'Lucknow' }), 'loc_lucknow');
  });

  test('ids keep only plain letters and digits', () => {
    assert.equal(slug('Café  Road #2'), 'cafe_road_2');
    assert.equal(slug('  '), '');
  });

  test('names match whatever their case, and as whole names only', () => {
    assert.equal(sameText('Andheri West').test('andheri west'), true);
    assert.equal(sameText('Andheri').test('Andheri West'), false);
    assert.equal(sameText('a.b').test('axb'), false);
  });

  test('posting without an area asks for the city instead of guessing one', () => {
    assert.equal(homeLocalityId({ localityId: 'loc_lucknow' }), 'loc_lucknow');
    assert.throws(() => homeLocalityId({ localityId: null }), (e) => e.status === 400 && /choose your city/.test(e.message));
  });
});

// Great-circle distance in km, to check the pilot areas against the Feed's reach.
const kmBetween = (a, b) => {
  const [lng1, lat1] = a.coordinates.map((d) => (d * Math.PI) / 180);
  const [lng2, lat2] = b.coordinates.map((d) => (d * Math.PI) / 180);
  const h = Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lng2 - lng1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

describe('areas nearby', () => {
  const andheri = LOCALITIES.find((l) => l._id === 'loc_andheri_w').center;

  test('the Feed reaches 15 km, as a sphere around the area\'s centre', () => {
    assert.equal(NEARBY_KM, 15);
    const [point, radians] = withinKm(andheri).center.$geoWithin.$centerSphere;
    assert.deepEqual(point, [72.8296, 19.1364]);
    assert.ok(Math.abs(radians * 6378.1 - 15) < 1e-9);
  });

  test('every pilot area has a centre, longitude first', () => {
    for (const locality of LOCALITIES) {
      const [lng, lat] = locality.center.coordinates;
      assert.ok(lat > 18.8 && lat < 19.4 && lng > 72.7 && lng < 73.1, locality._id);
    }
  });

  test('neighbouring Mumbai areas are in reach of Andheri West; Lucknow is not', () => {
    const bandra = LOCALITIES.find((l) => l._id === 'loc_bandra_w').center;
    assert.ok(kmBetween(andheri, bandra) < NEARBY_KM);
    const telibagh = { coordinates: [80.94, 26.79] };
    assert.ok(kmBetween(andheri, telibagh) > 1000);
  });

  test('an area already on the map is not looked up again', async () => {
    let calls = 0;
    const lookup = async () => { calls += 1; return { lat: 1, lng: 2 }; };
    const center = await ensureCenter({ _id: 'loc_andheri_w', name: 'Andheri West', city: 'Mumbai', center: andheri }, { lookup });
    assert.equal(center, andheri);
    assert.equal(calls, 0);
  });

  test('an area Google cannot place stays unplaced, without failing', async () => {
    const unknown = { _id: 'loc_x', name: 'X', city: 'Y' };
    assert.equal(await ensureCenter(unknown, { lookup: async () => null }), null);
    const quiet = console.error;
    console.error = () => {};
    try {
      assert.equal(await ensureCenter(unknown, { lookup: async () => { throw new Error('no key'); } }), null);
    } finally {
      console.error = quiet;
    }
    assert.equal(await ensureCenter(null), null);
  });
});

describe('what a browse list covers', () => {
  test('a guest with no area sees everything', async () => {
    assert.deepEqual(await browseArea({ query: {}, user: null }), { ids: null, filter: {}, response: {} });
  });

  test('one person\'s things are listed wherever they are, unless an area is asked for', async () => {
    const req = { query: { sellerId: 'u_1' }, user: { localityId: 'loc_andheri_w' } };
    assert.deepEqual(await browseArea(req, { ofOne: true }), { ids: null, filter: {}, response: {} });
  });
});
