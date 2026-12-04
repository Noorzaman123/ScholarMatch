import { Router } from 'express';
import { explainMatch } from '../controllers/aiController.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post('/explain-match', requireAuth, asyncHandler(explainMatch));

export default router;
