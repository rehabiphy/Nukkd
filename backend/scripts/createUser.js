// Creates an app account that signs in with email and password, already
// verified (no email OTP), or sets a new password for an existing one.
//   npm run create-user -- user@example.com "Full Name"
// The password is asked for and never shown or stored in shell history.
// On a server without a terminal, pass it as USER_PASSWORD instead.
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import readline from 'node:readline';
import { ensureUsableDns } from '../config/db.js';
import User from '../models/User.js';

dotenv.config();

const MIN_PASSWORD = 8; // as in authController's register

const [rawEmail, ...nameParts] = process.argv.slice(2);
const email = String(rawEmail || '').trim().toLowerCase();
const name = nameParts.join(' ').trim();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run create-user -- <email> "<full name>"');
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

let password = process.env.USER_PASSWORD;
if (!password) {
  password = await askHidden(`Password (at least ${MIN_PASSWORD} characters): `);
  if ((await askHidden('Type it again: ')) !== password) {
    console.error('The passwords do not match.');
    process.exit(1);
  }
}
if (!password || password.length < MIN_PASSWORD) {
  console.error(`Use a password of at least ${MIN_PASSWORD} characters.`);
  process.exit(1);
}

ensureUsableDns();
await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/nukkd');
const escaped = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const existing = await User.findOne({ email: new RegExp(`^${escaped}$`, 'i') });
if (existing) {
  // Password login only works for local accounts (see matchPassword).
  existing.authProvider = 'local';
  existing.password = password;
  existing.isVerified = true;
  existing.otp = undefined;
  existing.otpExpires = undefined;
  if (name) existing.fullName = name;
  await existing.save();
  console.log(`Updated the password for ${existing.email}`);
} else {
  const user = await User.create({
    fullName: name || email.split('@')[0],
    email,
    password,
    authProvider: 'local',
    isVerified: true,
  });
  console.log(`Created user ${user.email}`);
}
await mongoose.disconnect();
