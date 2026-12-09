// Creates an admin panel account, or sets a new password for an existing one.
//   npm run create-admin -- admin@example.com "Your Name"
// The password is asked for and never shown or stored in shell history.
// On a server without a terminal, pass it as ADMIN_PASSWORD instead.
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import readline from 'node:readline';
import { ensureUsableDns } from '../config/db.js';
import Admin from '../models/Admin.js';

dotenv.config();

const [email, ...nameParts] = process.argv.slice(2);
const name = nameParts.join(' ').trim();
if (!email || !email.includes('@')) {
  console.error('Usage: npm run create-admin -- <email> "<name>"');
  process.exit(1);
}

// Reads a line without echoing what is typed.
const askHidden = (question) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (text) => {
      if (text.startsWith(question)) {
        rl.output.write(question);
      }
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  password = await askHidden('Password (at least 10 characters): ');
  if ((await askHidden('Type it again: ')) !== password) {
    console.error('The passwords do not match.');
    process.exit(1);
  }
}
if (!password || password.length < 10) {
  console.error('Use a password of at least 10 characters.');
  process.exit(1);
}

ensureUsableDns();
await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/nukkd');
const existing = await Admin.findOne({ email: email.toLowerCase() });
if (existing) {
  existing.password = password;
  existing.active = true;
  if (name) existing.name = name;
  await existing.save();
  console.log(`Updated the password for ${existing.email}`);
} else {
  const admin = await Admin.create({ email, name: name || email.split('@')[0], password });
  console.log(`Created admin ${admin.email}`);
}
await mongoose.disconnect();
