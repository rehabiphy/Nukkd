import { Linking, PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { api } from '../api/apiClient';

// Finds the user's city from the phone's location. Only approximate location
// is asked for: a city needs no more. The coordinates go to our server once,
// which asks Google Maps for the city; they are never stored or shown.

let configured = false;
const configure = () => {
  if (!configured) {
    // Permission is asked here (askLocationPermission), not by the library.
    Geolocation.setRNConfiguration({ skipPermissionRequests: true, authorizationLevel: 'whenInUse', locationProvider: 'auto' });
    configured = true;
  }
};

// 'granted' | 'denied' (may ask again) | 'blocked' (only Settings can change it)
export const askLocationPermission = async () => {
  if (Platform.OS === 'android') {
    const { ACCESS_COARSE_LOCATION } = PermissionsAndroid.PERMISSIONS;
    if (await PermissionsAndroid.check(ACCESS_COARSE_LOCATION)) {
      return 'granted';
    }
    const answer = await PermissionsAndroid.request(ACCESS_COARSE_LOCATION, {
      title: 'Find your city',
      message: 'Nukkd uses your approximate location once to find your city. It is never shown to anyone.',
      buttonPositive: 'Continue',
    });
    if (answer === PermissionsAndroid.RESULTS.GRANTED) {
      return 'granted';
    }
    return answer === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? 'blocked' : 'denied';
  }
  configure();
  return new Promise((resolve) => {
    // iOS asks only once; after a "Don't allow" only Settings can change it.
    Geolocation.requestAuthorization(
      () => resolve('granted'),
      (error) => resolve(error?.code === 1 ? 'blocked' : 'denied'),
    );
  });
};

// Geolocation error codes: 1 permission denied, 2 unavailable (location
// services off), 3 timeout.
const positionFailure = (error) => {
  if (error?.code === 1) {
    return 'denied';
  }
  return error?.code === 2 ? 'off' : 'error';
};

const currentPosition = () =>
  new Promise((resolve, reject) => {
    configure();
    Geolocation.getCurrentPosition(
      (position) => resolve(position.coords),
      (error) => reject(error),
      // A fix from the last 10 minutes is fine for a city.
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 },
    );
  });

// ~100 m is plenty to name the city and keeps the exact spot off the wire.
const roundCoordinate = (n) => Math.round(n * 1000) / 1000;

// Asks for location, reads it and looks up the city and neighbourhood.
// Resolves to { status: 'found', city: { city, state, area } } (area is the
// neighbourhood, '' when Google names none) or { status } where status is
// 'denied' | 'blocked' | 'off' | 'unknown' (no city there) | 'error'.
export const detectCity = async () => {
  const permission = await askLocationPermission().catch(() => 'error');
  if (permission !== 'granted') {
    return { status: permission };
  }
  let coords;
  try {
    coords = await currentPosition();
  } catch (error) {
    return { status: positionFailure(error) };
  }
  try {
    const { city } = await api.get('/localities/city', { lat: roundCoordinate(coords.latitude), lng: roundCoordinate(coords.longitude) });
    return city?.city
      ? { status: 'found', city: { city: city.city, state: city.state || '', area: city.area || '' } }
      : { status: 'unknown' };
  } catch (error) {
    return { status: 'error' };
  }
};

// Every Indian city whose name matches `query`: [{ city, state, placeId }].
export const searchCities = async (query) => {
  const { items } = await api.get('/localities/cities', { q: query.trim() });
  return items || [];
};

// Location switched off: the phone's location settings. Permission refused
// for good: this app's settings page.
export const openLocationSettings = (status) => {
  if (status === 'off' && Platform.OS === 'android') {
    return Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS').catch(() => Linking.openSettings());
  }
  return Linking.openSettings();
};

// "Mumbai, Maharashtra"; just the city when the state has the same name.
export const cityLabel = (place) => {
  if (!place?.city) {
    return '';
  }
  return place.state && place.state !== place.city ? `${place.city}, ${place.state}` : place.city;
};

export const sameCity = (a, b) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

// ---- Venues (games and events) ---------------------------------------------

// One id per venue search: Google bills a search and its pick together.
export const newSearchSession = () =>
  `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

// Grounds, parks and halls matching `query`; places in `city` come first.
// [{ placeId, name, address }]
export const searchVenues = async (query, { city, session } = {}) => {
  const { items } = await api.get('/localities/places', { q: query.trim(), city, session });
  return items || [];
};

// A picked venue: { place: { placeId, name, address, lat, lng, area, areaNames,
// city, state }, localityId } where localityId is the Nukkd locality it is
// in, or null.
export const getVenue = (placeId, { session } = {}) =>
  api.get(`/localities/places/${encodeURIComponent(placeId)}`, { session });

// "Dadar West, Mumbai"
export const placeArea = (place) => [place?.area, place?.city].filter(Boolean).join(', ');

// Google Maps on the phone (or the browser), showing this place.
export const googleMapsUrl = (place) => {
  const query = place.lat != null && place.lng != null ? `${place.lat},${place.lng}` : [place.name, place.address].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}&query_place_id=${encodeURIComponent(place.placeId)}`;
};
