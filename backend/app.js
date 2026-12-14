import express from 'express';
import cors from 'cors';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import { trackReferralActivity } from './middleware/referralMiddleware.js';
import activityRoutes from './routes/activityRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import connectionRoutes from './routes/connectionRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';
import groupRoutes from './routes/groupRoutes.js';
import listingRoutes from './routes/listingRoutes.js';
import localityRoutes from './routes/localityRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import postRoutes from './routes/postRoutes.js';
import referralRoutes from './routes/referralRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import savedRoutes from './routes/savedRoutes.js';
import searchRoutes from './routes/searchRoutes.js';
import shopRoutes from './routes/shopRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import userRoutes from './routes/userRoutes.js';

// The Express app without a database connection or a port, so it can be
// imported by server.js and by tests.
const app = express();

// nginx on the same machine forwards requests; trust it for the caller's
// address (used to limit admin sign-in attempts).
app.set('trust proxy', 'loopback');

app.use(cors());
// Photos arrive as base64 inside JSON (profile photo, listing photos), so the
// default 100 KB body limit is too small.
app.use(express.json({ limit: '10mb' }));
// Refer & Grow: a referral counts once the new member gets active.
app.use(trackReferralActivity);

// Account and sign-in
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/localities', localityRoutes);

// One router per tab of the app
app.use('/api/posts', postRoutes); // Feed
app.use('/api/groups', groupRoutes); // Feed > Groups
app.use('/api/activities', activityRoutes); // Activities and Events
app.use('/api/shops', shopRoutes); // Shops
app.use('/api/listings', listingRoutes); // Market
app.use('/api/connections', connectionRoutes); // Meet
app.use('/api/referrals', referralRoutes); // Refer & Grow

// Shared across tabs
app.use('/api/conversations', conversationRoutes); // Messages
app.use('/api/notifications', notificationRoutes);
app.use('/api/saved', savedRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/uploads', uploadRoutes);

// Admin panel (verifying shops). Separate sign-in from the app.
app.use('/api/admin', adminRoutes);

app.get('/', (req, res) => {
  res.send('Nukkd API is running...');
});

app.use(notFound);
app.use(errorHandler);

export default app;
