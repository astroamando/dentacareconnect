import { Router } from 'express';
import { getUnresponsivePatients } from '../controllers/unresponsive.controller';
import { unresponsiveQueryValidator } from '../validators/unresponsive.validator';
import { validateRequest } from '../middlewares/validate.middleware';

const router = Router();

// GET /api/unresponsive - Detect patients without an appointment >= 5 days after notification
router.get('/', unresponsiveQueryValidator, validateRequest, getUnresponsivePatients);

export default router;
