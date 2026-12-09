import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { homeLocalityId, localityIdFor, sameText, slug } from '../services/localityService.js';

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
