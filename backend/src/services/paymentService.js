const crypto = require('crypto');
const prisma = require('../db/prisma');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { getRazorpayClient } = require('../utils/razorpayClient');
const { calculateSeatsPrice } = require('../utils/seatLayout');
const bookingService = require('./bookingService');

/**
 * Validates event & seat availability and creates a Razorpay order in INR (paise).
 */
async function createOrder(eventId, tickets, seatNumbers = []) {
  const client = getRazorpayClient();
  const ticketCount = seatNumbers.length > 0 ? seatNumbers.length : tickets;

  if (ticketCount > 6) {
    throw new AppError('Maximum 6 tickets can be purchased per account for an event.', 400);
  }

  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) {
    throw new AppError('Event not found.', 404);
  }
  if (new Date(event.dateTime) <= new Date()) {
    throw new AppError('Cannot book tickets for a past or already started event.', 400);
  }
  if (ticketCount > event.seatsAvailable) {
    throw new AppError('Not enough seats available for this booking.', 400);
  }

  const totalInr =
    seatNumbers.length > 0
      ? calculateSeatsPrice(event, seatNumbers)
      : event.ticketPrice * ticketCount;

  const amountInPaise = Math.round(totalInr * 100);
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
  { eventId, tickets, seatNumbers = [], razorpay_order_id, razorpay_payment_id, razorpay_signature }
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
    seatNumbers,
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
  });
}

module.exports = {
  createOrder,
  verifyAndBook,
};
