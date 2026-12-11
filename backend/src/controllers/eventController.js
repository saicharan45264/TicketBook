const { z } = require('zod');
const eventService = require('../services/eventService');
const AppError = require('../utils/AppError');

const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required'),
  name: z.string().trim().min(1, 'Event name is required'),
  venue: z.string().trim().min(1, 'Venue is required'),
  category: z.string().trim().min(1, 'Category is required'),
  dateTime: z.string().datetime({ offset: true }).or(z.string().min(1)),
  ticketPrice: z.number().nonnegative('Ticket price must be non-negative'),
  seatsAvailable: z.number().int().nonnegative('Seats available must be a non-negative integer'),
  imageUrl: z.string().trim().optional().nullable(),
});

const updateEventSchema = createEventSchema.partial();

const addSeatsSchema = z.object({
  seats: z.number().int('Seats must be a whole number').min(1, 'Must add at least 1 seat'),
});

async function createEvent(req, res, next) {
  try {
    const data = createEventSchema.parse(req.body);
    const event = await eventService.createEvent(data);
    return res.status(201).json({ event });
  } catch (err) {
    return next(err);
  }
}

async function listUpcomingEvents(req, res, next) {
  try {
    const events = await eventService.listUpcomingEvents();
    return res.status(200).json({ events });
  } catch (err) {
    return next(err);
  }
}

async function getEventById(req, res, next) {
  try {
    const event = await eventService.getEventById(req.params.id);
    return res.status(200).json({ event });
  } catch (err) {
    return next(err);
  }
}

async function getEventSeats(req, res, next) {
  try {
    const data = await eventService.getEventSeats(req.params.id);
    return res.status(200).json(data);
  } catch (err) {
    return next(err);
  }
}

async function searchEvents(req, res, next) {
  try {
    const events = await eventService.searchEvents(req.query);
    return res.status(200).json({ events });
  } catch (err) {
    return next(err);
  }
}

async function updateEvent(req, res, next) {
  try {
    const data = updateEventSchema.parse(req.body);
    const event = await eventService.updateEvent(req.params.id, data);
    return res.status(200).json({ event });
  } catch (err) {
    return next(err);
  }
}

async function deleteEvent(req, res, next) {
  try {
    await eventService.deleteEvent(req.params.id);
    return res.status(200).json({ message: 'Event deleted successfully' });
  } catch (err) {
    return next(err);
  }
}

async function addSeats(req, res, next) {
  try {
    const { seats } = addSeatsSchema.parse(req.body);
    const event = await eventService.addSeats(req.params.id, seats);
    return res.status(200).json({ event });
  } catch (err) {
    return next(err);
  }
}

async function uploadImage(req, res, next) {
  if (!req.file) {
    return next(new AppError('Image file is required.', 400));
  }
  return res.status(200).json({
    imageUrl: `/uploads/${req.file.filename}`,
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
  uploadImage,
};
