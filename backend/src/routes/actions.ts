import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse } from '@kubeui/shared';
import { z } from 'zod';
import { authorize } from '../middleware/security.middleware.js';
import { AuditService } from '../services/k8s/audit.js';

const scaleSchema = z.object({
  name: z.string(),
  namespace: z.string(),
  replicas: z.number(),
});

const restartSchema = z.object({
  name: z.string(),
  namespace: z.string(),
});

const actionRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  // Scale Deployment
  fastify.patch('/api/clusters/:id/actions/scale', { preHandler: [authorize('write', 'deployment')] }, async (request, reply): Promise<ApiResponse> => {
    const user = (request as any).user;
    const { id } = request.params as { id: string };
    const { name, namespace, replicas } = scaleSchema.parse(request.body);
    const { apps } = request.k8s;

    try {
      const patch = [{ op: 'replace', path: '/spec/replicas', value: replicas }];
      
      await (apps as any).patchNamespacedDeployment(
        name, namespace, patch, undefined, undefined, undefined, undefined, 
        { headers: { 'Content-type': 'application/json-patch+json' } }
      );

      await AuditService.log({
        workspaceId: user.workspaceId,
        userId: user.id, username: user.username, action: 'scale_deployment',
        resourceType: 'deployment', resourceName: name, namespace, clusterId: id,
        status: 'success', details: `Replicas: ${replicas}`
      });

      return { success: true, metadata: { timestamp: new Date().toISOString() } };
    } catch (error: any) {
      return { success: false, error: { message: error.message } };
    }
  });

  // Restart Deployment
  fastify.patch('/api/clusters/:id/actions/restart', { preHandler: [authorize('write', 'deployment')] }, async (request, reply): Promise<ApiResponse> => {
    const user = (request as any).user;
    const { id } = request.params as { id: string };
    const { name, namespace } = restartSchema.parse(request.body);
    const { apps } = request.k8s;

    try {
      const now = new Date().toISOString();
      const patch = [{
        op: 'replace', path: '/spec/template/metadata/annotations',
        value: { 'kubectl.kubernetes.io/restartedAt': now }
      }];
      
      await (apps as any).patchNamespacedDeployment(
        name, namespace, patch, undefined, undefined, undefined, undefined, 
        { headers: { 'Content-type': 'application/json-patch+json' } }
      );

      await AuditService.log({
        workspaceId: user.workspaceId,
        userId: user.id, username: user.username, action: 'restart_deployment',
        resourceType: 'deployment', resourceName: name, namespace, clusterId: id,
        status: 'success'
      });

      return { success: true, metadata: { timestamp: new Date().toISOString() } };
    } catch (error: any) {
      return { success: false, error: { message: error.message } };
    }
  });

  // Delete Resource
  fastify.delete('/api/clusters/:id/resources/:kind/:namespace/:name', async (request, reply): Promise<ApiResponse> => {
    const user = (request as any).user;
    const { id, kind, namespace, name } = request.params as any;
    const { core, apps } = request.k8s;

    // Dynamic Authorization Check
    const resourceMap: any = { pods: 'pod', deployments: 'deployment', services: 'service' };
    const resourceType = resourceMap[kind.toLowerCase()];
    
    if (!resourceType) return { success: false, error: { message: 'Unsupported resource' } };

    // Standard preHandler logic but manually for dynamic kind
    await authorize('write', resourceType)(request, reply);
    if (reply.sent) return;

    try {
      switch (kind.toLowerCase()) {
        case 'pods': await core.deleteNamespacedPod({ name, namespace }); break;
        case 'deployments': await apps.deleteNamespacedDeployment({ name, namespace }); break;
        case 'services': await core.deleteNamespacedService({ name, namespace }); break;
      }

      await AuditService.log({
        workspaceId: user.workspaceId,
        userId: user.id, username: user.username, action: 'delete_resource',
        resourceType: resourceType, resourceName: name, namespace, clusterId: id,
        status: 'success'
      });

      return { success: true };
    } catch (error: any) {
      return { success: false, error: { message: error.message } };
    }
  });
};

export default actionRoutes;
