const crypto = require('crypto');
const Razorpay = require('razorpay');
const prisma = require('../db/prisma');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const bookingService = require('./bookingService');

function getRazorpayClient() {
  if (!env.razorpayKeyId || !env.razorpayKeySecret) {
    throw new AppError(
      'Razorpay test keys are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.',
      503
    );
  }
  return new Razorpay({
    key_id: env.razorpayKeyId,
    key_secret: env.razorpayKeySecret,
  });
}

/**
 * Validates event & seat availability and creates a Razorpay order in INR (paise).
 */
async function createOrder(eventId, tickets) {
  const client = getRazorpayClient();

  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) {
    throw new AppError('Event not found.', 404);
  }
  if (new Date(event.dateTime) <= new Date()) {
    throw new AppError('Cannot book tickets for a past or already started event.', 400);
  }
  if (tickets > event.seatsAvailable) {
    throw new AppError('Not enough seats available for this booking.', 400);
  }

  const amountInPaise = Math.round(event.ticketPrice * tickets * 100);
  const order = await client.orders.create({
    amount: amountInPaise,
    currency: 'INR',
    receipt: `rcpt_${event.eventCode}_${Date.now()}`.slice(0, 40),
  });

  return {
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: env.razorpayKeyId,
    eventName: event.name,
  };
}

/**
 * Verifies Razorpay HMAC-SHA256 payment signature and atomically books the tickets.
 */
async function verifyAndBook(
  userId,
  { eventId, tickets, razorpay_order_id, razorpay_payment_id, razorpay_signature }
) {
  if (!env.razorpayKeySecret) {
    throw new AppError('Razorpay secret key is not configured.', 503);
  }

  const expectedSignature = crypto
    .createHmac('sha256', env.razorpayKeySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const actualBuf = Buffer.from(razorpay_signature, 'utf8');

  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    throw new AppError('Invalid Razorpay payment signature.', 400);
  }

  return bookingService.bookTickets(userId, eventId, tickets, {
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
  });
}

module.exports = {
  createOrder,
  verifyAndBook,
};
