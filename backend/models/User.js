import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import {
  CONNECTION_PREFERENCES,
  DEFAULT_NOTIFICATION_PREFS,
  INTERESTS,
  PROFILE_VISIBILITY,
} from '../config/catalog.js';

const notificationPrefsSchema = new mongoose.Schema(
  Object.fromEntries(Object.entries(DEFAULT_NOTIFICATION_PREFS).map(([key, value]) => [key, { type: Boolean, default: value }])),
  { _id: false },
);

const pushTokenSchema = new mongoose.Schema(
  {
    token: { type: String, required: true },
    platform: { type: String, enum: ['android', 'ios'], default: 'android' },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const userSchema = mongoose.Schema(
  {
    fullName: {
      type: String,
      required: false,
    },
    email: {
      type: String,
      required: false,
      unique: true,
      sparse: true,
    },
    password: {
      type: String,
      required: function () {
        return this.authProvider === 'local' && !this.phone;
      },
    },
    profilePicUrl: {
      type: String,
    },
    phone: {
      type: String,
      unique: true,
      sparse: true,
    },
    address: {
      type: String,
    },
    dob: {
      type: String,
    },
    gender: {
      type: String,
    },
    interests: {
      type: [String],
      default: [],
    },
    // ---- Public profile (Meet, profiles, author names) ----
    bio: {
      type: String,
      trim: true,
      maxlength: [200, 'Keep your bio under 200 characters'],
      default: '',
    },
    publicDetails: {
      type: String,
      trim: true,
      maxlength: [120, 'Keep this under 120 characters'],
      default: '',
    },
    // General locality only (a Locality id such as "loc_andheri_w"); never an address.
    localityId: {
      type: String,
      ref: 'Locality',
    },
    // The city the user lives in, found from their location or chosen from
    // the list ("Mumbai", "Maharashtra"). Coordinates are never stored.
    city: {
      type: String,
      trim: true,
      maxlength: [80, 'Choose a city from the list'],
      default: '',
    },
    state: {
      type: String,
      trim: true,
      maxlength: [80, 'Choose a city from the list'],
      default: '',
    },
    // ---- Privacy (Settings > Privacy) ----
    visibility: {
      type: String,
      enum: PROFILE_VISIBILITY,
      default: 'everyone',
    },
    connectionPreference: {
      type: String,
      enum: CONNECTION_PREFERENCES,
      default: 'open',
    },
    showLocality: {
      type: Boolean,
      default: true,
    },
    blockedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    // ---- Invites (services/referralService.js) ----
    // The code this user shares; made the first time they open Friends.
    referralCode: { type: String, unique: true, sparse: true },
    // Whose code they joined with. Set at sign-up; they become friends once
    // the account is verified.
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    // Consent to appear on the public Refer & Grow leaderboard. Off until
    // they turn it on.
    leaderboardOptIn: { type: Boolean, default: false },
    // ---- Suspension (admin panel) ----
    // A suspended account cannot sign in or use the API, and everything it
    // posted is left out of every list (see excludedUserIds).
    suspendedAt: { type: Date, default: null },
    suspendedReason: { type: String, trim: true, maxlength: 300, default: '' },
    // Profiles this user hid from their Meet suggestions.
    hiddenProfiles: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    // ---- Settings ----
    notificationPrefs: {
      type: notificationPrefsSchema,
      default: () => ({}),
    },
    recentSearches: {
      type: [String],
      default: [],
    },
    // Phones signed in to this account, for push notifications (FCM). Never
    // sent to the app: load with .select('+pushTokens').
    pushTokens: {
      type: [pushTokenSchema],
      default: [],
      select: false,
    },
    authProvider: {
      type: String,
      enum: ['local', 'google', 'phone'],
      default: 'local',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    otp: {
      type: String,
    },
    otpExpires: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Finding which account a phone is on when it signs in again.
userSchema.index({ 'pushTokens.token': 1 });

// Older accounts may hold interest values the app no longer offers.
userSchema.methods.knownInterests = function () {
  return (this.interests || []).filter((id) => INTERESTS.includes(id));
};

// Method to compare entered password with hashed password in the database
userSchema.methods.matchPassword = async function (enteredPassword) {
  if (this.authProvider !== 'local') return false;
  return await bcrypt.compare(enteredPassword, this.password);
};

// Pre-save middleware to hash the password before saving a new user
userSchema.pre('save', async function () {
  if (!this.isModified('password')) {
    return;
  }
  if (this.password) {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
  }
});

const User = mongoose.model('User', userSchema);

export default User;
