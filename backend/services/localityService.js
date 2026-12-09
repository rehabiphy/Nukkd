import Locality from '../models/Locality.js';
import { badRequest } from '../utils/httpError.js';

// Neighbourhoods come from where people are: the first person in Telibagh,
// Lucknow creates "Telibagh" (loc_lucknow_telibagh). With no neighbourhood
// from Google, the city itself is the area (loc_lucknow). A name that matches
// a pilot locality in the same city uses it (Andheri West stays loc_andheri_w).

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const sameText = (text) => new RegExp(`^${escapeRegex(String(text).trim())}$`, 'i');

export const slug = (text) =>
  String(text || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);

// The id a neighbourhood gets: loc_<city>_<area>, or loc_<city> for a whole city.
export const localityIdFor = ({ area, city }) => {
  const citySlug = slug(city);
  const areaSlug = slug(area);
  return areaSlug && areaSlug !== citySlug ? `loc_${citySlug}_${areaSlug}` : `loc_${citySlug}`;
};

const clean = (text, max) => String(text || '').trim().slice(0, max);

// The locality for an area in a city, made on first use. null without a city.
export const localityFor = async ({ area, city, state } = {}) => {
  const cityName = clean(city, 80);
  if (!cityName || !slug(cityName)) {
    return null;
  }
  const areaName = clean(area, 80);
  const name = areaName && slug(areaName) && slug(areaName) !== slug(cityName) ? areaName : cityName;
  const existing = await Locality.findOne({ name: sameText(name), city: sameText(cityName) });
  if (existing) {
    return existing;
  }
  // Upsert on the id, so two people joining at once get the same locality.
  return Locality.findOneAndUpdate(
    { _id: localityIdFor({ area: name, city: cityName }) },
    { $setOnInsert: { name, city: cityName, state: clean(state, 80), live: true, auto: true } },
    { upsert: true, returnDocument: 'after' },
  );
};

// Every locality in the same city as `localityId`, for lists that show the
// whole city with the neighbourhood first. Just the one id when it is unknown.
export const cityLocalityIds = async (localityId) => {
  if (!localityId) {
    return [];
  }
  const locality = await Locality.findById(localityId).select('city').lean();
  if (!locality) {
    return [String(localityId)];
  }
  return Locality.find({ city: sameText(locality.city) }).distinct('_id');
};

// A list filter for "around this locality": the whole of its city.
export const localityFilter = async (localityId) => ({ $in: await cityLocalityIds(localityId) });

// The locality new content goes to when the app sends none: the author's own.
export const homeLocalityId = (user) => {
  if (!user?.localityId) {
    throw badRequest('Set your area first: open your profile and choose your city.');
  }
  return user.localityId;
};

// The account's locality must be in the account's city. Older accounts were
// put in a Mumbai pilot locality wherever they lived; this moves them to their
// own city. Returns true when it changed the user (not saved).
export const fitLocalityToCity = async (user) => {
  if (!user?.city) {
    return false;
  }
  const current = user.localityId ? await Locality.findById(user.localityId).select('city').lean() : null;
  if (current && sameText(user.city).test(current.city)) {
    return false;
  }
  const locality = await localityFor({ city: user.city, state: user.state });
  if (!locality || locality._id === user.localityId) {
    return false;
  }
  user.localityId = locality._id;
  return true;
};
