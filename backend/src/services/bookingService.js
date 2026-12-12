const prisma = require('../db/prisma');
const AppError = require('../utils/AppError');
const { refundPayment } = require('../utils/razorpayClient');
const { calculateSeatsPrice, generateSeatLayout, getPreOccupiedSeats } = require('../utils/seatLayout');
const { sendBookingConfirmationEmail } = require('./emailService');

function ensureEventHasNotStarted(event, message) {
  if (new Date(event.dateTime) <= new Date()) {
    throw new AppError(message, 400);
  }
}

const MAX_TICKETS_PER_ACCOUNT = 6;

async function ensureWithinAccountLimit(tx, userId, eventId, requestedTickets) {
  if (requestedTickets > MAX_TICKETS_PER_ACCOUNT) {
    throw new AppError(
      `Maximum ${MAX_TICKETS_PER_ACCOUNT} tickets can be purchased per account for an event.`,
      400
    );
  }

  const agg = await tx.booking.aggregate({
    where: {
      userId,
      eventId,
      status: 'CONFIRMED',
    },
    _sum: { tickets: true },
  });

  const existingTickets = agg._sum.tickets || 0;
  if (existingTickets + requestedTickets > MAX_TICKETS_PER_ACCOUNT) {
    const remaining = Math.max(0, MAX_TICKETS_PER_ACCOUNT - existingTickets);
    throw new AppError(
      `Maximum ${MAX_TICKETS_PER_ACCOUNT} tickets allowed per account. You can book ${remaining} more ticket(s) for this event.`,
      400
    );
  }
}

/**
 * Atomically books tickets (or specific seats) for an upcoming event inside a database transaction.
 */
async function bookTickets(userId, eventId, tickets, paymentMeta = {}) {
  const seatNumbers = Array.isArray(paymentMeta.seatNumbers) ? paymentMeta.seatNumbers : [];
  const ticketCount = seatNumbers.length > 0 ? seatNumbers.length : tickets;

  return prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw new AppError('Event not found.', 404);
    }

    ensureEventHasNotStarted(event, 'Cannot book tickets for a past or already started event.');
    await ensureWithinAccountLimit(tx, userId, eventId, ticketCount);

    let totalPrice;
    if (seatNumbers.length > 0) {
      totalPrice = calculateSeatsPrice(event, seatNumbers);
      const layout = generateSeatLayout(event);
      const preOccupied = getPreOccupiedSeats(event, layout);
      const existingBookings = await tx.booking.findMany({
        where: { eventId, status: 'CONFIRMED' },
        select: { selectedSeats: true },
      });
      const occupied = new Set([
        ...preOccupied,
        ...existingBookings.flatMap((b) => b.selectedSeats || []),
      ]);
      const conflict = seatNumbers.find((s) => occupied.has(s));
      if (conflict) {
        throw new AppError(`Seat "${conflict}" is already occupied.`, 409);
      }
    } else {
      totalPrice = Number((event.ticketPrice * ticketCount).toFixed(2));
    }

    const updated = await tx.event.updateMany({
      where: {
        id: eventId,
        seatsAvailable: { gte: ticketCount },
      },
      data: {
        seatsAvailable: { decrement: ticketCount },
      },
    });

    if (updated.count === 0) {
      throw new AppError('Not enough seats available for this booking.', 400);
    }

    return tx.booking.create({
      data: {
        userId,
        eventId,
        tickets: ticketCount,
        selectedSeats: seatNumbers,
        totalPrice,
        status: 'CONFIRMED',
        razorpayOrderId: paymentMeta.razorpayOrderId || null,
        razorpayPaymentId: paymentMeta.razorpayPaymentId || null,
      },
      include: {
        event: true,
        user: { select: { id: true, name: true, email: true } },
      },
    });
  }).then((booking) => {
    sendBookingConfirmationEmail(booking).catch((err) => {
      console.error('Failed to send booking confirmation email:', err.message);
    });
    return booking;
  });
}

/**
 * Returns all bookings belonging to the authenticated user.
 */
async function getMyBookings(userId) {
  return prisma.booking.findMany({
    where: { userId },
    include: {
      event: true,
      user: { select: { id: true, name: true, email: true } },
    },
    orderBy: { bookedAt: 'desc' },
  });
}

function calculateRefundPolicy(eventDateTime, totalPrice) {
  const hoursUntilEvent = (new Date(eventDateTime).getTime() - Date.now()) / (1000 * 60 * 60);

  let percentage = 0.9;
  if (hoursUntilEvent < 2) {
    percentage = 0;
  } else if (hoursUntilEvent < 6) {
    percentage = 0.3;
  } else if (hoursUntilEvent < 12) {
    percentage = 0.6;
  } else if (hoursUntilEvent < 24) {
    percentage = 0.8;
  }

  return {
    percentage,
    refundAmount: Number((totalPrice * percentage).toFixed(2)),
  };
}

/**
 * Cancels a booking owned by the user before the event starts, issues a tiered refund, and restores seats.
 */
async function cancelBooking(userId, bookingId) {
  const existing = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { event: true },
  });

  if (!existing) {
    throw new AppError('Booking not found.', 404);
  }

  if (existing.userId !== userId) {
    throw new AppError('You are not authorized to cancel this booking.', 403);
  }

  if (existing.status === 'CANCELLED') {
    throw new AppError('Booking has already been cancelled.', 400);
  }

  ensureEventHasNotStarted(existing.event, 'Cannot cancel a booking after the event has started.');

  const { refundAmount } = calculateRefundPolicy(existing.event.dateTime, existing.totalPrice);

  let razorpayRefundId = null;
  let refundStatus = refundAmount > 0 ? 'REFUNDED' : 'NONE';

  if (existing.razorpayPaymentId && refundAmount > 0) {
    const refund = await refundPayment(existing.razorpayPaymentId, refundAmount, {
      bookingId: existing.id,
      reason: 'User cancelled booking before event start',
    });
    razorpayRefundId = refund.id || null;
    refundStatus = refund.status === 'pending' ? 'PENDING' : 'REFUNDED';
  }

  return prisma.$transaction(async (tx) => {
    const updatedBooking = await tx.booking.update({
      where: { id: bookingId },
      data: {
        status: 'CANCELLED',
        refundStatus,
        refundAmount,
        razorpayRefundId,
        refundedAt: refundAmount > 0 ? new Date() : null,
      },
      include: {
        event: true,
        user: { select: { id: true, name: true, email: true } },
      },
    });

    await tx.event.update({
      where: { id: existing.eventId },
      data: {
        seatsAvailable: { increment: existing.tickets },
      },
    });

    return updatedBooking;
  });
}

module.exports = {
  bookTickets,
  getMyBookings,
  cancelBooking,
};
