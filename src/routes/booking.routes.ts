import { Router } from 'express';
import { param, body, query } from 'express-validator';
import {
  getSelfServiceBookingDetails,
  getAvailableSlotsByDate,
  submitSelfServiceBooking,
} from '../controllers/booking.controller';
import { validateRequest } from '../middlewares/validate.middleware';

const router = Router();

const tokenValidator = [
  param('bookingToken').optional().trim().isUUID().withMessage('bookingToken must be a valid UUID.'),
  param('token').optional().trim().isUUID().withMessage('token must be a valid UUID.'),
];

const slotsQueryValidator = [
  ...tokenValidator,
  query('date')
    .trim()
    .notEmpty()
    .withMessage('date query parameter is required.')
    .bail()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('date must be in YYYY-MM-DD format.'),
];

const confirmValidator = [
  ...tokenValidator,
  body('scheduledAt')
    .trim()
    .notEmpty()
    .withMessage('scheduledAt is required.')
    .bail()
    .isISO8601()
    .withMessage('scheduledAt must be a valid ISO-8601 datetime string.'),
  body('notes').optional({ nullable: true, checkFalsy: true }).trim().isLength({ max: 300 }),
];

// Frontend-compatible routes (/api/bookings/:token/...)
router.get('/:token/slots', slotsQueryValidator, validateRequest, getAvailableSlotsByDate);
router.post('/:token/confirm', confirmValidator, validateRequest, submitSelfServiceBooking);

// Shared base routes (/api/bookings/:token & /api/public/schedule/:bookingToken)
router.get('/:bookingToken', tokenValidator, validateRequest, getSelfServiceBookingDetails);
router.post('/:bookingToken', confirmValidator, validateRequest, submitSelfServiceBooking);

export default router;