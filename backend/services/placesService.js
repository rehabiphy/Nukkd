import { HttpError, badRequest } from '../utils/httpError.js';

// Finds the user's city with Google Maps (the same key and APIs the Rehabiphy
// and Axyio backends use): Geocoding turns the phone's coordinates into a
// city, and Places Autocomplete searches every Indian city by name. The key
// stays on the server; the app only ever sends coordinates or a search term.

const GEOCODE_URL = 'https://maps.googleapis.com/maps/api/geocode/json';
const AUTOCOMPLETE_URL = 'https://maps.googleapis.com/maps/api/place/autocomplete/json';

const apiKey = (env) => {
  const key = env.GOOGLE_MAPS_API_KEY;
  if (!key) {
    throw new HttpError(503, 'City lookup is not set up on the server yet. Choose your city from the list.');
  }
  return key;
};

const callGoogle = async (url, params, { env, fetchImpl }) => {
  const query = new URLSearchParams({ ...params, key: apiKey(env) });
  let body;
  try {
    const response = await fetchImpl(`${url}?${query}`);
    body = await response.json();
  } catch (error) {
    console.error('Google Maps request failed:', error.message);
    throw new HttpError(502, 'Could not reach Google Maps. Please try again.');
  }
  // ZERO_RESULTS is an answer ("nothing here"), not a failure.
  if (body.status !== 'OK' && body.status !== 'ZERO_RESULTS') {
    console.error(`Google Maps answered ${body.status}: ${body.error_message || ''}`);
    throw new HttpError(502, 'City lookup failed. Choose your city from the list.');
  }
  return body;
};

const component = (components, type) => components.find((c) => c.types.includes(type))?.long_name || '';

// The city in one geocoding result. Google calls it "locality"; a few places
// (villages, city outskirts) only have a district or sub-district instead.
export const cityFromComponents = (components = []) => {
  const city =
    component(components, 'locality') ||
    component(components, 'postal_town') ||
    component(components, 'administrative_area_level_3') ||
    component(components, 'administrative_area_level_2');
  if (!city) {
    return null;
  }
  return {
    city,
    state: component(components, 'administrative_area_level_1'),
    country: component(components, 'country'),
  };
};

const parseCoordinate = (value, max) => {
  const n = Number(value);
  return value !== undefined && value !== '' && Number.isFinite(n) && Math.abs(n) <= max ? n : null;
};

// The city at the given coordinates, or null when Google knows none there.
export const cityAt = async (lat, lng, { env = process.env, fetchImpl = fetch } = {}) => {
  const latitude = parseCoordinate(lat, 90);
  const longitude = parseCoordinate(lng, 180);
  if (latitude === null || longitude === null) {
    throw badRequest('Send your location as lat and lng');
  }
  const body = await callGoogle(
    GEOCODE_URL,
    { latlng: `${latitude},${longitude}`, result_type: 'locality|administrative_area_level_3|administrative_area_level_2' },
    { env, fetchImpl },
  );
  for (const result of body.results || []) {
    const found = cityFromComponents(result.address_components);
    if (found) {
      return found;
    }
  }
  return null;
};

// Indian cities whose name starts with or contains `query`, best first.
export const searchCities = async (query, { env = process.env, fetchImpl = fetch } = {}) => {
  const input = String(query || '').trim().slice(0, 60);
  if (input.length < 2) {
    return [];
  }
  const body = await callGoogle(
    AUTOCOMPLETE_URL,
    { input, types: '(cities)', components: 'country:in', language: 'en' },
    { env, fetchImpl },
  );
  return (body.predictions || []).map((p) => {
    const terms = (p.terms || []).map((t) => t.value);
    const city = p.structured_formatting?.main_text || terms[0] || p.description;
    // terms run city, [district], state, country: the state is second to last.
    const state = terms.length >= 3 ? terms[terms.length - 2] : '';
    return { placeId: p.place_id, city, state, description: p.description };
  });
};
