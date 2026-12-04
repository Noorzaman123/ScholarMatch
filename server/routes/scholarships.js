import { Router } from 'express';
import {
  createScholarship,
  deleteScholarship,
  getScholarshipById,
  listScholarships,
  updateScholarship,
} from '../controllers/scholarshipController.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/', asyncHandler(listScholarships));
router.get('/:id', asyncHandler(getScholarshipById));
router.post('/', requireAuth, requireAdmin, asyncHandler(createScholarship));
router.put('/:id', requireAuth, requireAdmin, asyncHandler(updateScholarship));
router.delete('/:id', requireAuth, requireAdmin, asyncHandler(deleteScholarship));

export default router;
