import User from '../models/User.js';
import generateToken from '../utils/generateToken.js';
import { uploadFile } from '../services/storageService.js';
import { sendEmail } from '../utils/sendEmail.js';
import { verifyGoogleIdToken } from '../services/googleAuthService.js';
import { CONNECTION_PREFERENCES, DEFAULT_NOTIFICATION_PREFS, PROFILE_VISIBILITY } from '../config/catalog.js';
import Locality from '../models/Locality.js';
import { fitLocalityToCity, localityFor } from '../services/localityService.js';
import { SUSPENDED_MESSAGE } from '../services/userService.js';

// Profile, privacy and settings fields the app's screens use, added to every
// account response next to the original fields.
const profileFields = (user) => ({
  bio: user.bio || '',
  publicDetails: user.publicDetails || '',
  localityId: user.localityId || null,
  city: user.city || '',
  state: user.state || '',
  visibility: user.visibility || 'everyone',
  connectionPreference: user.connectionPreference || 'open',
  showLocality: user.showLocality !== false,
  notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS, ...(user.notificationPrefs?.toObject?.() || user.notificationPrefs || {}) },
  joinedAt: user.createdAt ? new Date(user.createdAt).getTime() : null,
});

// The account's locality, so the app can name it even when it is a
// neighbourhood the app has not seen yet.
const localityCard = async (user) => (user.localityId ? (await Locality.findById(user.localityId))?.toJSON() || null : null);

// Emails are stored lower-case and trimmed. Lookups ignore case, so accounts
// saved before that still match.
const normalizeEmail = (email) => String(email || '').trim().toLowerCase();
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const emailQuery = (email) => ({ email: new RegExp(`^${escapeRegex(normalizeEmail(email))}$`, 'i') });
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

// Helper to generate 6 digit OTP
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res) => {
  try {
    const fullName = String(req.body.fullName || '').trim();
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');

    const errors = {};
    if (fullName.length < 2) errors.fullName = 'Enter your name.';
    if (!EMAIL_PATTERN.test(email)) errors.email = 'Enter a valid email address.';
    if (password.length < MIN_PASSWORD) errors.password = `Use at least ${MIN_PASSWORD} characters.`;
    if (Object.keys(errors).length) {
      return res.status(400).json({ message: 'Check the highlighted fields.', errors });
    }

    const userExists = await User.findOne(emailQuery(email));

    if (userExists && userExists.isVerified) {
      return res.status(400).json({
        message: 'An account with this email already exists. Log in instead.',
        errors: { email: 'An account with this email already exists.' },
      });
    }

    const otp = generateOTP();
    const otpExpires = Date.now() + 10 * 60 * 1000; // 10 minutes

    let user;

    if (userExists && !userExists.isVerified) {
      // User exists but hasn't verified email, update their details
      userExists.fullName = fullName;
      userExists.password = password;
      userExists.otp = otp;
      userExists.otpExpires = otpExpires;
      user = await userExists.save();
    } else {
      user = await User.create({
        fullName,
        email,
        password,
        otp,
        otpExpires,
      });
    }

    if (user) {
      try {
        await sendEmail({
          email: user.email,
          subject: 'Nukkd - Email Verification OTP',
          message: `Your OTP for email verification is: ${otp}\nThis OTP is valid for 10 minutes.`,
        });

        res.status(201).json({
          message: 'Registration successful! Please check your email for the OTP.',
          email: user.email,
        });
      } catch (error) {
        console.error('Email could not be sent', error);
        res.status(500).json({ message: 'Error sending email. Please try again.' });
      }
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Auth user & get token
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Enter your email and password.' });
    }

    const user = await User.findOne(emailQuery(email));

    if (user && (await user.matchPassword(password))) {
      if (!user.isVerified) {
        // Automatically send a new OTP if trying to login without verification
        const otp = generateOTP();
        user.otp = otp;
        user.otpExpires = Date.now() + 10 * 60 * 1000;
        await user.save();

        try {
          await sendEmail({
            email: user.email,
            subject: 'Nukkd - Email Verification OTP',
            message: `Your new OTP for email verification is: ${otp}\nThis OTP is valid for 10 minutes.`,
          });
        } catch (error) {
          console.error('Email could not be sent', error);
        }

        return res.status(401).json({
          message: 'Please verify your email first. A new OTP has been sent.',
          unverified: true,
          email: user.email,
        });
      }

      if (user.suspendedAt) {

        return res.status(403).json({ message: SUSPENDED_MESSAGE, suspended: true });

      }

      res.json({
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        profilePicUrl: user.profilePicUrl,
        token: generateToken(user._id),
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Verify OTP
// @route   POST /api/auth/verify-otp
// @access  Public
export const verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    const user = await User.findOne(emailQuery(email));

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'User is already verified' });
    }

    if (user.otp !== otp || user.otpExpires < Date.now()) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    // Mark as verified and clear OTP
    user.isVerified = true;
    user.otp = undefined;
    user.otpExpires = undefined;
    await user.save();

    if (user.suspendedAt) {

      return res.status(403).json({ message: SUSPENDED_MESSAGE, suspended: true });

    }

    res.json({
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      profilePicUrl: user.profilePicUrl,
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Resend OTP
// @route   POST /api/auth/resend-otp
// @access  Public
export const resendOtp = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne(emailQuery(email));

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'User is already verified' });
    }

    const otp = generateOTP();
    user.otp = otp;
    user.otpExpires = Date.now() + 10 * 60 * 1000;
    await user.save();

    try {
      await sendEmail({
        email: user.email,
        subject: 'Nukkd - Resend Email Verification OTP',
        message: `Your new OTP for email verification is: ${otp}\nThis OTP is valid for 10 minutes.`,
      });

      res.json({ message: 'A new OTP has been sent to your email.' });
    } catch (error) {
      console.error('Email could not be sent', error);
      res.status(500).json({ message: 'Error sending email. Please try again.' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Google Sign In & Auth
// @route   POST /api/auth/google-login
// @access  Public
export const googleLogin = async (req, res) => {
  try {
    let google;
    try {
      google = await verifyGoogleIdToken(req.body?.idToken);
    } catch (err) {
      return res.status(err.status || 401).json({ message: err.message });
    }
    const { email, name, picture } = google;

    // Find or create user
    let user = await User.findOne(emailQuery(email));

    if (user) {
      if (user.authProvider !== 'google') {
        user.authProvider = 'google';
        user.profilePicUrl = user.profilePicUrl || picture;
        // Google has verified the address, so no email OTP is needed.
        user.isVerified = true;
        await user.save();
      }
    } else {
      user = await User.create({
        fullName: name,
        email,
        profilePicUrl: picture,
        authProvider: 'google',
        isVerified: true,
      });
    }

    if (user.suspendedAt) {

      return res.status(403).json({ message: SUSPENDED_MESSAGE, suspended: true });

    }

    res.json({
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      profilePicUrl: user.profilePicUrl,
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Phone Login / Generate OTP
// @route   POST /api/auth/phone-login
// @access  Public
export const phoneLogin = async (req, res) => {
  try {
    const { phone } = req.body;
    if (!phone) {
      return res.status(400).json({ message: 'Phone number is required' });
    }
    
    let user = await User.findOne({ phone });
    const otp = '123456'; // Default mock OTP
    const otpExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
    
    if (!user) {
      user = await User.create({
        phone,
        authProvider: 'phone',
        isVerified: false,
        otp,
        otpExpires
      });
    } else {
      user.otp = otp;
      user.otpExpires = otpExpires;
      await user.save();
    }
    
    res.json({ message: 'OTP sent successfully', phone: user.phone });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Verify Phone OTP & Login
// @route   POST /api/auth/phone-verify
// @access  Public
export const verifyPhoneOtp = async (req, res) => {
  try {
    const { phone, otp } = req.body;
    if (!phone || !otp) {
      return res.status(400).json({ message: 'Phone and OTP are required' });
    }
    
    const user = await User.findOne({ phone });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    if (user.otp !== otp || user.otpExpires < Date.now()) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }
    
    user.isVerified = true;
    user.otp = undefined;
    user.otpExpires = undefined;
    await user.save();
    
    if (user.suspendedAt) {
    
      return res.status(403).json({ message: SUSPENDED_MESSAGE, suspended: true });
    
    }
    
    res.json({
      _id: user._id,
      fullName: user.fullName || '',
      email: user.email || '',
      phone: user.phone,
      profilePicUrl: user.profilePicUrl || '',
      address: user.address || '',
      dob: user.dob || '',
      gender: user.gender || '',
      interests: user.interests || [],
      ...profileFields(user),
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update User Profile
// @route   PUT /api/auth/profile
// @access  Private
export const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    if (req.body.fullName !== undefined) user.fullName = req.body.fullName;
    if (req.body.email !== undefined) user.email = req.body.email;
    if (req.body.phone !== undefined) user.phone = req.body.phone;
    if (req.body.address !== undefined) user.address = req.body.address;
    if (req.body.dob !== undefined) user.dob = req.body.dob;
    if (req.body.gender !== undefined) user.gender = req.body.gender;
    if (req.body.interests !== undefined) user.interests = req.body.interests;
    if (req.body.bio !== undefined) user.bio = req.body.bio;
    if (req.body.publicDetails !== undefined) user.publicDetails = req.body.publicDetails;
    if (req.body.showLocality !== undefined) user.showLocality = !!req.body.showLocality;
    if (req.body.city !== undefined) {
      // A city and its state are saved together; clearing the city clears both.
      user.city = String(req.body.city || '').trim();
      user.state = user.city ? String(req.body.state || '').trim() : '';
      // The neighbourhood found from the phone's location becomes the user's
      // locality. A city picked by hand keeps a locality already in that
      // city, or uses the whole city.
      const area = String(req.body.area || '').trim();
      if (user.city && area) {
        const locality = await localityFor({ area, city: user.city, state: user.state });
        if (locality) user.localityId = locality._id;
      } else {
        await fitLocalityToCity(user);
      }
    }
    if (req.body.visibility !== undefined) {
      if (!PROFILE_VISIBILITY.includes(req.body.visibility)) {
        return res.status(400).json({ message: 'Choose who can find you' });
      }
      user.visibility = req.body.visibility;
    }
    if (req.body.connectionPreference !== undefined) {
      if (!CONNECTION_PREFERENCES.includes(req.body.connectionPreference)) {
        return res.status(400).json({ message: 'Choose who can send you requests' });
      }
      user.connectionPreference = req.body.connectionPreference;
    }
    if (req.body.localityId !== undefined) {
      if (!(await Locality.exists({ _id: req.body.localityId, live: true }))) {
        return res.status(400).json({ message: 'Choose a live locality' });
      }
      user.localityId = req.body.localityId;
    }
    if (req.body.profilePicUrl !== undefined) {
      const picUrl = req.body.profilePicUrl;
      // Upload to ImageKit if it's a base64 payload
      if (picUrl && (picUrl.startsWith('data:image/') || picUrl.startsWith('/9j/') || picUrl.length > 500)) {
        try {
          const uploadResult = await uploadFile(picUrl, `profile_${user._id}_${Date.now()}`);
          user.profilePicUrl = uploadResult.url;
        } catch (uploadErr) {
          console.error('ImageKit upload failed, using fallback:', uploadErr);
          user.profilePicUrl = picUrl;
        }
      } else {
        user.profilePicUrl = picUrl;
      }
    }
    
    let updatedUser;
    try {
      updatedUser = await user.save();
    } catch (saveError) {
      if (saveError.name === 'ValidationError') {
        const errors = Object.fromEntries(Object.entries(saveError.errors).map(([field, e]) => [field, e.message]));
        return res.status(400).json({ message: 'Check the highlighted fields', errors });
      }
      throw saveError;
    }
    
    res.json({
      _id: updatedUser._id,
      fullName: updatedUser.fullName || '',
      email: updatedUser.email || '',
      phone: updatedUser.phone || '',
      profilePicUrl: updatedUser.profilePicUrl || '',
      address: updatedUser.address || '',
      dob: updatedUser.dob || '',
      gender: updatedUser.gender || '',
      interests: updatedUser.interests || [],
      ...profileFields(updatedUser),
      locality: await localityCard(updatedUser),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get current user profile (for auto-login)
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (user) {
      // Accounts put in a Mumbai locality while living elsewhere move to their city.
      if (await fitLocalityToCity(user)) {
        await User.updateOne({ _id: user._id }, { localityId: user.localityId });
      }
      res.json({
        locality: await localityCard(user),
        _id: user._id,
        fullName: user.fullName || '',
        email: user.email || '',
        phone: user.phone || '',
        profilePicUrl: user.profilePicUrl || '',
        address: user.address || '',
        dob: user.dob || '',
        gender: user.gender || '',
        interests: user.interests || [],
        ...profileFields(user),
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


