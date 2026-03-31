import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse } from '@kubeui/shared';
import { z } from 'zod';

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
  fastify.patch('/api/clusters/:id/actions/scale', async (request, reply): Promise<ApiResponse> => {
    const { name, namespace, replicas } = scaleSchema.parse(request.body);
    const { apps } = request.k8s;

    const patch = [{ op: 'replace', path: '/spec/replicas', value: replicas }];
    
    await (apps as any).patchNamespacedDeployment(
      name, 
      namespace, 
      patch, 
      undefined, 
      undefined, 
      undefined, 
      undefined, 
      { headers: { 'Content-type': 'application/json-patch+json' } }
    );
    return { success: true, metadata: { timestamp: new Date().toISOString() } };
  });

  // Restart Deployment (Rollout Restart)
  fastify.patch('/api/clusters/:id/actions/restart', async (request, reply): Promise<ApiResponse> => {
    const { name, namespace } = restartSchema.parse(request.body);
    const { apps } = request.k8s;

    const now = new Date().toISOString();
    const patch = [{
      op: 'replace',
      path: '/spec/template/metadata/annotations',
      value: { 'kubectl.kubernetes.io/restartedAt': now }
    }];
    
    await (apps as any).patchNamespacedDeployment(
      name, 
      namespace, 
      patch, 
      undefined, 
      undefined, 
      undefined, 
      undefined, 
      { headers: { 'Content-type': 'application/json-patch+json' } }
    );
    return { success: true, metadata: { timestamp: new Date().toISOString() } };
  });

  // Delete Resource
  fastify.delete('/api/clusters/:id/resources/:kind/:namespace/:name', async (request, reply): Promise<ApiResponse> => {
    const { kind, namespace, name } = request.params as { kind: string, namespace: string, name: string };
    const { core, apps } = request.k8s;

    switch (kind.toLowerCase()) {
      case 'pods':
        await core.deleteNamespacedPod({ name, namespace });
        break;
      case 'deployments':
        await apps.deleteNamespacedDeployment({ name, namespace });
        break;
      case 'services':
        await core.deleteNamespacedService({ name, namespace });
        break;
      default:
        return { success: false, error: { message: `Deletion not supported for: ${kind}` } };
    }
    return { success: true, metadata: { timestamp: new Date().toISOString() } };
  });
};

export default actionRoutes;
