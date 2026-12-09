import mongoose from 'mongoose';
import { ACTIVITY_CATEGORIES, ACTIVITY_VISIBILITY } from '../config/catalog.js';
import { toClient } from './plugins/toClient.js';

const placeSchema = new mongoose.Schema(
  {
    placeId: { type: String, required: true, maxlength: 300 },
    name: { type: String, trim: true, maxlength: 120, default: '' },
    address: { type: String, trim: true, maxlength: 300, default: '' },
    area: { type: String, trim: true, maxlength: 80, default: '' },
    city: { type: String, trim: true, maxlength: 80, default: '' },
    state: { type: String, trim: true, maxlength: 80, default: '' },
    lat: { type: Number, min: -90, max: 90, default: null },
    lng: { type: Number, min: -180, max: 180, default: null },
  },
  { _id: false },
);

// A game (Activities tab) or event (Events tab). Which tab it shows on follows
// its category: see GAME_CATEGORIES.
const activitySchema = mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Add a title'],
      trim: true,
      minlength: [3, 'Use at least 3 characters'],
      maxlength: [80, 'Keep the title under 80 characters'],
    },
    description: {
      type: String,
      required: [true, 'Add a description'],
      trim: true,
      maxlength: [1000, 'Keep the description under 1000 characters'],
    },
    category: { type: String, enum: ACTIVITY_CATEGORIES, required: [true, 'Choose a category'] },
    startAt: { type: Date, required: [true, 'Choose a start time'] },
    endAt: {
      type: Date,
      required: [true, 'Choose an end time'],
      validate: [
        function (value) {
          return !this.startAt || value > this.startAt;
        },
        'End time must be after the start time',
      ],
    },
    // Venue name or approximate location; never a home address.
    venue: { type: String, required: [true, 'Add a venue'], trim: true, maxlength: 120 },
    // The venue as picked from Google Maps, when it was (older activities and
    // typed venues have none).
    place: { type: placeSchema, default: null },
    // The Nukkd locality the venue is in. Follows the picked place; null for
    // a place outside every Nukkd locality.
    localityId: { type: String, ref: 'Locality', default: null },
    organiserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    capacity: {
      type: Number,
      required: [true, 'Add how many people can join'],
      min: [2, 'Allow at least 2 people'],
      max: [500, 'Allow at most 500 people'],
      validate: [Number.isInteger, 'Enter a whole number'],
    },
    registrationRequirements: { type: String, trim: true, maxlength: 200, default: '' },
    // 0 = free. Shown only: Nukkd takes no payments.
    fee: { type: Number, min: [0, 'Fee cannot be negative'], default: 0 },
    coverUri: { type: String, default: null },
    visibility: { type: String, enum: ACTIVITY_VISIBILITY, default: 'public' },
  },
  { timestamps: true },
);

activitySchema.index({ visibility: 1, endAt: 1, startAt: 1 });
activitySchema.plugin(toClient);

const Activity = mongoose.model('Activity', activitySchema);

export default Activity;
