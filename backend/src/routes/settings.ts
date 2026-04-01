import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { SettingsService } from '../services/settings.service.js';
import { AuditService } from '../services/k8s/audit.js';

/**
 * Production-ready Settings API for Phase 8 (Fastify Plugin).
 */
const settingsRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  /**
   * GET /api/settings
   * Retrieves all settings for the current workspace.
   */
  fastify.get('/api/settings', async (request: any, reply) => {
    try {
      const settings = await SettingsService.getAll(request.user.workspaceId);
      return settings;
    } catch (err: any) {
      reply.status(500).send({ error: err.message });
    }
  });

  /**
   * PATCH /api/settings
   * Updates one or more settings.
   */
  fastify.patch('/api/settings', async (request: any, reply) => {
    try {
      const { settings } = request.body as any;
      
      for (const s of settings) {
        await SettingsService.update(s.key, s.value, s.isEncrypted, request.user.workspaceId);
      }

      await AuditService.log({
        workspaceId: request.user.workspaceId,
        userId: request.user.id,
        username: request.user.username,
        action: 'UPDATE_SETTINGS',
        resourceType: 'system',
        status: 'success',
        details: `Updated ${settings.length} settings`
      });

      return { message: 'Settings updated successfully' };
    } catch (err: any) {
      reply.status(500).send({ error: err.message });
    }
  });

  /**
   * POST /api/settings/test
   * Tests a configuration (e.g. SMTP) without saving.
   */
  fastify.post('/api/settings/test', async (request: any, reply) => {
    try {
      const { key, value } = request.body as any;
      const result = await SettingsService.testConfig(key, value);
      return result;
    } catch (err: any) {
      reply.status(500).send({ error: err.message });
    }
  });
};

export default settingsRoutes;
