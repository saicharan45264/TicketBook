const { ZodError } = require('zod');
const AppError = require('../utils/AppError');

/**
 * Centralized Express error-handling middleware.
 */
function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  if (err instanceof ZodError) {
    const message = err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ');
    return res.status(400).json({ error: message });
  }

  if (err && err.code === 'P2002') {
    return res.status(409).json({ error: 'A record with that unique value already exists.' });
  }

  if (err && err.code === 'P2025') {
    return res.status(404).json({ error: 'Requested record was not found.' });
  }

  console.error(err);
  return res.status(500).json({ error: 'Internal server error' });
}

module.exports = errorHandler;
