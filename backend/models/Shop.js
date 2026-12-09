import mongoose from 'mongoose';
import { MAX_SHOP_PHOTOS, SHOP_CATEGORIES, SHOP_VERIFICATION } from '../config/catalog.js';
import { toClient } from './plugins/toClient.js';

// A local store on the Shops tab. One shop per owner.
const shopSchema = mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    name: {
      type: String,
      required: [true, 'Add the shop name'],
      trim: true,
      maxlength: [60, 'Keep the name under 60 characters'],
    },
    // The first of `photos`, kept for lists and the page header.
    coverUri: { type: String, default: null },
    // Photo gallery added by the owner: shop front, inside, products.
    photos: {
      type: [String],
      default: [],
      validate: [(photos) => photos.length <= MAX_SHOP_PHOTOS, `Add up to ${MAX_SHOP_PHOTOS} photos`],
    },
    description: {
      type: String,
      required: [true, 'Add a short description'],
      trim: true,
      maxlength: [500, 'Keep the description under 500 characters'],
    },
    category: { type: String, required: [true, 'Choose a category'], enum: SHOP_CATEGORIES },
    // Public business address supplied by the owner.
    address: { type: String, required: [true, 'Add the shop address'], trim: true, maxlength: 200 },
    localityId: { type: String, ref: 'Locality', required: true },
    // Free text shown on the shop page, e.g. "Mon-Sat 9 am - 9 pm".
    hours: {
      type: [{ label: String, value: String, _id: false }],
      default: [],
    },
    // Opening hours per day, like Google (see utils/hours.js). Used for the
    // shop page and "Open now". Empty means unknown: the shop never claims to
    // be open.
    weeklyHours: {
      type: [
        {
          day: { type: Number, min: 0, max: 6, required: true },
          opensAt: { type: Number, min: 0, max: 1439, required: true },
          closesAt: { type: Number, min: 1, max: 1440, required: true },
          _id: false,
        },
      ],
      default: [],
    },
    // Older shops: one time range for a set of days. Read through
    // weeklyHoursOf(); cleared when the owner saves weekly hours.
    openDays: { type: [Number], default: [] },
    opensAt: { type: Number, min: 0, max: 1440, default: 0 },
    closesAt: { type: Number, min: 0, max: 1440, default: 0 },
    contactPreferences: {
      inAppMessages: { type: Boolean, default: true },
      showPhone: { type: Boolean, default: false },
    },
    // Set by an admin in the admin panel (PATCH /api/admin/shops/:id/verification).
    verification: { type: String, enum: SHOP_VERIFICATION, default: 'pending' },
    // Why the shop was rejected, shown to the owner on My shop.
    verificationNote: { type: String, default: '', trim: true, maxlength: 300 },
    verifiedAt: { type: Date, default: null },
    // Admin who last reviewed the shop. Not sent to the app.
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
  },
  { timestamps: true },
);

shopSchema.index({ verification: 1, updatedAt: 1 });
shopSchema.plugin(toClient, { hidden: ['reviewedBy'] });

const Shop = mongoose.model('Shop', shopSchema);

export default Shop;
