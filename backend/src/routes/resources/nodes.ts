import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse, KubernetesResource } from '@kubeui/shared';
import { QuickCache } from '../../services/k8s/cache.js';
import { authorize } from '../../middleware/security.middleware.js';

const cache = new QuickCache<KubernetesResource[]>();

const nodeRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get('/api/clusters/:id/nodes', { preHandler: [authorize('read', 'node')] }, async (request, reply): Promise<ApiResponse<KubernetesResource[]>> => {
    const { id } = request.params as { id: string };
    const { labelSelector, limit, continue: cont } = request.query as any;

    const cacheKey = `nodes:${id}:${labelSelector}:${limit}:${cont}`;
    const cached = cache.get(cacheKey);
    if (cached) return { success: true, data: cached };

    const { core } = request.k8s;
    const res = await core.listNode({ labelSelector, limit, _continue: cont });
    
    const items = res.items.map((item: any) => ({
      kind: 'Node',
      apiVersion: 'v1',
      metadata: {
        name: item.metadata?.name,
        labels: item.metadata?.labels,
        creationTimestamp: item.metadata?.creationTimestamp,
      },
      status: {
        capacity: item.status?.capacity,
        allocatable: item.status?.allocatable,
        nodeInfo: item.status?.nodeInfo,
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

export default nodeRoutes;
