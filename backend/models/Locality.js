import mongoose from 'mongoose';
import { toClient } from './plugins/toClient.js';

// A neighbourhood. The pilot ones (config/catalog.js) have readable ids
// ("loc_andheri_w"); the rest are made from people's location the first time
// someone there joins ("loc_lucknow_telibagh"), or are a whole city
// ("loc_lucknow") when Google names no neighbourhood. See localityService.

// A GeoJSON point: coordinates are [longitude, latitude].
const pointSchema = mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true },
  },
  { _id: false },
);

const localitySchema = mongoose.Schema({
  _id: { type: String, required: true },
  name: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  state: { type: String, trim: true, default: '' },
  live: { type: Boolean, default: false },
  // Made from someone's location, not from the pilot list.
  auto: { type: Boolean, default: false },
  imageUri: { type: String, default: null },
  // The middle of the area (from Google, or the pilot list), so the Feed can
  // show posts from areas nearby. Missing until it has been looked up.
  center: { type: pointSchema, default: undefined },
});

localitySchema.index({ city: 1, name: 1 });
localitySchema.index({ center: '2dsphere' });

localitySchema.plugin(toClient, { hidden: ['center'] });

const Locality = mongoose.model('Locality', localitySchema);

export default Locality;
