import { Router } from 'express';
import { requireAuth } from '../middlewares/authMiddleware.js';
import {
  getWorkspaceBootstrap,
  updateWorkspaceSettings,
  createAiModel,
  toggleAiModel,
  createApiKey,
  revokeApiKey,
  toggleIntegration,
  markNotificationsRead,
  createEvent,
} from '../controllers/workspaceController.js';

const router = Router();

router.use(requireAuth);

router.get('/bootstrap', getWorkspaceBootstrap);
router.patch('/settings', updateWorkspaceSettings);
router.post('/ai-models', createAiModel);
router.patch('/ai-models/:id/toggle', toggleAiModel);
router.post('/api-keys', createApiKey);
router.delete('/api-keys/:id', revokeApiKey);
router.patch('/integrations/:id/toggle', toggleIntegration);
router.patch('/notifications/:id/read', markNotificationsRead);
router.post('/events', createEvent);

export default router;
