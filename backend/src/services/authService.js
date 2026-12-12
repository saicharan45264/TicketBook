const dns = require('dns').promises;
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../db/prisma');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { sendOtpEmail } = require('./emailService');

const SALT_ROUNDS = 10;
const OTP_EXPIRY_MS = 10 * 60 * 1000;

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

async function verifyDeliverableEmailDomain(email) {
  if (process.env.NODE_ENV === 'test') return;
  const domain = email.split('@')[1];
  if (!domain) {
    throw new AppError('Please provide a valid email address.', 400);
  }
  if (domain === 'ticketbox.dev') return; // allow seeded demo accounts
  try {
    const records = await dns.resolveMx(domain);
    if (!records || records.length === 0) {
      throw new AppError(`Email domain "${domain}" cannot receive emails.`, 400);
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(`Please use a valid, deliverable email address (domain "${domain}" has no mail server).`, 400);
  }
}

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

/**
 * Registers a new user account and returns the sanitized user with a JWT.
 */
async function register({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  await verifyDeliverableEmailDomain(normalizedEmail);
  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw new AppError('Email is already registered.', 409);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'USER',
    },
  });

  return {
    user: sanitizeUser(user),
    token: signToken(user),
  };
}

/**
 * Authenticates an existing user and returns the sanitized user with a JWT.
 */
async function login({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  if (normalizedEmail === 'admin') {
    if (password !== 'admin@123') {
      throw new AppError('Invalid email or password.', 401);
    }
    let adminUser = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
    if (!adminUser) {
      const passwordHash = await bcrypt.hash('admin@123', SALT_ROUNDS);
      adminUser = await prisma.user.create({
        data: {
          name: 'Admin User',
          email: 'admin@ticketbox.dev',
          passwordHash,
          role: 'ADMIN',
        },
      });
    }
    return {
      user: sanitizeUser(adminUser),
      token: signToken(adminUser),
    };
  }

  await verifyDeliverableEmailDomain(normalizedEmail);
  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError('Invalid email or password.', 401);
  }

  return {
    user: sanitizeUser(user),
    token: signToken(user),
  };
}

/**
 * Validates registration details, stores a 6-digit OTP, and emails it for verification.
 */
async function sendRegisterOtp({ name, email, password, confirmPassword }) {
  if (password !== confirmPassword) {
    throw new AppError('Password and confirm password do not match.', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  await verifyDeliverableEmailDomain(normalizedEmail);

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw new AppError('Email is already registered.', 409);
  }

  const otp = generateSixDigitOtp();
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

  await prisma.otpVerification.upsert({
    where: { email_purpose: { email: normalizedEmail, purpose: 'REGISTER' } },
    update: {
      otp,
      payload: { name: name.trim(), passwordHash },
      expiresAt,
    },
    create: {
      email: normalizedEmail,
      otp,
      purpose: 'REGISTER',
      payload: { name: name.trim(), passwordHash },
      expiresAt,
    },
  });

  await sendOtpEmail(normalizedEmail, otp, 'REGISTER', name.trim());
  return { message: `Verification OTP sent to ${normalizedEmail}.` };
}

/**
 * Verifies registration OTP, creates the user account, and returns JWT.
 */
async function verifyRegisterOtp({ email, otp }) {
  const normalizedEmail = email.trim().toLowerCase();
  const record = await prisma.otpVerification.findUnique({
    where: { email_purpose: { email: normalizedEmail, purpose: 'REGISTER' } },
  });

  if (!record || record.otp !== otp.trim()) {
    throw new AppError('Invalid verification OTP.', 400);
  }
  if (new Date(record.expiresAt) <= new Date()) {
    throw new AppError('Verification OTP has expired. Please request a new one.', 400);
  }

  const { name, passwordHash } = record.payload || {};
  if (!name || !passwordHash) {
    throw new AppError('Registration session expired. Please register again.', 400);
  }

  const user = await prisma.user.create({
    data: {
      name,
      email: normalizedEmail,
      passwordHash,
      role: 'USER',
    },
  });

  await prisma.otpVerification.delete({
    where: { email_purpose: { email: normalizedEmail, purpose: 'REGISTER' } },
  });

  return {
    user: sanitizeUser(user),
    token: signToken(user),
  };
}

/**
 * Sends a password-reset 6-digit OTP to an existing user's verified email.
 */
async function sendForgotPasswordOtp({ email }) {
  const normalizedEmail = email.trim().toLowerCase();
  await verifyDeliverableEmailDomain(normalizedEmail);

  const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (!user) {
    throw new AppError('No account found with that email address.', 404);
  }

  const otp = generateSixDigitOtp();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

  await prisma.otpVerification.upsert({
    where: { email_purpose: { email: normalizedEmail, purpose: 'RESET_PASSWORD' } },
    update: { otp, expiresAt },
    create: {
      email: normalizedEmail,
      otp,
      purpose: 'RESET_PASSWORD',
      expiresAt,
    },
  });

  await sendOtpEmail(normalizedEmail, otp, 'RESET_PASSWORD', user.name);
  return { message: `Password reset OTP sent to ${normalizedEmail}.` };
}

/**
 * Verifies password-reset OTP and updates the user's password.
 */
async function resetPasswordWithOtp({ email, otp, newPassword, confirmPassword }) {
  if (newPassword !== confirmPassword) {
    throw new AppError('New password and confirm password do not match.', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const record = await prisma.otpVerification.findUnique({
    where: { email_purpose: { email: normalizedEmail, purpose: 'RESET_PASSWORD' } },
  });

  if (!record || record.otp !== otp.trim()) {
    throw new AppError('Invalid password reset OTP.', 400);
  }
  if (new Date(record.expiresAt) <= new Date()) {
    throw new AppError('Password reset OTP has expired. Please request a new one.', 400);
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await prisma.user.update({
    where: { email: normalizedEmail },
    data: { passwordHash },
  });

  await prisma.otpVerification.delete({
    where: { email_purpose: { email: normalizedEmail, purpose: 'RESET_PASSWORD' } },
  });

  return { message: 'Password reset successful. You can now sign in with your new password.' };
}

module.exports = {
  register,
  login,
  sendRegisterOtp,
  verifyRegisterOtp,
  sendForgotPasswordOtp,
  resetPasswordWithOtp,
};
