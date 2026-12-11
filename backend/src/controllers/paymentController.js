const { z } = require('zod');
const paymentService = require('../services/paymentService');

const createOrderSchema = z.object({
  eventId: z.string().min(1, 'Event ID is required'),
  tickets: z
    .number({ invalid_type_error: 'Tickets must be a whole number' })
    .int('Tickets must be a whole number')
    .min(1, 'Must book at least 1 ticket')
    .optional(),
  seatNumbers: z.array(z.string().min(1)).optional(),
});

const verifyAndBookSchema = z.object({
  eventId: z.string().min(1, 'Event ID is required'),
  tickets: z
    .number({ invalid_type_error: 'Tickets must be a whole number' })
    .int('Tickets must be a whole number')
    .min(1, 'Must book at least 1 ticket')
    .optional(),
  seatNumbers: z.array(z.string().min(1)).optional(),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

async function createOrder(req, res, next) {
  try {
    const { eventId, tickets, seatNumbers = [] } = createOrderSchema.parse(req.body);
    const order = await paymentService.createOrder(
      eventId,
      tickets || seatNumbers.length,
      seatNumbers
    );
    return res.status(200).json(order);
  } catch (err) {
    return next(err);
  }
}

async function verifyAndBook(req, res, next) {
  try {
    const payload = verifyAndBookSchema.parse(req.body);
    const booking = await paymentService.verifyAndBook(req.user.id, payload);
    return res.status(201).json({ booking });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createOrder,
  verifyAndBook,
};
