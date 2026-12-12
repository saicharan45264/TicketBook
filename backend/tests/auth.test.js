const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/db/prisma');

describe('Auth API (/api/auth)', () => {
  beforeEach(async () => {
    await prisma.otpVerification.deleteMany();
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user and returns user + JWT token', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Alice Johnson',
          email: 'alice@example.com',
          password: 'Password123!',
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'USER',
      });
      expect(res.body.user).not.toHaveProperty('passwordHash');
    });

    it('rejects duplicate email with 409', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(409);
      expect(res.body).toHaveProperty('error');
    });

    it('rejects invalid input (missing name, bad email, short password) with 400', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: '',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'SecretPassword1!',
      });
    });

    it('logs in with valid credentials and returns JWT token', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'SecretPassword1!',
      });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('token');
      expect(res.body.user).toMatchObject({
        name: 'Bob Smith',
        email: 'bob@example.com',
        role: 'USER',
      });
      expect(res.body.user).not.toHaveProperty('passwordHash');
    });

    it('rejects wrong password with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword!',
      });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('rejects unknown email with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'unknown@example.com',
        password: 'SecretPassword1!',
      });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('Registration OTP Verification (/api/auth/register/send-otp & verify-otp)', () => {
    it('rejects mismatched password and confirmPassword with 400', async () => {
      const res = await request(app)
        .post('/api/auth/register/send-otp')
        .send({
          name: 'Charlie',
          email: 'charlie@example.com',
          password: 'Password123!',
          confirmPassword: 'DifferentPassword!',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/match/i);
    });

    it('sends OTP, rejects invalid OTP, and creates user on valid OTP', async () => {
      const sendRes = await request(app)
        .post('/api/auth/register/send-otp')
        .send({
          name: 'Charlie',
          email: 'charlie@example.com',
          password: 'Password123!',
          confirmPassword: 'Password123!',
        });

      expect(sendRes.status).toBe(200);

      const badVerify = await request(app)
        .post('/api/auth/register/verify-otp')
        .send({ email: 'charlie@example.com', otp: '000000' });
      expect(badVerify.status).toBe(400);

      const record = await prisma.otpVerification.findUnique({
        where: { email_purpose: { email: 'charlie@example.com', purpose: 'REGISTER' } },
      });
      expect(record).toBeTruthy();

      const okVerify = await request(app)
        .post('/api/auth/register/verify-otp')
        .send({ email: 'charlie@example.com', otp: record.otp });

      expect(okVerify.status).toBe(201);
      expect(okVerify.body).toHaveProperty('token');
      expect(okVerify.body.user.email).toBe('charlie@example.com');
    });
  });

  describe('Forgot Password (/api/auth/forgot-password/send-otp & reset)', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Dana',
        email: 'dana@example.com',
        password: 'OldPassword1!',
      });
    });

    it('sends reset OTP, validates confirmPassword, resets password, and allows login with new password', async () => {
      const sendRes = await request(app)
        .post('/api/auth/forgot-password/send-otp')
        .send({ email: 'dana@example.com' });
      expect(sendRes.status).toBe(200);

      const record = await prisma.otpVerification.findUnique({
        where: { email_purpose: { email: 'dana@example.com', purpose: 'RESET_PASSWORD' } },
      });
      expect(record).toBeTruthy();

      const mismatchRes = await request(app)
        .post('/api/auth/forgot-password/reset')
        .send({
          email: 'dana@example.com',
          otp: record.otp,
          newPassword: 'NewPassword1!',
          confirmPassword: 'WrongConfirm1!',
        });
      expect(mismatchRes.status).toBe(400);

      const resetRes = await request(app)
        .post('/api/auth/forgot-password/reset')
        .send({
          email: 'dana@example.com',
          otp: record.otp,
          newPassword: 'NewPassword1!',
          confirmPassword: 'NewPassword1!',
        });
      expect(resetRes.status).toBe(200);

      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'dana@example.com', password: 'NewPassword1!' });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body).toHaveProperty('token');
    });
  });
});
