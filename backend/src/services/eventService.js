const prisma = require('../db/prisma');
const AppError = require('../utils/AppError');
const { generateSeatLayout, getPreOccupiedSeats } = require('../utils/seatLayout');

async function findEventOrFail(id) {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Event not found.', 404);
  }
  return existing;
}

/**
 * Ensures an eventCode is unique (optionally excluding an event ID on update).
 */
async function ensureUniqueEventCode(eventCode, excludeId = null) {
  const existing = await prisma.event.findUnique({ where: { eventCode } });
  if (existing && existing.id !== excludeId) {
    throw new AppError(`Event code "${eventCode}" already exists.`, 409);
  }
}

async function createEvent(data) {
  await ensureUniqueEventCode(data.eventCode);
  return prisma.event.create({
    data: {
      eventCode: data.eventCode.trim(),
      name: data.name.trim(),
      venue: data.venue.trim(),
      category: data.category.trim().toLowerCase(),
      dateTime: new Date(data.dateTime),
      ticketPrice: data.ticketPrice,
      seatsAvailable: data.seatsAvailable,
      imageUrl: data.imageUrl ? data.imageUrl.trim() : null,
    },
  });
}

async function listUpcomingEvents() {
  return prisma.event.findMany({
    where: {
      dateTime: { gt: new Date() },
    },
    orderBy: { dateTime: 'asc' },
  });
}

async function getEventById(id) {
  return findEventOrFail(id);
}

async function getEventSeats(id) {
  const event = await findEventOrFail(id);
  const layout = generateSeatLayout(event);

  const confirmedBookings = await prisma.booking.findMany({
    where: { eventId: id, status: 'CONFIRMED' },
    select: { selectedSeats: true },
  });

  const bookedSeats = confirmedBookings.flatMap((b) => b.selectedSeats || []);
  const preOccupied = getPreOccupiedSeats(event, layout);
  const occupiedSeats = Array.from(new Set([...preOccupied, ...bookedSeats]));

  return { layout, occupiedSeats };
}

async function searchEvents({ name, venue, category, startDate, endDate, minPrice, maxPrice }) {
  const where = {};

  if (name) {
    where.name = { contains: name.trim(), mode: 'insensitive' };
  }
  if (venue) {
    where.venue = { contains: venue.trim(), mode: 'insensitive' };
  }
  if (category) {
    where.category = { equals: category.trim(), mode: 'insensitive' };
  }
  if (startDate || endDate) {
    where.dateTime = {};
    if (startDate) where.dateTime.gte = new Date(startDate);
    if (endDate) where.dateTime.lte = new Date(endDate);
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    where.ticketPrice = {};
    if (minPrice !== undefined) where.ticketPrice.gte = Number(minPrice);
    if (maxPrice !== undefined) where.ticketPrice.lte = Number(maxPrice);
  }

  return prisma.event.findMany({
    where,
    orderBy: { dateTime: 'asc' },
  });
}

async function updateEvent(id, data) {
  await findEventOrFail(id);

  if (data.eventCode) {
    await ensureUniqueEventCode(data.eventCode.trim(), id);
  }

  const updatePayload = {};
  if (data.eventCode !== undefined) updatePayload.eventCode = data.eventCode.trim();
  if (data.name !== undefined) updatePayload.name = data.name.trim();
  if (data.venue !== undefined) updatePayload.venue = data.venue.trim();
  if (data.category !== undefined) updatePayload.category = data.category.trim().toLowerCase();
  if (data.dateTime !== undefined) updatePayload.dateTime = new Date(data.dateTime);
  if (data.ticketPrice !== undefined) updatePayload.ticketPrice = data.ticketPrice;
  if (data.seatsAvailable !== undefined) updatePayload.seatsAvailable = data.seatsAvailable;
  if (data.imageUrl !== undefined) {
    updatePayload.imageUrl = data.imageUrl ? data.imageUrl.trim() : null;
  }

  return prisma.event.update({
    where: { id },
    data: updatePayload,
  });
}

async function deleteEvent(id) {
  await findEventOrFail(id);
  await prisma.event.delete({ where: { id } });
}

async function addSeats(id, seats) {
  await findEventOrFail(id);

  return prisma.event.update({
    where: { id },
    data: {
      seatsAvailable: { increment: seats },
    },
  });
}

module.exports = {
  createEvent,
  listUpcomingEvents,
  getEventById,
  getEventSeats,
  searchEvents,
  updateEvent,
  deleteEvent,
  addSeats,
};
