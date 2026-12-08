import Locality from '../models/Locality.js';
import User from '../models/User.js';
import { badRequest } from '../utils/httpError.js';
import { cityAt, searchCities } from '../services/placesService.js';

// @desc    Neighbourhoods, live ones first (Change locality)
// @route   GET /api/localities
// @access  Public
export const getLocalities = async (req, res) => {
  const localities = await Locality.find().sort({ live: -1, name: 1 });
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

// @desc    The city at the phone's location (onboarding, Settings > City).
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
