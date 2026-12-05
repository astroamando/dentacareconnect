import { body, param, query } from 'express-validator';

const ALLOWED_ACTIONS = [
  'CALLED_PATIENT',
  'RESCHEDULED_BY_PHONE',
  'LEFT_VOICEMAIL',
  'SENT_MANUAL_WHATSAPP',
  'DISMISSED_NO_LONGER_REQUIRED',
];

export const dashboardAlertsQueryValidator = [
  query('thresholdDays')
    .optional()
    .isInt({ min: 0, max: 365 })
    .withMessage('thresholdDays must be an integer between 0 and 365.'),
];

export const logFollowUpValidator = [
  param('procedureId')
    .trim()
    .isUUID()
    .withMessage('procedureId URL parameter must be a valid UUID.'),

  body('actionType')
    .trim()
    .notEmpty()
    .withMessage('actionType is required.')
    .bail()
    .isIn(ALLOWED_ACTIONS)
    .withMessage(`actionType must be one of: ${ALLOWED_ACTIONS.join(', ')}`),

  body('staffName')
    .trim()
    .notEmpty()
    .withMessage('staffName is required.')
    .bail()
    .isLength({ min: 2, max: 100 })
    .withMessage('staffName must be between 2 and 100 characters.'),

  body('notes')
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .isLength({ max: 500 })
    .withMessage('notes cannot exceed 500 characters.'),
];
