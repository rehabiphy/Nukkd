// Demo community posts, groups and activities.
import { ME } from './people';
import { PHOTOS } from './photos';

const img = (id) => `https://images.unsplash.com/${id}?w=600&auto=format&fit=crop&q=80`;

const post = (id, authorId, type, text, createdAt, likeCount, extra = {}) => ({
  id,
  authorId,
  type,
  text,
  imageUri: null,
  localityId: 'loc_andheri_w',
  groupId: null,
  createdAt,
  editedAt: null,
  likeCount,
  moderationStatus: 'visible',
  pollOptions: null,
  ...extra,
});

export const buildPosts = (t) => [
  post('p_1', 'u_ananya', 'question', 'Can anyone suggest a paediatric dentist nearby who is good with toddlers? First visit, so a patient one would help.', t.hoursAgo(2), 6),
  post('p_2', 'u_aarav', 'recommendation', 'The new cycle track along the creek road is finally open. Smooth surface, well lit until about 9 PM, and far less traffic than Link Road.', t.hoursAgo(7), 31, { imageUri: PHOTOS.cycling }),
  post('p_3', 'u_vikram', 'announcement', 'Water supply to the Seaview blocks will be shut on Thursday from 10 AM to 4 PM for tank cleaning. Please store water in advance.', t.hoursAgo(11), 18, { localityId: 'loc_versova' }),
  post('p_4', 'u_priya', 'poll', 'Planning the next book circle meet. Which evening suits most people?', t.daysAgo(1), 9, {
    groupId: 'g_2',
    pollOptions: [
      { id: 'o_1', label: 'Friday', votes: 7 },
      { id: 'o_2', label: 'Saturday', votes: 12 },
      { id: 'o_3', label: 'Sunday', votes: 4 },
    ],
  }),
  post('p_5', 'u_tanvi', 'image', 'Found this fellow waiting patiently outside the bakery this morning. He seems to be a regular.', t.daysAgo(1.2), 54, { localityId: 'loc_bandra_w', imageUri: img('photo-1552053831-71594a27632d') }),
  post('p_11', 'u_ananya', 'announcement', 'Free yoga session at the Garden Lane park tomorrow at 6:30 am. Bring your own mat, all levels welcome!', t.minutesAgo(12), 24, { imageUri: PHOTOS.yogaPark }),
  post('p_6', 'u_rohan', 'discussion', 'Street lights on the lane behind the market have been out for a week. Has anyone already raised it with the ward office, or should we file a joint complaint?', t.daysAgo(2), 22, { localityId: 'loc_versova' }),
  post('p_7', ME, 'question', 'Looking for a good compost supplier nearby. Starting a few planters on the balcony and would rather buy local.', t.daysAgo(2.5), 12),
  post('p_8', 'u_sneha', 'recommendation', 'If you have kitchen scraps, the community compost pit at the garden lane park accepts them on Sunday mornings. Bring them in a covered container.', t.daysAgo(3), 27, { groupId: 'g_3' }),
  post('p_9', 'u_farhan', 'discussion', 'Thinking of starting a weekly five-a-side at the turf near Gulmohar Road. Would Sunday at 7 AM work for people?', t.daysAgo(4), 15, { localityId: 'loc_juhu' }),
  post('p_10', ME, 'recommendation', 'The cobbler opposite the post office fixed my sandals in ten minutes and refused to overcharge. Worth knowing about.', t.daysAgo(6), 8),
];

const comment = (id, postId, authorId, text, createdAt, parentId = null) => ({
  id,
  postId,
  parentId,
  authorId,
  text,
  createdAt,
});

export const buildComments = (t) => [
  comment('c_1', 'p_1', 'u_meera', 'We go to the clinic on Garden Lane. They let children explore the room first.', t.hoursAgo(1.5)),
  comment('c_2', 'p_1', 'u_ananya', 'That sounds ideal, thank you!', t.hoursAgo(1.2), 'c_1'),
  comment('c_3', 'p_2', 'u_rohan', 'Ran there yesterday. The surface is great for long runs too.', t.hoursAgo(6)),
  comment('c_4', 'p_2', 'u_sneha', 'Is it safe for kids on small cycles?', t.hoursAgo(5)),
  comment('c_5', 'p_2', 'u_aarav', 'Yes, there is a low kerb separating it from the road.', t.hoursAgo(4.5), 'c_4'),
  comment('c_6', 'p_6', 'u_vikram', 'I filed one on Monday. A joint complaint would carry more weight.', t.daysAgo(1.8)),
  comment('c_7', 'p_7', 'u_sneha', 'The nursery near the metro station has good compost.', t.hoursAgo(9)),
  comment('c_8', 'p_7', 'u_meera', 'We stock a potting mix with compost too. Happy to advise on quantities.', t.daysAgo(2)),
  comment('c_9', 'p_7', ME, 'Thanks both, I will try the nursery this weekend.', t.hoursAgo(8), 'c_7'),
  comment('c_10', 'p_9', 'u_aarav', 'Count me in if it is before 8.', t.daysAgo(3.5)),
];

const group = (id, name, interestId, localityId, createdBy, description, createdAt, coverUri = null) => ({
  id,
  coverUri,
  name,
  description,
  interestId,
  localityId,
  createdBy,
  createdAt,
});

export const buildGroups = (t) => [
  group('g_1', 'Andheri Morning Runners', 'running', 'loc_andheri_w', 'u_rohan', 'Easy-paced group runs three mornings a week. All levels welcome.', t.daysAgo(200), PHOTOS.runners),
  group('g_2', 'Lokhandwala Book Circle', 'reading', 'loc_andheri_w', 'u_priya', 'One book a month, discussed over chai.', t.daysAgo(360), PHOTOS.toys),
  group('g_3', 'Terrace Gardeners', 'gardening', 'loc_andheri_w', 'u_sneha', 'Swap seeds, cuttings and advice on growing food in small spaces.', t.daysAgo(280), img('photo-1416879595882-3373a0480b5b')),
  group('g_4', 'Weekend Cyclists', 'cycling', 'loc_andheri_w', 'u_aarav', 'Saturday rides of 20 to 40 km with a breakfast stop.', t.daysAgo(190), PHOTOS.cycling),
  group('g_5', 'Parents of Andheri West', 'parenting', 'loc_andheri_w', 'u_ananya', 'School tips, playdates and hand-me-downs.', t.daysAgo(120)),
  group('g_6', 'Board Game Nights', 'boardgames', 'loc_versova', 'u_vikram', 'Monthly game evenings. Beginners are taught the rules.', t.daysAgo(330), PHOTOS.openMic),
];

const member = (groupId, userId, role = 'member') => ({ groupId, userId, role });

export const buildGroupMembers = () => [
  member('g_1', 'u_rohan', 'admin'), member('g_1', 'u_aarav'), member('g_1', 'u_farhan'), member('g_1', 'u_ananya'),
  member('g_2', 'u_priya', 'admin'), member('g_2', 'u_vikram'), member('g_2', 'u_ananya'), member('g_2', ME),
  member('g_3', 'u_sneha', 'admin'), member('g_3', 'u_meera'), member('g_3', 'u_priya'),
  member('g_4', 'u_aarav', 'admin'), member('g_4', 'u_rohan'), member('g_4', 'u_kabir'),
  member('g_5', 'u_ananya', 'admin'), member('g_5', 'u_meera'),
  member('g_6', 'u_vikram', 'admin'), member('g_6', 'u_priya'), member('g_6', 'u_tanvi'), member('g_6', 'u_farhan'),
];

const activity = (id, title, category, organiserId, localityId, venue, startAt, durationHours, capacity, fee, description, extra = {}) => ({
  id,
  title,
  description,
  category,
  startAt,
  endAt: startAt + durationHours * 3600000,
  venue,
  localityId,
  organiserId,
  capacity,
  registrationRequirements: 'None. Just RSVP so the organiser knows numbers.',
  fee,
  coverUri: null,
  visibility: 'public',
  ...extra,
});

export const buildActivities = (t) => [
  activity('a_1', 'Sunday Morning Walk at Juhu Beach', 'fitness', 'u_rohan', 'loc_juhu', 'Juhu Beach, north end', t.inDays(3, 6, 30), 1.5, 30, 0,
    'A relaxed 5 km walk along the shore followed by coconut water. Walk at your own pace.', { coverUri: PHOTOS.runners }),
  activity('a_2', 'Terrace Gardening Workshop', 'workshops', 'u_sneha', 'loc_andheri_w', 'Community hall, Garden Lane', t.inDays(5, 10, 0), 2, 15, 200,
    'Learn to set up a container garden: soil mixes, seed starting and composting at home. Seeds are provided.',
    { coverUri: img('photo-1585320806297-9794b3e4eeae'), registrationRequirements: 'Bring gloves and a small container. Fee is paid to the organiser at the venue.' }),
  activity('a_3', 'Community Yoga in the Park', 'fitness', 'u_ananya', 'loc_andheri_w', 'Garden Lane park lawn', t.inDays(1, 7, 0), 1, 25, 0,
    'A gentle one-hour session suitable for beginners. Bring your own mat.',
    { coverUri: PHOTOS.yogaPark, registrationRequirements: 'Bring a mat and water.' }),
  activity('a_4', 'Sketch Walk: Versova Village', 'arts', 'u_tanvi', 'loc_versova', 'Versova jetty entrance', t.inDays(6, 16, 30), 2, 12, 0,
    'Walk through the fishing village and sketch boats, doorways and people. Any medium, any skill level.'),
  activity('a_5', "Kids' Storytelling Hour", 'family', 'u_priya', 'loc_andheri_w', 'Paper Trail Books, Link Road', t.inDays(4, 17, 0), 1, 20, 0,
    'Stories and a craft activity for ages four to eight. A parent or guardian must stay.',
    { coverUri: PHOTOS.toys, registrationRequirements: 'One adult per child, please.' }),
  activity('a_6', "Weekend Farmers' Market", 'markets', 'u_meera', 'loc_andheri_w', 'Palm Court courtyard', t.inDays(7, 8, 0), 5, 200, 0,
    'Local growers and home bakers selling produce, plants and preserves. Bring your own bags.', { coverUri: PHOTOS.fruits }),
  activity('a_7', 'Board Game Evening', 'social', 'u_vikram', 'loc_versova', 'Seaview clubhouse', t.inDays(2, 18, 0), 3, 8, 100,
    'Strategy and party games, with rules explained for newcomers. The fee covers snacks.',
    { registrationRequirements: 'Fee is paid to the organiser at the venue.' }),
  activity('a_8', 'Five-a-side Football', 'sports', 'u_farhan', 'loc_juhu', 'Turf near Gulmohar Road', t.inDays(3, 7, 0), 1.5, 10, 150,
    'Friendly mixed-ability game. Bibs are provided; wear studs or flats.',
    { coverUri: PHOTOS.football, registrationRequirements: 'Turf fee is split and paid at the venue.' }),
  activity('a_9', 'Beginner Cycling Loop', 'fitness', ME, 'loc_andheri_w', 'Creek road cycle track entrance', t.inDays(8, 6, 30), 1.5, 10, 0,
    'A flat 12 km loop at a conversational pace. Helmets are a must.',
    { coverUri: PHOTOS.cycling, registrationRequirements: 'Helmet required. Bring a working cycle.' }),
  activity('a_10', 'Sunday cricket, need 3 more', 'sports', 'u_kabir', 'loc_andheri_w', 'Garden Lane park ground', t.inDays(2, 18, 30), 2, 11, 0,
    'Tennis-ball cricket, 8 overs a side. Ground is booked till 8:30. Bring your own bat if you have one.', { coverUri: PHOTOS.cricket }),
  activity('a_11', 'Colony cultural evening', 'family', 'u_meera', 'loc_andheri_w', 'Community lawn, Palm Court', t.inDays(4, 19, 0), 3, 150, 0,
    'An evening of music, dance and food stalls for the whole colony. Bring your family and chairs.', { coverUri: PHOTOS.cultural }),
  activity('a_12', 'Open mic night', 'arts', 'u_tanvi', 'loc_versova', 'Cafe Chaupal, Yari Road', t.inDays(3, 20, 0), 2, 40, 100,
    'Poetry, songs and stand-up from neighbours. Sign up for a five-minute slot at the door.', { coverUri: PHOTOS.openMic, registrationRequirements: 'Pay the organiser at the door and show your name on the list.' }),
];

const rsvp = (activityId, userId, index, t) => ({
  id: `r_${activityId}_${userId}`,
  activityId,
  userId,
  status: 'going',
  createdAt: t.daysAgo(1 + index * 0.3),
});

const ATTENDEES = {
  a_1: ['u_aarav', 'u_farhan', 'u_ananya', 'u_vikram', 'u_priya'],
  a_2: ['u_meera', 'u_priya', 'u_vikram', 'u_aarav'],
  a_3: [ME, 'u_sneha', 'u_meera', 'u_priya', 'u_tanvi', 'u_aarav'],
  a_4: ['u_kabir', 'u_ananya'],
  a_5: ['u_ananya', 'u_meera', 'u_sneha'],
  a_6: ['u_sneha', 'u_priya', 'u_aarav', 'u_rohan', 'u_ananya', 'u_vikram', 'u_kabir'],
  // Full: capacity is 8.
  a_7: ['u_priya', 'u_aarav', 'u_rohan', 'u_sneha', 'u_kabir', 'u_ananya', 'u_meera', 'u_farhan'],
  a_8: ['u_aarav', 'u_rohan', 'u_kabir'],
  a_9: ['u_aarav', 'u_rohan'],
  a_10: ['u_aarav', 'u_rohan', 'u_farhan', 'u_vikram', 'u_priya', 'u_tanvi', 'u_ananya', 'u_meera'],
  a_11: ['u_sneha', 'u_priya', 'u_aarav', 'u_rohan', 'u_ananya', 'u_vikram', 'u_kabir', 'u_tanvi', 'u_farhan'],
  a_12: ['u_kabir', 'u_rohan', 'u_meera', 'u_aarav', 'u_farhan'],
};

export const buildRsvps = (t) =>
  Object.keys(ATTENDEES).flatMap((activityId) => ATTENDEES[activityId].map((userId, index) => rsvp(activityId, userId, index, t)));
