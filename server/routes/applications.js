import { Router } from 'express';
import {
  createApplication,
  deleteApplication,
  listApplications,
  updateApplication,
} from '../controllers/applicationController.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.use(requireAuth);
router.get('/', asyncHandler(listApplications));
router.post('/', asyncHandler(createApplication));
router.patch('/:id', asyncHandler(updateApplication));
router.delete('/:id', asyncHandler(deleteApplication));

export default router;
