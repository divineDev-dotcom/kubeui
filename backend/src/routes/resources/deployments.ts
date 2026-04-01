import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse, KubernetesResource } from '@kubeui/shared';
import { QuickCache } from '../../services/k8s/cache.js';
import { authorize } from '../../middleware/security.middleware.js';

const cache = new QuickCache<KubernetesResource[]>();

const deploymentRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get('/api/clusters/:id/deployments', { preHandler: [authorize('read', 'deployment')] }, async (request, reply): Promise<ApiResponse<KubernetesResource[]>> => {
    const { id } = request.params as { id: string };
    const { namespace, labelSelector, limit, continue: cont } = request.query as any;

    const cacheKey = `deployments:${id}:${namespace}:${labelSelector}:${limit}:${cont}`;
    const cached = cache.get(cacheKey);
    if (cached) return { success: true, data: cached };

    const { apps } = request.k8s;
    const res = namespace 
      ? await apps.listNamespacedDeployment({ namespace, labelSelector, limit, _continue: cont })
      : await apps.listDeploymentForAllNamespaces({ labelSelector, limit, _continue: cont });
    
    const items = res.items.map((item: any) => ({
      kind: 'Deployment',
      apiVersion: 'apps/v1',
      metadata: {
        name: item.metadata?.name,
        namespace: item.metadata?.namespace,
        labels: item.metadata?.labels,
        creationTimestamp: item.metadata?.creationTimestamp,
      },
      status: {
        replicas: item.status?.replicas,
        readyReplicas: item.status?.readyReplicas,
        updatedReplicas: item.status?.updatedReplicas,
      },
      spec: {
        replicas: item.spec?.replicas,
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

export default deploymentRoutes;
