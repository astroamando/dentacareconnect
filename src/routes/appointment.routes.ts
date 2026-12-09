import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { AppointmentStatus } from '@prisma/client';
import {
  getAppointments,
  createAppointment,
  updateAppointment,
} from '../controllers/appointment.controller';
import { validateRequest } from '../middlewares/validate.middleware';

const router = Router();

router.get(
  '/',
  [
    query('date').optional().matches(/^\d{4}-\d{2}-\d{2}$/),
    query('status').optional().isIn(Object.values(AppointmentStatus)),
    query('patientId').optional().isUUID(),
  ],
  validateRequest,
  getAppointments
);

router.post(
  '/',
  [
    body('patientId').isUUID().withMessage('Valid patientId is required.'),
    body('patientProcedureId').optional({ nullable: true }).isUUID(),
    body('userId').optional({ nullable: true }).isUUID(),
    body('scheduledAt').isISO8601().withMessage('scheduledAt must be ISO-8601.'),
    body('durationMinutes').optional().isInt({ min: 10, max: 180 }),
    body('notes').optional({ nullable: true }).trim().isLength({ max: 500 }),
  ],
  validateRequest,
  createAppointment
);

router.patch(
  '/:id',
  [
    param('id').isUUID().withMessage('Valid appointment ID is required.'),
    body('scheduledAt').optional().isISO8601(),
    body('status').optional().isIn(Object.values(AppointmentStatus)),
    body('durationMinutes').optional().isInt({ min: 10, max: 180 }),
    body('notes').optional({ nullable: true }).trim().isLength({ max: 500 }),
  ],
  validateRequest,
  updateAppointment
);

export default router;