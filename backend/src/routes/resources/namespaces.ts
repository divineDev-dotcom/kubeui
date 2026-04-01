import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse, KubernetesResource } from '@kubeui/shared';
import { QuickCache } from '../../services/k8s/cache.js';
import { authorize } from '../../middleware/security.middleware.js';

const cache = new QuickCache<KubernetesResource[]>();

const namespaceRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get('/api/clusters/:id/namespaces', { preHandler: [authorize('read', 'namespace')] }, async (request, reply): Promise<ApiResponse<KubernetesResource[]>> => {
    const { id } = request.params as { id: string };
    const { labelSelector, limit, continue: cont } = request.query as any;

    const cacheKey = `namespaces:${id}:${labelSelector}:${limit}:${cont}`;
    const cached = cache.get(cacheKey);
    if (cached) return { success: true, data: cached };

    const { core } = request.k8s;
    const res = await core.listNamespace({ labelSelector, limit, _continue: cont });
    
    const items = res.items.map((item: any) => ({
      kind: 'Namespace',
      apiVersion: 'v1',
      metadata: {
        name: item.metadata?.name,
        labels: item.metadata?.labels,
        creationTimestamp: item.metadata?.creationTimestamp,
      },
      status: {
        phase: item.status?.phase,
      }
    }));

    cache.set(cacheKey, items);

    return {
      success: true,
      data: items,
      metadata: { 
        timestamp: new Date().toISOString(),
        continue: (res.metadata as any)?._continue
      },
    };
  });
};

export default namespaceRoutes;
