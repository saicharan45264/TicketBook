const crypto = require('crypto');
const request = require('supertest');
const env = require('../src/config/env');

const mockOrdersCreate = jest.fn();
const mockPaymentsRefund = jest.fn();

jest.mock('razorpay', () => {
  return jest.fn().mockImplementation(() => ({
    orders: {
      create: mockOrdersCreate,
    },
    payments: {
      refund: mockPaymentsRefund,
    },
  }));
});

const app = require('../src/app');
const prisma = require('../src/db/prisma');
const { resetDatabase, createTestUser } = require('./helpers');

describe('Payments API (/api/payments - Razorpay INR)', () => {
  let userToken;
  let upcomingEvent;

  beforeEach(async () => {
    await resetDatabase();
    mockOrdersCreate.mockReset();
    mockPaymentsRefund.mockReset();

    env.razorpayKeyId = 'rzp_test_123456';
    env.razorpayKeySecret = 'rzp_secret_123456';

    ({ token: userToken } = await createTestUser({
      name: 'Priya Sharma',
      email: 'priya@example.com',
      role: 'USER',
    }));

    upcomingEvent = await prisma.event.create({
      data: {
        eventCode: 'RZP-1',
        name: 'Indie Music Fest',
        venue: 'Mumbai Dome',
        category: 'concert',
        dateTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        ticketPrice: 499,
        seatsAvailable: 10,
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('POST /api/payments/create-order', () => {
    it('creates a Razorpay INR order in paise for valid event and ticket count', async () => {
      mockOrdersCreate.mockResolvedValue({
        id: 'order_test_999',
        amount: 99800,
        currency: 'INR',
      });

      const res = await request(app)
        .post('/api/payments/create-order')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ eventId: upcomingEvent.id, tickets: 2 });

      expect(res.status).toBe(200);
      expect(mockOrdersCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 99800,
          currency: 'INR',
        })
      );
      expect(res.body).toMatchObject({
        orderId: 'order_test_999',
        amount: 99800,
        currency: 'INR',
        keyId: 'rzp_test_123456',
      });
    });

    it('rejects order creation when tickets exceed seatsAvailable', async () => {
      const res = await request(app)
        .post('/api/payments/create-order')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ eventId: upcomingEvent.id, tickets: 25 });

      expect(res.status).toBe(400);
      expect(mockOrdersCreate).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/payments/verify-and-book', () => {
    it('verifies HMAC signature, books tickets, decrements seats, and saves Razorpay IDs', async () => {
      const orderId = 'order_test_abc';
      const paymentId = 'pay_test_xyz';
      const signature = crypto
        .createHmac('sha256', env.razorpayKeySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      const res = await request(app)
        .post('/api/payments/verify-and-book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventId: upcomingEvent.id,
          tickets: 2,
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: signature,
        });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        eventId: upcomingEvent.id,
        tickets: 2,
        totalPrice: 998,
        status: 'CONFIRMED',
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
      });

      const updatedEvent = await prisma.event.findUnique({ where: { id: upcomingEvent.id } });
      expect(updatedEvent.seatsAvailable).toBe(8);
    });

    it('rejects invalid payment signature with 400 without changing seats', async () => {
      const res = await request(app)
        .post('/api/payments/verify-and-book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventId: upcomingEvent.id,
          tickets: 2,
          razorpay_order_id: 'order_test_abc',
          razorpay_payment_id: 'pay_test_xyz',
          razorpay_signature: 'invalid_signature',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/signature/i);

      const unchanged = await prisma.event.findUnique({ where: { id: upcomingEvent.id } });
      expect(unchanged.seatsAvailable).toBe(10);
    });
  });

  describe('POST /api/bookings/:id/cancel (Razorpay refund)', () => {
    it('calls Razorpay payments.refund and records razorpayRefundId on cancellation', async () => {
      const orderId = 'order_refund_1';
      const paymentId = 'pay_refund_1';
      const signature = crypto
        .createHmac('sha256', env.razorpayKeySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      const bookRes = await request(app)
        .post('/api/payments/verify-and-book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventId: upcomingEvent.id,
          tickets: 2,
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: signature,
        });

      mockPaymentsRefund.mockResolvedValue({
        id: 'rfnd_test_001',
        status: 'processed',
      });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(200);
      expect(mockPaymentsRefund).toHaveBeenCalledWith(
        paymentId,
        expect.objectContaining({
          amount: 89820,
        })
      );
      expect(cancelRes.body.booking).toMatchObject({
        status: 'CANCELLED',
        refundStatus: 'REFUNDED',
        refundAmount: 898.2,
        razorpayRefundId: 'rfnd_test_001',
      });

      const restoredEvent = await prisma.event.findUnique({ where: { id: upcomingEvent.id } });
      expect(restoredEvent.seatsAvailable).toBe(10);
    });

    it('keeps booking CONFIRMED and seats unchanged if Razorpay refund API fails', async () => {
      const orderId = 'order_refund_fail';
      const paymentId = 'pay_refund_fail';
      const signature = crypto
        .createHmac('sha256', env.razorpayKeySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      const bookRes = await request(app)
        .post('/api/payments/verify-and-book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventId: upcomingEvent.id,
          tickets: 2,
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: signature,
        });

      mockPaymentsRefund.mockRejectedValue(new Error('Razorpay gateway timeout'));

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(502);

      const booking = await prisma.booking.findUnique({ where: { id: bookRes.body.booking.id } });
      expect(booking.status).toBe('CONFIRMED');

      const ev = await prisma.event.findUnique({ where: { id: upcomingEvent.id } });
      expect(ev.seatsAvailable).toBe(8);
    });

    it('issues 0% refund and skips Razorpay refund when cancelled within 2 hours of event', async () => {
      const soonEvent = await prisma.event.create({
        data: {
          eventCode: 'RZP-SOON',
          name: 'Starting Soon Show',
          venue: 'Hyderabad',
          category: 'concert',
          dateTime: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
          ticketPrice: 500,
          seatsAvailable: 10,
        },
      });

      const orderId = 'order_soon_1';
      const paymentId = 'pay_soon_1';
      const signature = crypto
        .createHmac('sha256', env.razorpayKeySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      const bookRes = await request(app)
        .post('/api/payments/verify-and-book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventId: soonEvent.id,
          tickets: 2,
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: signature,
        });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(200);
      expect(mockPaymentsRefund).not.toHaveBeenCalled();
      expect(cancelRes.body.booking).toMatchObject({
        status: 'CANCELLED',
        refundStatus: 'NONE',
        refundAmount: 0,
      });
    });
  });
});
