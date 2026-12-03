import { query } from 'express-validator';

export const unresponsiveQueryValidator = [
  query('thresholdDays')
    .optional()
    .isInt({ min: 0, max: 365 })
    .withMessage('thresholdDays must be an integer between 0 and 365.'),

  query('dentistName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('dentistName filter must be between 2 and 100 characters.'),
];
