import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse } from '@kubeui/shared';
import { z } from 'zod';

const rolloutSchema = z.object({
  name: z.string(),
  namespace: z.string(),
});

const rolloutRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {

  // Restart Deployment (Rollout Restart)
  fastify.post('/api/clusters/:id/rollout/restart', async (request, reply): Promise<ApiResponse> => {
    const { name, namespace } = rolloutSchema.parse(request.body);
    const { apps } = request.k8s;

    const now = new Date().toISOString();
    const patch = [{
      op: 'replace',
      path: '/spec/template/metadata/annotations',
      value: { 'kubectl.kubernetes.io/restartedAt': now }
    }];
    
    // In 1.x, the patch type is sent via internal content type detection or specified in the request
    // If we use the object signature, we can't easily set headers for the patch type without more complex config
    // We'll use the specific patch type if available, otherwise cast to any to get past the signature issue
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

  // Pause Rollout
  fastify.post('/api/clusters/:id/rollout/pause', async (request, reply): Promise<ApiResponse> => {
    const { name, namespace } = rolloutSchema.parse(request.body);
    const { apps } = request.k8s;

    const patch = [{ op: 'replace', path: '/spec/paused', value: true }];
    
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

  // Resume Rollout
  fastify.post('/api/clusters/:id/rollout/resume', async (request, reply): Promise<ApiResponse> => {
    const { name, namespace } = rolloutSchema.parse(request.body);
    const { apps } = request.k8s;

    const patch = [{ op: 'replace', path: '/spec/paused', value: false }];
    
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

  // Get Rollout History (ReplicaSets)
  fastify.get('/api/clusters/:id/rollout/history/:namespace/:name', async (request, reply): Promise<ApiResponse> => {
    const { namespace, name } = request.params as { namespace: string, name: string };
    const { apps } = request.k8s;

    const labelSelector = `app=${name}`;
    const res = await apps.listNamespacedReplicaSet({ namespace, labelSelector });

    const history = (res.items || []).sort((a: any, b: any) => {
      const revA = parseInt(a.metadata?.annotations?.['deployment.kubernetes.io/revision'] || '0');
      const revB = parseInt(b.metadata?.annotations?.['deployment.kubernetes.io/revision'] || '0');
      return revB - revA;
    }).map((rs: any) => ({
      revision: rs.metadata?.annotations?.['deployment.kubernetes.io/revision'],
      creationTimestamp: rs.metadata?.creationTimestamp,
      name: rs.metadata?.name,
      replicas: rs.status?.replicas,
      readyReplicas: rs.status?.readyReplicas,
    }));

    return {
      success: true,
      data: history,
      metadata: { timestamp: new Date().toISOString() },
    };
  });
};

export default rolloutRoutes;
