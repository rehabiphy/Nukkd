// Readies the data for the nearby (15 km) Feed. Run once after deploying it.
//   1. Places every locality on the map (Google Geocoding, once per locality),
//      so its posts reach the areas around it.
//   2. Moves posts and groups filed under a locality in another city than
//      their author's (or creator's) own: older accounts were put in a Mumbai
//      locality wherever they lived, so their posts and groups showed in
//      Mumbai lists.
// Prints what it would change; nothing is written without --apply.
//   npm run fix:feed-areas            (dry run)
//   npm run fix:feed-areas -- --apply
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { ensureUsableDns } from '../config/db.js';
import Group from '../models/Group.js';
import Locality from '../models/Locality.js';
import Post from '../models/Post.js';
import User from '../models/User.js';
import { ensureCenter, sameText } from '../services/localityService.js';

dotenv.config();
ensureUsableDns();

const apply = process.argv.includes('--apply');
await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/nukkd');
await Locality.syncIndexes();

// 1. Centres
const unplaced = await Locality.find({ center: { $exists: false } }).lean();
let placed = 0;
for (const locality of unplaced) {
  if (!apply) {
    console.log(`would place ${locality._id} (${locality.name}, ${locality.city})`);
    continue;
  }
  if (await ensureCenter(locality)) {
    placed += 1;
  } else {
    console.log(`could not place ${locality._id} (${locality.name}, ${locality.city})`);
  }
}
console.log(apply ? `Placed ${placed} of ${unplaced.length} localities` : `${unplaced.length} localities to place`);

// 2. Posts and groups in another city than their author
const localities = new Map((await Locality.find().select('city').lean()).map((l) => [l._id, l.city]));
const sameCity = (a, b) => !!a && !!b && sameText(a).test(b);
const authors = await User.find({ localityId: { $ne: null } }).select('localityId').lean();
let moved = 0;
for (const author of authors) {
  const home = author.localityId;
  const homeCity = localities.get(home);
  if (!homeCity) {
    continue;
  }
  for (const [Model, owner, label] of [[Post, 'authorId', 'post'], [Group, 'createdBy', 'group']]) {
    const docs = await Model.find({ [owner]: author._id, localityId: { $ne: home } }).select('localityId').lean();
    const stale = docs.filter((d) => !sameCity(localities.get(d.localityId), homeCity));
    if (!stale.length) {
      continue;
    }
    console.log(`${apply ? 'moving' : 'would move'} ${stale.length} ${label}(s) of ${author._id} to ${home}`);
    if (apply) {
      await Model.updateMany({ _id: { $in: stale.map((d) => d._id) } }, { $set: { localityId: home } });
    }
    moved += stale.length;
  }
}
console.log(apply ? `Moved ${moved} posts and groups` : `${moved} posts and groups to move. Run again with --apply to write.`);

await mongoose.disconnect();
