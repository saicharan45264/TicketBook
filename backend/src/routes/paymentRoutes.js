const express = require('express');
const paymentController = require('../controllers/paymentController');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);

router.post('/create-order', paymentController.createOrder);
router.post('/verify-and-book', paymentController.verifyAndBook);

module.exports = router;
