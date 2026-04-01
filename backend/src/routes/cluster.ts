import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ClusterRegistry } from '../services/k8s/registry.js';
import { KubeConfigManager } from '../services/k8s/kubeconfig.js';
import { ApiResponse, Cluster } from '@kubeui/shared';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { authorize } from '../middleware/security.middleware.js';
import { AuditService } from '../services/k8s/audit.js';

const importSchema = z.object({
  name: z.string().min(1),
  kubeconfig: z.string().min(1),
  context: z.string().min(1),
  prometheusUrl: z.string().url().optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  prometheusUrl: z.string().url().optional(),
});

const clusterRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  const registry = await ClusterRegistry.getInstance();

  // List clusters
  fastify.get('/api/clusters', { preHandler: [authorize('read', 'cluster')] }, async (request): Promise<ApiResponse<Cluster[]>> => {
    const user = (request as any).user;
    const clusters = await registry.list(user.workspaceId);
    return {
      success: true,
      data: clusters,
      metadata: { timestamp: new Date().toISOString() },
    };
  });

  // Import cluster
  fastify.post('/api/clusters/import', { preHandler: [authorize('admin', 'cluster')] }, async (request, reply): Promise<ApiResponse<Cluster>> => {
    const user = (request as any).user;
    const { name, kubeconfig, context, prometheusUrl } = importSchema.parse(request.body);

    const clusterId = uuidv4();
    
    try {
      // Validate kubeconfig before saving
      KubeConfigManager.validateKubeConfig(kubeconfig, context);

      // Save encrypted kubeconfig
      await KubeConfigManager.saveKubeConfig(clusterId, kubeconfig);

      // Save metadata to registry
      const cluster: Cluster = {
        id: clusterId,
        workspaceId: user.workspaceId, // CRITICAL: Tag with workspace
        name,
        context,
        health: 'unknown',
        status: 'unknown',
        version: 'unknown',
        nodeCount: 0,
        namespaceCount: 0,
        lastChecked: new Date().toISOString(),
        prometheusUrl,
      };

      await registry.add(cluster, user.workspaceId);

      await AuditService.log({
        workspaceId: user.workspaceId,
        userId: user.id,
        username: user.username,
        action: 'import_cluster',
        resourceType: 'cluster',
        resourceName: name,
        clusterId,
        status: 'success'
      });

      return {
        success: true,
        data: cluster,
        metadata: { timestamp: new Date().toISOString() },
      };
    } catch (error: any) {
      await AuditService.log({
        workspaceId: user.workspaceId || 'system',
        userId: user.id,
        username: user.username,
        action: 'import_cluster',
        resourceType: 'cluster',
        resourceName: name,
        status: 'failure',
        details: error.message
      });

      // Cleanup on failure
      await KubeConfigManager.deleteKubeConfig(clusterId);
      return {
        success: false,
        error: { message: error.message },
        metadata: { timestamp: new Date().toISOString() },
      };
    }
  });

  // Update cluster
  fastify.patch('/api/clusters/:id', { preHandler: [authorize('admin', 'cluster')] }, async (request, reply): Promise<ApiResponse<Cluster>> => {
    const user = (request as any).user;
    const { id } = request.params as { id: string };
    const updates = updateSchema.parse(request.body);

    try {
      const cluster = await registry.get(id);
      if (!cluster || cluster.workspaceId !== user.workspaceId) {
        return reply.status(403).send({ success: false, error: { message: 'Cluster not found or access denied' } });
      }

      const updatedCluster = { ...cluster, ...updates };
      await registry.add(updatedCluster, user.workspaceId);

      await AuditService.log({
        workspaceId: user.workspaceId,
        userId: user.id,
        username: user.username,
        action: 'update_cluster',
        resourceType: 'cluster',
        resourceName: updatedCluster.name,
        clusterId: id,
        status: 'success'
      });

      return {
        success: true,
        data: updatedCluster,
        metadata: { timestamp: new Date().toISOString() },
      };
    } catch (error: any) {
      return {
        success: false,
        error: { message: error.message },
        metadata: { timestamp: new Date().toISOString() },
      };
    }
  });

  // Delete cluster
  fastify.delete('/api/clusters/:id', { preHandler: [authorize('admin', 'cluster')] }, async (request, reply): Promise<ApiResponse> => {
    const user = (request as any).user;
    const { id } = request.params as { id: string };
    
    try {
      const cluster = await registry.get(id);
      if (!cluster || cluster.workspaceId !== user.workspaceId) {
        return reply.status(403).send({ success: false, error: { message: 'Cluster access denied' } });
      }

      await registry.remove(id, user.workspaceId);
      await KubeConfigManager.deleteKubeConfig(id);

      await AuditService.log({
        workspaceId: user.workspaceId,
        userId: user.id,
        username: user.username,
        action: 'delete_cluster',
        resourceType: 'cluster',
        resourceName: cluster.name,
        clusterId: id,
        status: 'success'
      });

      return {
        success: true,
        metadata: { timestamp: new Date().toISOString() },
      };
    } catch (error: any) {
      return {
        success: false,
        error: { message: error.message }
      };
    }
  });
};

export default clusterRoutes;
