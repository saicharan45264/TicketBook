const express = require('express');
const eventController = require('../controllers/eventController');
const bookingController = require('../controllers/bookingController');
const { authenticate, requireAdmin } = require('../middleware/authMiddleware');
const { uploadEventImage } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', eventController.listUpcomingEvents);
router.get('/search', eventController.searchEvents);
router.get('/:id/seats', eventController.getEventSeats);
router.get('/:id', eventController.getEventById);
router.post('/upload-image', requireAdmin, uploadEventImage.single('image'), eventController.uploadImage);
router.post('/', requireAdmin, eventController.createEvent);
router.put('/:id', requireAdmin, eventController.updateEvent);
router.delete('/:id', requireAdmin, eventController.deleteEvent);
router.post('/:id/add-seats', requireAdmin, eventController.addSeats);
router.post('/:id/book', bookingController.bookTickets);

module.exports = router;
