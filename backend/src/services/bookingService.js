const prisma = require('../db/prisma');
const AppError = require('../utils/AppError');
const { refundPayment } = require('../utils/razorpayClient');

function ensureEventHasNotStarted(event, message) {
  if (new Date(event.dateTime) <= new Date()) {
    throw new AppError(message, 400);
  }
}

/**
 * Atomically books tickets for an upcoming event inside a database transaction.
 */
async function bookTickets(userId, eventId, tickets, paymentMeta = {}) {
  return prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw new AppError('Event not found.', 404);
    }

    ensureEventHasNotStarted(event, 'Cannot book tickets for a past or already started event.');

    const updated = await tx.event.updateMany({
      where: {
        id: eventId,
        seatsAvailable: { gte: tickets },
      },
      data: {
        seatsAvailable: { decrement: tickets },
      },
    });

    if (updated.count === 0) {
      throw new AppError('Not enough seats available for this booking.', 400);
    }

    const totalPrice = Number((event.ticketPrice * tickets).toFixed(2));

    return tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        totalPrice,
        status: 'CONFIRMED',
        razorpayOrderId: paymentMeta.razorpayOrderId || null,
        razorpayPaymentId: paymentMeta.razorpayPaymentId || null,
      },
      include: {
        event: true,
      },
    });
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

/**
 * Cancels a booking owned by the user before the event starts, issues a refund, and restores seats.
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

  let razorpayRefundId = null;
  let refundStatus = 'REFUNDED';

  if (existing.razorpayPaymentId) {
    const refund = await refundPayment(existing.razorpayPaymentId, existing.totalPrice, {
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
        refundAmount: existing.totalPrice,
        razorpayRefundId,
        refundedAt: new Date(),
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
