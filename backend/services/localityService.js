import Locality from '../models/Locality.js';
import { badRequest } from '../utils/httpError.js';
import { areaCenter } from './placesService.js';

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
  const locality = await Locality.findOneAndUpdate(
    { _id: localityIdFor({ area: name, city: cityName }) },
    { $setOnInsert: { name, city: cityName, state: clean(state, 80), live: true, auto: true } },
    { upsert: true, returnDocument: 'after' },
  );
  // Placed on the map now, so its posts reach the areas around it.
  await ensureCenter(locality);
  return locality;
};

// ---- Areas nearby ----------------------------------------------------------

// How far the Feed reaches: posts from every neighbourhood whose centre is
// within this many km of yours.
export const NEARBY_KM = 15;
const EARTH_RADIUS_KM = 6378.1;

const hasCenter = (locality) => locality?.center?.coordinates?.length === 2;

// A Locality filter: areas whose centre lies within `km` of `center` (a
// GeoJSON point).
export const withinKm = (center, km = NEARBY_KM) => ({
  center: { $geoWithin: { $centerSphere: [center.coordinates, km / EARTH_RADIUS_KM] } },
});

// The locality's centre, looked up from Google the first time and kept on it.
// null when it cannot be placed (no Maps key, or a name Google does not know):
// callers then fall back to the locality's city.
export const ensureCenter = async (locality, { lookup = areaCenter } = {}) => {
  if (!locality) {
    return null;
  }
  if (hasCenter(locality)) {
    return locality.center;
  }
  const area = slug(locality.name) !== slug(locality.city) ? locality.name : '';
  const found = await lookup({ area, city: locality.city, state: locality.state }).catch((error) => {
    console.error(`Could not place ${locality._id} on the map:`, error.message);
    return null;
  });
  if (!found) {
    return null;
  }
  const center = { type: 'Point', coordinates: [found.lng, found.lat] };
  await Locality.updateOne({ _id: locality._id }, { $set: { center } });
  return center;
};

// Every locality within NEARBY_KM of `localityId`, itself first. Areas not yet
// placed on the map count when they are in the same city, so nothing nearby
// goes missing while they wait for a centre. A locality that cannot be placed
// itself covers its city, as before.
export const nearbyLocalityIds = async (localityId, km = NEARBY_KM) => {
  if (!localityId) {
    return [];
  }
  const locality = await Locality.findById(localityId).lean();
  if (!locality) {
    return [String(localityId)];
  }
  const center = await ensureCenter(locality);
  if (!center) {
    return cityLocalityIds(localityId);
  }
  const ids = await Locality.find({
    $or: [withinKm(center, km), { city: sameText(locality.city), center: { $exists: false } }],
  }).distinct('_id');
  return [locality._id, ...ids.filter((id) => id !== locality._id)];
};

// The areas a browse list (Feed, Activities, Shops, Reuse, Meet, Search)
// covers: those within NEARBY_KM of `localityId`, or of the viewer's own
// locality when none is sent. `ofOne` (a person's own posts, listings, shop
// or games) lists them wherever they are unless a localityId is sent.
// { ids, filter, response }: `filter` goes into the query on `field`,
// `response` into the JSON so the app can keep its cache to the same areas.
// With no area at all (a guest who chose none), everything: ids is null.
export const browseArea = async (req, { field = 'localityId', ofOne = false } = {}) => {
  const localityId = req.query.localityId || (ofOne ? null : req.user?.localityId);
  if (!localityId) {
    return { ids: null, filter: {}, response: {} };
  }
  const ids = await nearbyLocalityIds(String(localityId));
  return { ids, filter: { [field]: { $in: ids } }, response: { localityIds: ids, radiusKm: NEARBY_KM } };
};

// Every locality in the same city as `localityId`: what nearby lists cover
// when the locality cannot be placed on the map. Just the one id when it is
// unknown.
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
