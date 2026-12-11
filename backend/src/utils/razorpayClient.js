const Razorpay = require('razorpay');
const env = require('../config/env');
const AppError = require('./AppError');

/**
 * Returns an initialized Razorpay SDK client or throws 503 if keys are missing.
 */
function getRazorpayClient() {
  if (!env.razorpayKeyId || !env.razorpayKeySecret) {
    throw new AppError(
      'Razorpay test keys are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.',
      503
    );
  }
  return new Razorpay({
    key_id: env.razorpayKeyId,
    key_secret: env.razorpayKeySecret,
  });
}

/**
 * Issues a Razorpay refund in paise for a captured payment.
 */
async function refundPayment(paymentId, amountInInr, notes = {}) {
  const client = getRazorpayClient();
  try {
    return await client.payments.refund(paymentId, {
      amount: Math.round(amountInInr * 100),
      notes,
    });
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(`Failed to process Razorpay refund: ${err.message}`, 502);
  }
}

module.exports = { getRazorpayClient, refundPayment };
