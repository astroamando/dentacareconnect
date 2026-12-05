import { Router } from 'express';
import {
  getSelfServiceBookingDetails,
  submitSelfServiceBooking,
} from '../controllers/booking.controller';
import {
  bookingTokenParamValidator,
  confirmBookingValidator,
} from '../validators/booking.validator';
import { validateRequest } from '../middlewares/validate.middleware';

const router = Router();

// GET /api/public/schedule/:bookingToken - Fetch treatment context & available clinic slots
router.get(
  '/:bookingToken',
  bookingTokenParamValidator,
  validateRequest,
  getSelfServiceBookingDetails
);

// POST /api/public/schedule/:bookingToken - Confirm or reschedule follow-up appointment
router.post(
  '/:bookingToken',
  confirmBookingValidator,
  validateRequest,
  submitSelfServiceBooking
);

export default router;
