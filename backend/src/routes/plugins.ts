import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { authorize } from '../middleware/security.middleware.js';
import { PluginService } from '../services/plugin.service.js';

const pluginRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  
  // List all plugins
  fastify.get('/api/plugins', { preHandler: [authorize('read', 'cluster')] }, async (request, reply) => {
    const list = await PluginService.list();
    return { success: true, data: list };
  });

  // Fetch plugin file
  fastify.get('/api/plugins/:id/files/*', { preHandler: [authorize('read', 'cluster')] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const filename = (request.params as any)['*'];
    
    try {
        const content = await PluginService.getPluginContent(id, filename);
        // Determine content type
        if (filename.endsWith('.json')) reply.type('application/json');
        if (filename.endsWith('.js')) reply.type('application/javascript');
        if (filename.endsWith('.css')) reply.type('text/css');
        
        return content;
    } catch (err: any) {
        return reply.status(404).send({ success: false, error: { message: err.message } });
    }
  });
};

export default pluginRoutes;
