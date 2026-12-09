import Locality from '../models/Locality.js';
import User from '../models/User.js';
import { badRequest } from '../utils/httpError.js';
import { cityAt, placeDetails, searchCities, searchPlaces } from '../services/placesService.js';
import { localityFor, sameText } from '../services/localityService.js';

// @desc    Neighbourhoods to choose from (Change locality): those in your
//          city, or the pilot list when we do not know your city. Your own
//          locality is always included.
// @route   GET /api/localities
// @access  Public (signed-in users get their city's)
export const getLocalities = async (req, res) => {
  const city = req.user?.city;
  let localities = city ? await Locality.find({ city: sameText(city) }).sort({ name: 1 }) : [];
  if (!localities.length) {
    localities = await Locality.find({ auto: { $ne: true } }).sort({ live: -1, name: 1 });
  }
  const mine = req.user?.localityId;
  if (mine && !localities.some((l) => l._id === mine)) {
    const own = await Locality.findById(mine);
    if (own) localities.unshift(own);
  }
  res.json({ items: localities.map((l) => l.toJSON()) });
};

// @desc    Set your locality. Only live localities can be chosen.
// @route   PUT /api/localities/mine  { localityId }
// @access  Private
export const setMyLocality = async (req, res) => {
  const locality = await Locality.findById(req.body.localityId);
  if (!locality) {
    throw badRequest('Choose a locality from the list');
  }
  if (!locality.live) {
    throw badRequest(`${locality.name} is not live yet. Join the waitlist instead.`);
  }
  await User.updateOne({ _id: req.user._id }, { localityId: locality._id });
  res.json({ localityId: locality._id, locality: locality.toJSON() });
};

// @desc    The city and neighbourhood (area) at the phone's location
//          (onboarding, Profile > Your location). Saving them with
//          PUT /auth/profile { city, state, area } sets the user's locality.
//          The coordinates are only used for this lookup, never stored.
// @route   GET /api/localities/city?lat=19.12&lng=72.84
// @access  Private
export const getCityAt = async (req, res) => {
  const found = await cityAt(req.query.lat, req.query.lng);
  res.json({ city: found });
};

// @desc    Search every Indian city by name, for choosing a city by hand
// @route   GET /api/localities/cities?q=pun
// @access  Private
export const findCities = async (req, res) => {
  res.json({ items: await searchCities(req.query.q) });
};

// @desc    Search grounds, parks and halls for a game or event venue. Places
//          in `city` (the user's city) come first.
// @route   GET /api/localities/places?q=shivaji park&city=Mumbai&session=abc123
// @access  Private
export const findPlaces = async (req, res) => {
  const { q, city, session } = req.query;
  res.json({ items: await searchPlaces(q, { city: city || req.user.city, session }) });
};

// @desc    A picked venue: name, address, position, area and city, plus the
//          Nukkd locality it falls in (null when it is in none).
// @route   GET /api/localities/places/:placeId?session=abc123
// @access  Private
export const getPlace = async (req, res) => {
  const place = await placeDetails(req.params.placeId, { session: req.query.session });
  const locality = await localityForPlace(place);
  // Inside a Nukkd locality, call the area by that locality's name.
  res.json({ place: locality ? { ...place, area: locality.name } : place, localityId: locality?._id || null });
};

// The Nukkd locality a place is in: one whose name matches any of the
// place's area names (e.g. "Andheri West"), in the same city. With `create`
// (saving a game or event), a place in an area nobody has joined yet gets a
// new locality for its area, or for its city, so it still shows in lists.
export const localityForPlace = async (place, { create = false } = {}) => {
  const names = [...new Set([...(place?.areaNames || []), place?.area].filter(Boolean))];
  if (names.length) {
    const filter = { name: { $in: names.map(sameText) } };
    if (place.city) {
      filter.city = sameText(place.city);
    }
    const found = await Locality.findOne(filter);
    if (found) {
      return found;
    }
  }
  return create ? localityFor({ area: place?.area, city: place?.city, state: place?.state }) : null;
};
