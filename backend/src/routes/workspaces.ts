import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { authorize } from '../middleware/security.middleware.js';
import { WorkspaceService } from '../services/workspace.service.js';

const workspaceRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  
  // List current user's workspaces
  fastify.get('/api/workspaces', async (request, reply) => {
    const user = (request as any).user;
    if (!user) return reply.status(401).send({ success: false, error: { message: 'Unauthorized' } });

    // For now, listing all since we only have a default workspace,
    // but filtered by the user's workspace context.
    const list = await WorkspaceService.list();
    const filtered = list.filter(w => w.id === user.workspaceId || w.ownerId === 'system');
    
    return { success: true, data: filtered };
  });

  // Get current workspace details
  fastify.get('/api/workspaces/:id', async (request, reply) => {
    const user = (request as any).user;
    const { id } = request.params as { id: string };
    
    if (user.workspaceId !== id) {
        return reply.status(403).send({ success: false, error: { message: 'Access denied to this workspace' } });
    }

    const ws = await WorkspaceService.findById(id);
    return { success: true, data: ws };
  });
};

export default workspaceRoutes;
