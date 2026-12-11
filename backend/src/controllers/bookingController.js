const { z } = require('zod');
const bookingService = require('../services/bookingService');

const bookTicketsSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'Tickets must be a whole number' })
    .int('Tickets must be a whole number')
    .min(1, 'Must book at least 1 ticket'),
});

async function bookTickets(req, res, next) {
  try {
    const { tickets } = bookTicketsSchema.parse(req.body);
    const booking = await bookingService.bookTickets(req.user.id, req.params.id, tickets);
    return res.status(201).json({ booking });
  } catch (err) {
    return next(err);
  }
}

async function getMyBookings(req, res, next) {
  try {
    const bookings = await bookingService.getMyBookings(req.user.id);
    return res.status(200).json({ bookings });
  } catch (err) {
    return next(err);
  }
}

async function cancelBooking(req, res, next) {
  try {
    const booking = await bookingService.cancelBooking(req.user.id, req.params.id);
    return res.status(200).json({ booking });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  bookTickets,
  getMyBookings,
  cancelBooking,
};
