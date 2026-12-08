// Demo listings, shops and catalogues.
import { ME } from './people';
import { PHOTOS } from './photos';

const img = (id) => `https://images.unsplash.com/${id}?w=600&auto=format&fit=crop&q=80`;

const listing = (id, title, price, category, subcategory, condition, sellerId, localityId, createdAt, description, extra = {}) => ({
  id,
  title,
  description,
  price,
  category,
  subcategory,
  condition,
  images: [],
  localityId,
  sellerId,
  createdAt,
  status: 'active',
  negotiable: false,
  ...extra,
});

export const buildListings = (t) => [
  listing('l_1', 'MacBook Air M1 (8GB / 256GB)', 52000, 'electronics', 'Laptops', 'like_new', 'u_kabir', 'loc_juhu', t.hoursAgo(8),
    'Two years old, used for photo editing. Battery health 91%. Comes with the original charger and box. No dents or scratches.',
    { negotiable: true, images: [img('photo-1517336714731-489689fd1ca8'), img('photo-1611186871348-b1ce696e52c9')] }),
  listing('l_2', 'Samsung Galaxy S22 5G', 24500, 'electronics', 'Phones', 'good', 'u_farhan', 'loc_juhu', t.daysAgo(1),
    '128GB, Phantom Black. Light wear on the frame, screen is spotless. Includes a case and a fast charger.',
    { images: [img('photo-1610945265064-0e34e5519bbf')] }),
  listing('l_3', 'Matte Ceramic Vase Trio', 1200, 'home', 'Decor', 'new', 'u_meera', 'loc_andheri_w', t.daysAgo(2),
    'Set of three handmade vases in matte charcoal. Never used, still in the packaging.',
    { images: [img('photo-1581781870027-04212e231e96'), img('photo-1612196808214-b8e1d6145a8c')] }),
  listing('l_4', '21-Speed Hybrid Bicycle', 8500, 'sports', 'Cycles', 'good', 'u_aarav', 'loc_andheri_w', t.hoursAgo(20),
    'Medium frame, 26-inch wheels. New brake pads and a freshly oiled chain. Selling because I upgraded.',
    { negotiable: true, images: [img('photo-1485965120184-e220f721d03e'), img('photo-1532298229144-0ec0c57515c7')] }),
  listing('l_5', 'Ergonomic Mesh Office Chair', 4200, 'furniture', 'Chairs', 'like_new', 'u_rohan', 'loc_versova', t.daysAgo(3),
    'Adjustable lumbar support and armrests. Used for six months while working from home.',
    { images: [img('photo-1505797149-43b0069ec26b')] }),
  listing('l_6', 'Solid Wood Study Table', 6500, 'furniture', 'Tables', 'good', 'u_priya', 'loc_andheri_w', t.daysAgo(4),
    'Sheesham wood, 4 ft wide with two drawers. A few surface marks, very sturdy. Buyer arranges pickup.',
    { negotiable: true, images: [PHOTOS.studyTable] }),
  listing('l_7', 'Set of 12 Mystery Novels', 900, 'books', 'Fiction', 'good', 'u_priya', 'loc_andheri_w', t.daysAgo(5),
    'Paperbacks in readable condition. Happy to sell as a set only.', { images: [PHOTOS.toys] }),
  listing('l_8', 'Front-Load Washing Machine 7kg', 14000, 'appliances', 'Washing machines', 'good', 'u_vikram', 'loc_versova', t.daysAgo(6),
    'Four years old and working well. Moving to a smaller flat. Ground-floor pickup.',
    { status: 'reserved' }),
  listing('l_9', "Kids' Cotton Kurta Set (2-3 yrs)", 650, 'fashion', 'Kids', 'new', 'u_ananya', 'loc_andheri_w', t.daysAgo(2.5),
    'Never worn, tags attached. Bought the wrong size.'),
  listing('l_10', 'Yoga Mat with Two Blocks', 700, 'sports', 'Fitness gear', 'like_new', 'u_ananya', 'loc_andheri_w', t.daysAgo(7),
    '6mm non-slip mat with a carry strap and two cork blocks.'),
  listing('l_11', 'Mixer Grinder 750W', 1800, 'appliances', 'Kitchen', 'fair', 'u_sneha', 'loc_andheri_w', t.daysAgo(8),
    'Works fine, one jar lid is cracked. Three jars included.',
    { negotiable: true }),
  listing('l_12', 'Three-tier Indoor Plant Stand', 1500, 'home', 'Garden', 'new', ME, 'loc_andheri_w', t.daysAgo(3),
    'Powder-coated metal stand, holds up to nine small pots. Assembled once and never used.'),
  listing('l_13', 'Portable Bluetooth Speaker', 2200, 'electronics', 'Audio', 'good', ME, 'loc_andheri_w', t.daysAgo(14),
    'Ten hours of battery, splash resistant.', { status: 'sold' }),
  listing('l_14', '3-seater sofa, grey fabric', 8500, 'furniture', 'Sofas', 'good', 'u_vikram', 'loc_andheri_w', t.hoursAgo(3),
    'Two years old, no stains. Moving out so selling quickly. Pickup from Palm Court.', { negotiable: true, images: [PHOTOS.sofa] }),
  listing('l_15', 'Hero cycle, 21 gear', 3200, 'sports', 'Cycles', 'good', 'u_kabir', 'loc_andheri_w', t.hoursAgo(5),
    'Used for one year, new tyres. Bell and lock included.', { images: [PHOTOS.cycle] }),
];

const WEEK = [0, 1, 2, 3, 4, 5, 6];
const MON_SAT = [1, 2, 3, 4, 5, 6];

const shop = (id, ownerId, name, category, localityId, address, description, schedule, createdAt, extra = {}) => ({
  id,
  ownerId,
  name,
  coverUri: null,
  description,
  category,
  address,
  localityId,
  hours: schedule.hours,
  openDays: schedule.openDays,
  opensAt: schedule.opensAt,
  closesAt: schedule.closesAt,
  contactPreferences: { inAppMessages: true, showPhone: false },
  verification: 'verified',
  createdAt,
  ...extra,
});

const daily = (open, close, openLabel, closeLabel) => ({
  hours: [{ label: 'Every day', value: `${openLabel} – ${closeLabel}` }],
  openDays: WEEK,
  opensAt: open,
  closesAt: close,
});

const monSat = (open, close, openLabel, closeLabel) => ({
  hours: [
    { label: 'Mon – Sat', value: `${openLabel} – ${closeLabel}` },
    { label: 'Sunday', value: 'Closed' },
  ],
  openDays: MON_SAT,
  opensAt: open,
  closesAt: close,
});

export const buildShops = (t) => [
  shop('s_1', 'u_vikram', 'Sagar Daily Needs', 'grocery', 'loc_versova', 'Shop 4, Seaview Arcade, Versova', 'Family-run grocery with fresh produce, dairy and everyday staples.', daily(420, 1320, '7:00 AM', '10:00 PM'), t.daysAgo(400),
    { coverUri: PHOTOS.store }),
  shop('s_2', 'u_sneha', 'Green Basket Organics', 'grocery', 'loc_andheri_w', '12 Garden Lane, Andheri West', 'Organic vegetables, cold-pressed oils and millets sourced from small farms.', monSat(540, 1230, '9:00 AM', '8:30 PM'), t.daysAgo(220),
    { coverUri: PHOTOS.fruits }),
  shop('s_3', 'u_ananya', 'Threadline Boutique', 'fashion', 'loc_andheri_w', '2nd Floor, Lotus Plaza, Andheri West', 'Handloom kurtas, block-print sarees and custom tailoring.', monSat(660, 1260, '11:00 AM', '9:00 PM'), t.daysAgo(150),
    { verification: 'pending', coverUri: PHOTOS.tailor }),
  shop('s_4', 'u_kabir', 'Pixel Point Electronics', 'electronics', 'loc_juhu', '7 Juhu Tara Road, Juhu', 'Cameras, lenses, phone accessories and repairs for small gadgets.', monSat(630, 1260, '10:30 AM', '9:00 PM'), t.daysAgo(480),
    { coverUri: PHOTOS.repairs }),
  shop('s_5', 'u_meera', "Meera's Kitchen Garden", 'home', 'loc_andheri_w', '21 Palm Court, Andheri West', 'Herb saplings, planters, potting mix and handmade ceramics for the home.', daily(540, 1200, '9:00 AM', '8:00 PM'), t.daysAgo(300),
    { coverUri: img('photo-1416879595882-3373a0480b5b') }),
  shop('s_6', 'u_rohan', 'Stride Sports', 'sports', 'loc_versova', '3 Yari Road, Versova', 'Running shoes, cycling gear and fitness accessories with a gait-check corner.', monSat(600, 1260, '10:00 AM', '9:00 PM'), t.daysAgo(170),
    { coverUri: PHOTOS.cycle }),
  shop('s_7', 'u_farhan', 'Wellnest Health Store', 'health', 'loc_juhu', '15 Gulmohar Road, Juhu', 'Supplements, ayurvedic products, first-aid supplies and wellness essentials.', daily(480, 1380, '8:00 AM', '11:00 PM'), t.daysAgo(90),
    { verification: 'unverified', coverUri: PHOTOS.grocery }),
  shop('s_8', 'u_priya', 'Paper Trail Books & Stationery', 'books', 'loc_andheri_w', '9 Link Road, Andheri West', 'New and second-hand books, art supplies and school stationery.', monSat(600, 1230, '10:00 AM', '8:30 PM'), t.daysAgo(410),
    { coverUri: PHOTOS.toys }),
];

const product = (id, shopId, name, price, unit, description, extra = {}) => ({
  id,
  shopId,
  name,
  description,
  price,
  unit,
  inStock: true,
  imageUri: null,
  ...extra,
});

export const buildShopProducts = () => [
  product('sp_1', 's_1', 'Alphonso Mangoes', 600, 'per dozen', 'Ratnagiri mangoes, naturally ripened.', { imageUri: img('photo-1542838132-92c53300491e') }),
  product('sp_2', 's_1', 'Fresh Paneer', 110, '250 g', 'Made every morning.'),
  product('sp_3', 's_1', 'Whole Wheat Atta', 280, '5 kg', 'Stone-ground chakki atta.'),
  product('sp_4', 's_1', 'Filter Coffee Powder', 190, '250 g', '80/20 coffee and chicory blend.', { inStock: false }),

  product('sp_5', 's_2', 'Organic Vegetable Box', 450, 'per box', 'Seven seasonal vegetables, about 4 kg.'),
  product('sp_6', 's_2', 'Cold-pressed Groundnut Oil', 380, '1 litre', 'Wood-pressed in small batches.'),
  product('sp_7', 's_2', 'Foxtail Millet', 140, '1 kg', 'Unpolished millet.'),

  product('sp_8', 's_3', 'Handloom Cotton Kurta', 1450, 'each', 'Available in sizes S to XL.'),
  product('sp_9', 's_3', 'Block-print Dupatta', 780, 'each', 'Natural dyes, hand printed.'),
  product('sp_10', 's_3', 'Linen Shirt', 1650, 'each', 'Relaxed fit, four colours.'),

  product('sp_11', 's_4', '50mm f/1.8 Prime Lens', 9800, 'each', 'Compatible with most mirrorless mounts.'),
  product('sp_12', 's_4', 'Fast Charger 33W', 899, 'each', 'USB-C with a braided cable.'),
  product('sp_13', 's_4', 'Tempered Glass Screen Guard', 299, 'each', 'Fitting included.'),
  product('sp_14', 's_4', 'Camera Sling Bag', 1850, 'each', 'Fits one body and two lenses.', { inStock: false }),

  product('sp_15', 's_5', 'Curry Leaf Sapling', 120, 'each', 'Six-month-old plant in a nursery bag.'),
  product('sp_16', 's_5', 'Terracotta Planter Set', 650, 'set of 3', 'Hand-thrown, with drainage plates.', { imageUri: img('photo-1581781870027-04212e231e96') }),
  product('sp_17', 's_5', 'Organic Potting Mix', 220, '5 kg', 'Cocopeat, compost and neem cake.'),
  product('sp_18', 's_5', 'Herb Starter Kit', 480, 'per kit', 'Basil, mint and coriander seeds with pots.'),

  product('sp_19', 's_6', 'Road Running Shoes', 4200, 'per pair', 'Neutral cushioning, sizes 6 to 11.'),
  product('sp_20', 's_6', 'Cycling Helmet', 1600, 'each', 'Adjustable fit with a rear light.'),
  product('sp_21', 's_6', 'Resistance Band Set', 750, 'set of 5', 'Light to extra heavy.'),

  product('sp_22', 's_7', 'Multivitamin Tablets', 420, '60 tablets', 'Daily essentials.'),
  product('sp_23', 's_7', 'Digital Thermometer', 260, 'each', 'Fast-read with a flexible tip.'),
  product('sp_24', 's_7', 'Ashwagandha Powder', 310, '200 g', 'Single-ingredient ayurvedic powder.'),

  product('sp_25', 's_8', 'Second-hand Paperback Bundle', 500, 'set of 5', 'Pick any five from the bargain shelf.'),
  product('sp_26', 's_8', 'Watercolour Set', 890, '24 shades', 'Student-grade pans with a brush.'),
  product('sp_27', 's_8', 'A5 Dotted Notebook', 240, 'each', '160 pages, lay-flat binding.'),
];

const review = (id, shopId, authorId, rating, text, createdAt) => ({
  id,
  targetType: 'shop',
  targetId: shopId,
  authorId,
  rating,
  text,
  createdAt,
});

export const buildShopReviews = (t) => [
  review('rv_1', 's_1', 'u_aarav', 5, 'Reliable and always stocked. The paneer is excellent.', t.daysAgo(4)),
  review('rv_2', 's_1', 'u_tanvi', 4, 'Good prices. Gets crowded in the evenings.', t.daysAgo(18)),
  review('rv_3', 's_2', 'u_meera', 5, 'The vegetable box is great value and very fresh.', t.daysAgo(7)),
  review('rv_4', 's_2', 'u_ananya', 4, 'Good quality. Would like more leafy greens.', t.daysAgo(22)),
  review('rv_5', 's_4', 'u_tanvi', 5, 'Kabir helped me pick the right lens and let me test it.', t.daysAgo(10)),
  review('rv_6', 's_4', 'u_rohan', 4, 'Fair pricing on accessories.', t.daysAgo(35)),
  review('rv_7', 's_5', 'u_sneha', 5, 'Healthy saplings and honest advice on what will survive a balcony.', t.daysAgo(3)),
  review('rv_8', 's_5', 'u_priya', 5, 'Lovely planters. My mint is thriving.', t.daysAgo(16)),
  review('rv_9', 's_5', 'u_vikram', 4, 'Good potting mix. Limited parking.', t.daysAgo(28)),
  review('rv_10', 's_6', 'u_aarav', 4, 'Helpful staff and a decent cycling section.', t.daysAgo(12)),
  review('rv_11', 's_8', 'u_vikram', 5, 'A proper neighbourhood bookshop. Great second-hand shelf.', t.daysAgo(9)),
  review('rv_12', 's_8', 'u_ananya', 5, "Wonderful children's section.", t.daysAgo(25)),
];
