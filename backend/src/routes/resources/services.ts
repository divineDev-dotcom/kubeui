import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse, KubernetesResource } from '@kubeui/shared';
import { QuickCache } from '../../services/k8s/cache.js';
import { authorize } from '../../middleware/security.middleware.js';

const cache = new QuickCache<KubernetesResource[]>();

const serviceRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get('/api/clusters/:id/services', { preHandler: [authorize('read', 'service')] }, async (request, reply): Promise<ApiResponse<KubernetesResource[]>> => {
    const { id } = request.params as { id: string };
    const { namespace, labelSelector, limit, continue: cont } = request.query as any;

    const cacheKey = `services:${id}:${namespace}:${labelSelector}:${limit}:${cont}`;
    const cached = cache.get(cacheKey);
    if (cached) return { success: true, data: cached };

    const { core } = request.k8s;
    const res = namespace 
      ? await core.listNamespacedService({ namespace, labelSelector, limit, _continue: cont })
      : await core.listServiceForAllNamespaces({ labelSelector, limit, _continue: cont });
    
    const items = res.items.map((item: any) => ({
      kind: 'Service',
      apiVersion: 'v1',
      metadata: {
        name: item.metadata?.name,
        namespace: item.metadata?.namespace,
        labels: item.metadata?.labels,
        creationTimestamp: item.metadata?.creationTimestamp,
      },
      spec: {
        type: item.spec?.type,
        clusterIP: item.spec?.clusterIP,
        ports: item.spec?.ports,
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

export default serviceRoutes;
