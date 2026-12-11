const prisma = require('../db/prisma');
const AppError = require('../utils/AppError');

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
 * Cancels a booking owned by the user before the event starts and restores seats.
 */
async function cancelBooking(userId, bookingId) {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { event: true },
    });

    if (!booking) {
      throw new AppError('Booking not found.', 404);
    }

    if (booking.userId !== userId) {
      throw new AppError('You are not authorized to cancel this booking.', 403);
    }

    if (booking.status === 'CANCELLED') {
      throw new AppError('Booking has already been cancelled.', 400);
    }

    ensureEventHasNotStarted(booking.event, 'Cannot cancel a booking after the event has started.');

    const updatedBooking = await tx.booking.update({
      where: { id: bookingId },
      data: { status: 'CANCELLED' },
      include: { event: true },
    });

    await tx.event.update({
      where: { id: booking.eventId },
      data: {
        seatsAvailable: { increment: booking.tickets },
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
