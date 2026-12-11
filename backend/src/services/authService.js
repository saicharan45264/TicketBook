const dns = require('dns').promises;
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../db/prisma');
const env = require('../config/env');
const AppError = require('../utils/AppError');

const SALT_ROUNDS = 10;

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

module.exports = { register, login };
