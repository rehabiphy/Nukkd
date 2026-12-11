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

// The neighbourhood people name their area by: "Dadar West", not "Shivaji
// Park" or "Dadar". Empty when Google has none.
export const areaFromComponents = (components = []) =>
  component(components, 'sublocality_level_2') ||
  component(components, 'sublocality_level_1') ||
  component(components, 'neighborhood') ||
  component(components, 'sublocality');

// The city, and the neighbourhood in it, from reverse-geocoding results
// (most specific result first). null when none has a city.
export const placeFromGeocode = (results = []) => {
  let found = null;
  for (const result of results) {
    found = cityFromComponents(result.address_components);
    if (found) {
      break;
    }
  }
  if (!found) {
    return null;
  }
  // The first result in the same city that names a neighbourhood.
  const sameCity = (result) => cityFromComponents(result.address_components)?.city === found.city;
  const withArea = results.find((result) => sameCity(result) && areaFromComponents(result.address_components));
  const area = withArea ? areaFromComponents(withArea.address_components) : '';
  return { ...found, area: area === found.city ? '' : area };
};

// The city and neighbourhood at the given coordinates, or null when Google
// knows no city there.
export const cityAt = async (lat, lng, { env = process.env, fetchImpl = fetch } = {}) => {
  const latitude = parseCoordinate(lat, 90);
  const longitude = parseCoordinate(lng, 180);
  if (latitude === null || longitude === null) {
    throw badRequest('Send your location as lat and lng');
  }
  const body = await callGoogle(GEOCODE_URL, { latlng: `${latitude},${longitude}`, language: 'en' }, { env, fetchImpl });
  return placeFromGeocode(body.results || []);
};

// The centre of a neighbourhood (or of a city, without an area) as
// { lat, lng }, or null when Google does not know it. This places areas on the
// map so the Feed can reach the ones nearby; it is never a person's location.
export const areaCenter = async ({ area, city, state } = {}, { env = process.env, fetchImpl = fetch } = {}) => {
  const cityName = String(city || '').trim();
  if (!cityName) {
    return null;
  }
  const parts = [area, cityName, state]
    .map((part) => String(part || '').trim())
    .filter((part, index, all) => part && all.findIndex((p) => p.toLowerCase() === part.toLowerCase()) === index);
  const body = await callGoogle(
    GEOCODE_URL,
    { address: [...parts, 'India'].join(', '), components: 'country:IN', language: 'en' },
    { env, fetchImpl },
  );
  const location = body.results?.[0]?.geometry?.location;
  return Number.isFinite(location?.lat) && Number.isFinite(location?.lng) ? { lat: location.lat, lng: location.lng } : null;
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

// ---- Venues (games and events) ---------------------------------------------

const DETAILS_URL = 'https://maps.googleapis.com/maps/api/place/details/json';

// Where each city is, so venue search can prefer places in the user's city.
// Looked up once per city per server run.
const cityCenters = new Map();
const cityCenter = async (city, options) => {
  const key = String(city || '').trim().toLowerCase();
  if (!key) {
    return null;
  }
  if (!cityCenters.has(key)) {
    const body = await callGoogle(GEOCODE_URL, { address: `${city}, India` }, options).catch(() => null);
    const location = body?.results?.[0]?.geometry?.location;
    cityCenters.set(key, location ? `${location.lat},${location.lng}` : null);
  }
  return cityCenters.get(key);
};

// A session token groups one search and its pick into one Google charge.
const sessionToken = (value) => (typeof value === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(value) ? value : undefined);

// Grounds, parks, halls... in India matching `query`, near `city` first.
export const searchPlaces = async (query, { city, session } = {}, { env = process.env, fetchImpl = fetch } = {}) => {
  const input = String(query || '').trim().slice(0, 100);
  if (input.length < 2) {
    return [];
  }
  const options = { env, fetchImpl };
  const center = await cityCenter(city, options);
  const params = { input, components: 'country:in', language: 'en' };
  if (center) {
    params.location = center;
    params.radius = '30000';
  }
  const token = sessionToken(session);
  if (token) {
    params.sessiontoken = token;
  }
  const body = await callGoogle(AUTOCOMPLETE_URL, params, options);
  return (body.predictions || []).map((p) => ({
    placeId: p.place_id,
    name: p.structured_formatting?.main_text || p.description,
    address: p.structured_formatting?.secondary_text || '',
  }));
};

// The neighbourhood names Google gives a place, most specific first
// ("Shivaji Park", "Dadar West", "Dadar").
const areaNames = (components) =>
  ['sublocality_level_3', 'sublocality_level_2', 'sublocality_level_1', 'neighborhood', 'sublocality']
    .map((type) => component(components, type))
    .filter((name, index, all) => name && all.indexOf(name) === index);

// A picked place: its name, address, position, area and city.
export const placeDetails = async (placeId, { session } = {}, { env = process.env, fetchImpl = fetch } = {}) => {
  const id = String(placeId || '').trim();
  if (!/^[A-Za-z0-9_-]{10,300}$/.test(id)) {
    throw badRequest('Choose a place from the list');
  }
  const params = { place_id: id, fields: 'place_id,name,formatted_address,geometry/location,address_component', language: 'en' };
  const token = sessionToken(session);
  if (token) {
    params.sessiontoken = token;
  }
  const body = await callGoogle(DETAILS_URL, params, { env, fetchImpl });
  const result = body.result;
  if (!result) {
    throw badRequest('That place could not be found. Choose another.');
  }
  const components = result.address_components || [];
  const names = areaNames(components);
  const found = cityFromComponents(components);
  return {
    placeId: result.place_id || id,
    name: result.name || '',
    address: result.formatted_address || '',
    lat: result.geometry?.location?.lat ?? null,
    lng: result.geometry?.location?.lng ?? null,
    // The level people name their area by: "Dadar West", not "Shivaji Park" or "Dadar".
    area: areaFromComponents(components) || names[0] || '',
    areaNames: names,
    city: found?.city || '',
    state: found?.state || '',
  };
};
