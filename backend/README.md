# Nukkd API

Express 5 + MongoDB (Mongoose) backend for the Nukkd app. One module per tab of
the app: Feed, Activities, Events, Shops, Market and Meet, plus Messages,
Notifications, Saved, Search and Reports.

## Run it

```bash
npm install
npm run seed   # adds the pilot localities; safe to run again
npm run fix:feed-areas   # once: puts localities on the map for the 15 km Feed (dry run; add -- --apply)
npm run dev    # or: npm start
```

`.env` needs `MONGO_URI`, `JWT_SECRET`, `EMAIL_USER`, `EMAIL_PASSWORD`,
`GOOGLE_CLIENT_ID` and `IMAGEKIT_PRIVATE_KEY`. Optional: `PORT` (5000) and
`APP_TIME_ZONE` (`Asia/Kolkata`, used for shop opening hours and the
"today"/"weekend" filters).

`GOOGLE_CLIENT_ID` is the **Web** OAuth client, the app's `webClientId`.

Push notifications (FCM) need the Firebase service account, from Firebase >
Project settings > Service accounts > Generate new private key. Copy three of
its values into `.env`, the key on one line with `\n` for the line breaks, and
never commit the JSON file:

```
FIREBASE_PROJECT_ID=nukkd-501116
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-...@nukkd-501116.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

Without them the server runs with push off. `npm run check:push` checks the
key and FCM against Google; `npm run check:push -- <fcmToken>` also sends a
test push to that phone. `npm test` runs the tests.

`ALLOW_MOCK_GOOGLE_LOGIN=true` lets `mock_<email>` tokens sign in on a
developer machine. Never set it on the server: it signs in as anyone.

## Layout

```
server.js            loads .env, connects to MongoDB, starts listening
app.js               Express app: middleware and one router per module
config/              db connection; catalog.js holds the ids shared with the app
models/              one Mongoose model per collection
controllers/         request handlers, one file per module
routes/              URL -> controller, one file per module
middleware/          protect / optionalAuth, error handling
services/            users and blocking, notifications, image uploads (ImageKit)
utils/               query parsing, errors, time zone helpers, token, email
scripts/             seedLocalities.js, fixFeedAreas.js
```

## Conventions

- **Shapes match the app's models** (`app/src/data/models.js`): `id` rather than
  `_id`, references end in `Id` (`sellerId`, `authorId`), and dates are epoch
  milliseconds. Content also carries a small user card (`seller`, `author`,
  `organiser`, `owner`) with `{ id, displayName, avatarUri, localityId }`.
- **Lists** return `{ items, total, page, hasMore }` and accept `?page=&limit=`
  (default 20, maximum 50).
- **Errors** return `{ message, errors? }`. Form validation failures are `400` with
  `errors` keyed by field, matching the app's form errors.
- **Auth**: send `Authorization: Bearer <token>`. Browse endpoints also work for
  guests; anything that changes data needs a token.
- **Blocking** works both ways: content from people you blocked, and from
  people who blocked you, is left out of every list.
- **Images**: send a hosted URL or base64 from the image picker in any image
  field (`images`, `imageUri`, `coverUri`). Base64 is uploaded to ImageKit and
  the URL is stored. Bodies can be up to 10 MB.
- **Notifications** are created for comments, replies, likes, messages,
  connection requests, RSVPs, cancellations and shop reviews. Each person's
  notification preferences are respected.

## Endpoints

All paths start with `/api`. 🔒 = needs a token. Other endpoints work for guests too.

### Account: `/auth`, `/users`, `/localities`

| Method | Path | |
| --- | --- | --- |
| POST | `/auth/register`, `/auth/login`, `/auth/verify-otp`, `/auth/resend-otp` | Email sign-up and sign-in. `register` takes an optional `referralCode` (a friend's invite code; `400` with `errors.referralCode` if it is not valid): once the email is verified, the two are friends and the referral starts (see Refer & Grow) |
| POST | `/auth/google-login` | Google sign-in. An optional `referralCode` makes a new account friends with the code's owner; the answer then has `referralApplied` |
| GET 🔒 | `/auth/me` | Your account, profile, privacy and notification settings |
| PUT 🔒 | `/auth/profile` | Update `fullName`, `profilePicUrl`, `interests`, `bio`, `publicDetails`, `localityId`, `visibility`, `connectionPreference`, `showLocality` (and the onboarding fields). `city`, `state` and `area` set where you live: with an `area` (found from the phone) your neighbourhood becomes that area, created if new; without one it becomes the whole city. The answer includes `locality` |
| GET | `/users/:id` | Public profile with `reputation`, `sharedInterests`, `connectionStatus`, `isBlocked`, `isHidden`, `referralBadge` (`{ id, name }` of their highest badge, or `null`) |
| GET / POST 🔒 | `/users/:id/reviews` | A neighbour's reviews / review them |
| POST / DELETE 🔒 | `/users/:id/block` | Block / unblock |
| POST / DELETE 🔒 | `/users/:id/hide` | Hide from / show in your Meet suggestions |
| GET 🔒 | `/users/me/blocked`, `/users/me/hidden` | Settings > Privacy lists |
| DELETE 🔒 | `/users/me` | Delete account and content. Body `{ "confirm": "DELETE" }` |
| GET | `/localities` | Neighbourhoods in your city (signed in), else the pilot list; `live` first |
| GET 🔒 | `/localities/city?lat&lng` | `{ city: { city, state, country, area } }` for a rounded position, from Google Maps |
| PUT 🔒 | `/localities/mine` | Set your locality `{ localityId }` |

Localities are made as people use Nukkd: `loc_<city>_<area>` for a
neighbourhood and `loc_<city>` for a whole city (`auto: true`). Venues on new
activities create theirs the same way. Lists filtered by `localityId` show the
whole city that locality is in. Accounts without a locality in their city are
moved to the city's on `GET /auth/me`.

### Feed: `/posts`, `/groups`

| Method | Path | |
| --- | --- | --- |
| GET | `/posts?types=question,poll&groupId&authorId&localityId&q` | Feed: posts from your neighbourhood in the last 7 days first, then the rest of your city, newest first. Posts are tagged with your neighbourhood. Each post has `likeCount`, `liked`, `commentCount`, `pollOptions[].votes`, `pollTotal`, `myVote` |
| POST 🔒 | `/posts` | `{ type, text, imageUri?, groupId?, pollOptions?: string[] }` |
| GET / PUT 🔒 / DELETE 🔒 | `/posts/:id` | Read / edit (author) / delete (author) |
| POST / DELETE 🔒 | `/posts/:id/like` | Like / unlike |
| POST 🔒 | `/posts/:id/vote` | `{ optionId }`; voting again changes your vote |
| GET / POST 🔒 | `/posts/:id/comments` | Comments with nested `replies` / add `{ text, parentId? }` |
| DELETE 🔒 | `/posts/:id/comments/:commentId` | Comment author or post author |
| GET | `/groups?q&interestIds&mine&sharedOnly&localityId` | Groups with `memberCount`, `isMember`, `isAdmin` |
| POST 🔒 | `/groups` | `{ name, description, interestId, coverUri? }`; you become admin |
| GET | `/groups/:id`, `/groups/:id/members` | |
| POST / DELETE 🔒 | `/groups/:id/join` | Join / leave |
| PATCH 🔒 | `/groups/:id/members/:userId` | Admins: `{ role: "admin" \| "member" }` |

### Activities and Events: `/activities`

| Method | Path | |
| --- | --- | --- |
| GET | `/activities?kind=game\|event&category&when=today\|week\|weekend&free&paid&q&organiserId` | Upcoming, soonest first. Each has `kind`, `goingCount`, `spotsLeft`, `isFull`, `isGoing`, `isOrganiser` |
| GET 🔒 | `/activities/mine` | `{ hosting, attending }` |
| POST 🔒 | `/activities` | `{ title, description, category, startAt, endAt, venue, capacity, fee?, registrationRequirements?, coverUri? }` |
| GET / PUT 🔒 | `/activities/:id` | Read / edit (organiser) |
| POST 🔒 | `/activities/:id/cancel` | Organiser cancels; everyone going is notified |
| POST / DELETE 🔒 | `/activities/:id/rsvp` | Join (`409` when full) / can't make it |
| GET | `/activities/:id/participants` | Who's going |

### Shops: `/shops`

| Method | Path | |
| --- | --- | --- |
| GET | `/shops?q&category&openNow&verified&sort=rating\|name\|newest&ownerId` | Each shop has `rating { average, count }` and `openNow`. `q` also matches catalogue items |
| GET 🔒 | `/shops/mine` | Your shop or `null` |
| POST 🔒 | `/shops` | Register (one per person): `{ name, description, category, address, weeklyHours, inAppMessages, photos? }`. `weeklyHours` is a list of `{ day: 0–6 (Sunday = 0), opensAt, closesAt }` in minutes from midnight, up to 3 ranges a day; closing at or before opening runs past midnight, `1440` is midnight, missing days are closed (see `utils/hours.js`). Older apps may still send `hoursText`. `photos` (up to 10, URLs to keep or base64 to upload) replaces the gallery; the first is `coverUri` |
| GET / PUT 🔒 | `/shops/:id` | Read / edit (owner). Editing a `rejected` shop sends it back to `pending` |
| GET / POST 🔒 | `/shops/:id/products` | Catalogue / add `{ name, price, unit?, description?, imageUri? }` |
| GET / PATCH 🔒 / DELETE 🔒 | `/shops/products/:productId` | Read / edit or toggle `inStock` / remove |
| GET / POST 🔒 | `/shops/:id/reviews` | Reviews / review `{ rating, text, images? }` (up to 3 photos); reviewing again replaces your review |

### Market: `/listings`

| Method | Path | |
| --- | --- | --- |
| GET | `/listings?q&category&conditions=new,good&minPrice&maxPrice&negotiable&sort=newest\|price_low\|price_high&sellerId` | Active and reserved listings |
| GET 🔒 | `/listings/mine?status` | Your listings in every status |
| POST 🔒 | `/listings` | `{ title, description, price, category, subcategory?, condition, images?, negotiable?, localityId? }` |
| GET / PUT 🔒 / DELETE 🔒 | `/listings/:id` | Read / edit / delete (seller) |
| PATCH 🔒 | `/listings/:id/status` | `{ status: "active" \| "reserved" \| "sold" }` |

### Meet: `/connections`

| Method | Path | |
| --- | --- | --- |
| GET 🔒 | `/connections/discover?q&interestIds&localityId` | Suggested locals, most shared interests first |
| GET 🔒 | `/connections` | `{ incoming, outgoing, connected }` |
| POST 🔒 | `/connections/:userId` | Send a request. `403` when their preference doesn't allow it |
| POST 🔒 | `/connections/:userId/accept`, `/connections/:userId/decline` | |
| DELETE 🔒 | `/connections/:userId` | Cancel your request or remove a friend |

### Refer & Grow: `/referrals`

Each person has a 6-character invite code (made on first ask) and a link,
`https://nukkd.rehabiphy.com/?ref=CODE#download`, which shows the code on the
website. Whoever signs up with the code becomes their friend straight away
and a referral starts as `pending`. It becomes `successful` once the new
member has a complete profile (name, 3 interests, city or locality) **and**
has posted, commented, listed, hosted, RSVPed, reviewed or opened a shop.
Installing or signing up alone earns nothing. Each member is referred once;
self-referral is refused. A referral is `held` for an admin instead when the
two signed in on the same phone, or when the inviter already had 5 become
active that day. Rejected ones do not count (the two stay friends).

Successful referrals earn badges at 1, 5, 10, 25 and 50 (First Connector,
Neighbourhood Connector, Community Builder, Local Champion, NUKKD Ambassador):
recognition only, never money, coins or credits. The check runs after every
successful `POST`/`PUT` by a referred member (`middleware/referralMiddleware.js`)
and when the inviter opens Refer & Grow. Notifications use type `referral`.

| Method | Path | |
| --- | --- | --- |
| GET 🔒 | `/referrals/me` | `{ code, link, canRedeem, leaderboardOptIn, stats: { invited, successful, pending, held }, badges, current, next: { …, remaining }, referrals: [{ user, status, step, joinedAt, successfulAt }] }`. `step` is `profile` or `activity` while pending |
| POST 🔒 | `/referrals/redeem` | `{ code }`: a friend's code, entered after signing up. Once per account, in its first 7 days (`403` otherwise). Answers the new friend's profile card |
| PUT 🔒 | `/referrals/leaderboard-consent` | `{ optIn }`. Nobody appears on the leaderboard until they turn this on |
| GET 🔒 | `/referrals/leaderboard?month&scope` | `month`: this month (default) or last, `YYYY-MM` in Indian time. `scope`: `city` (default when you have one) or `all`. `{ month, scope, city, entries: [{ rank, user, count, badge, isMe }], me: { count, rank, optIn } }`: top 50 who agreed to appear, most successful referrals that month first |

### Shared

| Method | Path | |
| --- | --- | --- |
| GET / POST 🔒 | `/conversations` | Inbox with `otherUser`, `lastMessage`, `unread`, `unreadTotal` / start a chat `{ userId, context?: { type, id, title } }` (reuses the existing chat) |
| GET 🔒 | `/conversations/unread-count`, `/conversations/:id` | |
| GET / POST 🔒 | `/conversations/:id/messages` | Oldest first (`?before=<ms>` for older) / send `{ text }` |
| POST 🔒 | `/conversations/:id/read` | Mark read |
| GET 🔒 | `/notifications`, `/notifications/unread-count` | |
| PATCH 🔒 | `/notifications/:id/read` | |
| POST 🔒 | `/notifications/read-all` | |
| POST 🔒 | `/notifications/devices` | `{ token, platform }`: this phone's FCM token, after sign-in |
| DELETE 🔒 | `/notifications/devices` | `{ token }`: on sign-out |
| GET / PUT 🔒 | `/notifications/preferences` | `{ push, message, comment, listing, shop, activity, community, connection }` |
| GET 🔒 | `/saved?kind=listing\|shop\|post\|activity\|profile`, `/saved/counts` | |
| POST / DELETE 🔒 | `/saved` `{ kind, targetId }` / `/saved/:kind/:targetId` | Save / unsave |
| GET | `/search?q&module=all\|community\|activities\|shops\|buysell\|meetlocals` | `{ buysell, shops, community, activities, meetlocals, total }` |
| GET | `/search/suggestions?q` | Up to 5 titles |
| GET / DELETE 🔒 | `/search/recent` | Recent searches |
| POST 🔒 | `/reports` | `{ targetType, targetId, reason, details? }` |
| POST 🔒 | `/uploads` | `{ image, folder }` → `{ url }` |

### Admin panel: `/admin`

Used by the admin panel (`admin/` in this repo, served at `https://admin.nukkd.rehabiphy.com/`). Admins
are separate accounts, not app users: create one, or reset its password, with

```bash
npm run create-admin -- admin@example.com "Your Name"
```

It asks for the password (at least 10 characters); on a server without a
terminal, set `ADMIN_PASSWORD=...` for that one command. Admin tokens last 12
hours and only work on these endpoints; app tokens never work here. After 5
wrong passwords for one email from one address, sign-in is refused for 15
minutes.

🛡 = needs an admin token.

| Method | Path | |
| --- | --- | --- |
| POST | `/admin/auth/login` | `{ email, password }` → `{ token, admin }` |
| GET 🛡 | `/admin/auth/me` | The signed-in admin |
| GET 🛡 | `/admin/stats` | `{ shops: { pending, verified, rejected, unverified, total } }` |
| GET 🛡 | `/admin/shops?status=pending\|verified\|rejected\|unverified\|all&q` | With `owner { name, email, phone }`, `localityName`, `productCount`. Pending comes oldest first |
| GET 🛡 | `/admin/shops/:id` | Also `products` and `reviewedBy` |
| GET 🛡 | `/admin/referrals?status=held\|pending\|successful\|rejected\|all&page` | Referrals with `referrer`, `referred`, `holdReason`, and `counts` per status. Held comes oldest first |
| PATCH 🛡 | `/admin/referrals/:id` | `{ decision: 'approve' \| 'reject', reason }`. Approve a held or rejected one (it counts; the inviter is told); reject any other (needs a reason, kept in the activity log) |
| PATCH 🛡 | `/admin/shops/:id/verification` | `{ status: 'verified' \| 'rejected', note }`. A rejection needs a `note` (10–300 characters), which the owner sees on My shop. The owner gets a notification and push |

Shop `verification` is `pending` (new or edited after a rejection), `verified`,
`rejected` (with `verificationNote`) or `unverified` (older shops).
