import { query } from 'express-validator';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const analyticsQueryValidator = [
  query('startDate')
    .optional()
    .trim()
    .matches(ISO_DATE_REGEX)
    .withMessage('startDate must follow YYYY-MM-DD format.'),

  query('endDate')
    .optional()
    .trim()
    .matches(ISO_DATE_REGEX)
    .withMessage('endDate must follow YYYY-MM-DD format.')
    .custom((endDate: string, { req }) => {
      const startDate = typeof req.query?.startDate === 'string' ? req.query.startDate.trim() : '';
      if (startDate && ISO_DATE_REGEX.test(startDate) && startDate > endDate) {
        throw new Error('endDate must be on or after startDate.');
      }
      return true;
    }),

  query('allTime')
    .optional()
    .isIn(['true', 'false', '1', '0'])
    .withMessage('allTime must be a boolean value (true or false).'),
];
