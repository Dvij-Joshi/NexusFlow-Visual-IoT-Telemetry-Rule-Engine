/**
 * Centralized Express error handling middleware.
 * Normalizes Mongoose validation, duplicate key, and cast errors into
 * consistent JSON responses with appropriate HTTP status codes.
 *
 * @param {Error} err - Thrown or forwarded error instance
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 * @param {import('express').NextFunction} _next - Express next callback
 */
const errorHandler = (err, req, res, _next) => {
  const routeContext = req ? `${req.method} ${req.originalUrl}` : 'unknown';
  console.error(`[ErrorHandler] (${routeContext}) ${err.message}`);

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      error: 'Validation Error',
      details: messages,
    });
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue).join(', ');
    return res.status(409).json({
      success: false,
      error: `Duplicate value for: ${field}`,
    });
  }

  // Mongoose bad ObjectId
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      error: `Invalid value for ${err.path}: ${err.value}`,
    });
  }

  return res.status(err.statusCode || 500).json({
    success: false,
    error: 'Request could not be completed.',
  });
};

module.exports = errorHandler;
