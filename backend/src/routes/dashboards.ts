import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse, Dashboard } from '@kubeui/shared';
import { DashboardRegistry } from '../services/k8s/dashboards.js';
import { v4 as uuidv4 } from 'uuid';
import { authorize } from '../middleware/security.middleware.js';

const dashboardRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  const registry = await DashboardRegistry.getInstance();

  // List dashboards for a cluster
  fastify.get('/api/clusters/:id/dashboards', { preHandler: [authorize('read', 'cluster')] }, async (request, reply): Promise<ApiResponse<Dashboard[]>> => {
    const user = (request as any).user;
    const { id } = request.params as { id: string };
    const list = await registry.list(id, user.workspaceId);
    return { success: true, data: list, metadata: { timestamp: new Date().toISOString() } };
  });

  // Get single dashboard
  fastify.get('/api/clusters/:id/dashboards/:dashboardId', { preHandler: [authorize('read', 'cluster')] }, async (request, reply): Promise<ApiResponse<Dashboard>> => {
    const user = (request as any).user;
    const { dashboardId } = request.params as { dashboardId: string };
    const dashboard = await registry.get(dashboardId, user.workspaceId);
    if (!dashboard) {
      return { success: false, error: { message: 'Dashboard not found or access denied' } };
    }
    return { success: true, data: dashboard };
  });

  // Create or Update dashboard
  fastify.post('/api/clusters/:id/dashboards', { preHandler: [authorize('write', 'cluster')] }, async (request, reply): Promise<ApiResponse<Dashboard>> => {
    const user = (request as any).user;
    const { id } = request.params as { id: string };
    const dashboard = request.body as Dashboard;
    
    dashboard.clusterId = id;
    dashboard.workspaceId = user.workspaceId; // CRITICAL: Tag with workspace
    if (!dashboard.id) dashboard.id = uuidv4();
    dashboard.updatedAt = new Date().toISOString();
    
    await registry.saveDashboard(dashboard, user.workspaceId);
    return { success: true, data: dashboard };
  });

  // Delete dashboard
  fastify.delete('/api/clusters/:id/dashboards/:dashboardId', { preHandler: [authorize('write', 'cluster')] }, async (request, reply): Promise<ApiResponse> => {
    const user = (request as any).user;
    const { dashboardId } = request.params as { dashboardId: string };
    await registry.remove(dashboardId, user.workspaceId);
    return { success: true };
  });
};

export default dashboardRoutes;

export default dashboardRoutes;
