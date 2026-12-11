const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../src/db/prisma');
const env = require('../src/config/env');

async function resetDatabase() {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

async function createTestUser({
  name = 'Test User',
  email = 'user@example.com',
  password = 'Password123!',
  role = 'USER',
} = {}) {
  const passwordHash = await bcrypt.hash(password, 4);
  const user = await prisma.user.create({
    data: { name, email, passwordHash, role },
  });
  const token = jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    env.jwtSecret,
    { expiresIn: '1h' }
  );
  return { user, token };
}

module.exports = { resetDatabase, createTestUser };
