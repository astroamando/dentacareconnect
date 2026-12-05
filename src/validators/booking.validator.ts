import { body, param } from 'express-validator';

export const bookingTokenParamValidator = [
  param('bookingToken')
    .trim()
    .isUUID()
    .withMessage('bookingToken URL parameter must be a valid UUID.'),
];

export const confirmBookingValidator = [
  param('bookingToken')
    .trim()
    .isUUID()
    .withMessage('bookingToken URL parameter must be a valid UUID.'),

  body('scheduledAt')
    .trim()
    .notEmpty()
    .withMessage('scheduledAt is required.')
    .bail()
    .isISO8601()
    .withMessage('scheduledAt must be a valid ISO-8601 datetime string (e.g., 2026-12-10T14:00:00.000Z).'),

  body('notes')
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .isLength({ max: 300 })
    .withMessage('notes cannot exceed 300 characters.'),
];
