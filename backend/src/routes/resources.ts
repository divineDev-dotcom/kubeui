import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { KubeConfigManager } from '../services/k8s/kubeconfig.js';
import { ClusterRegistry } from '../services/k8s/registry.js';
import * as k8s from '@kubernetes/client-node';
import { ApiResponse, KubernetesResource } from '@kubeui/shared';

const resourceRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  const registry = await ClusterRegistry.getInstance();

  fastify.get('/api/clusters/:id/resources/:kind', async (request, reply): Promise<ApiResponse<KubernetesResource[]>> => {
    const { id, kind } = request.params as { id: string, kind: string };
    const { namespace, labels } = request.query as { namespace?: string; labels?: string };

    const cluster = await registry.get(id);
    if (!cluster) {
      return { success: false, error: { message: 'Cluster not found' }, metadata: { timestamp: new Date().toISOString() } };
    }

    const kc = await KubeConfigManager.loadKubeConfig(id);
    kc.setCurrentContext(cluster.context);
    
    const coreApi = kc.makeApiClient(k8s.CoreV1Api);
    const appsApi = kc.makeApiClient(k8s.AppsV1Api);

    try {
      let items: any[] = [];

      switch (kind.toLowerCase()) {
        case 'pods':
          const podRes = namespace 
            ? await coreApi.listNamespacedPod({ namespace, labelSelector: labels })
            : await coreApi.listPodForAllNamespaces({ labelSelector: labels });
          items = podRes.items;
          break;
        case 'nodes':
          const nodeRes = await coreApi.listNode({ labelSelector: labels });
          items = nodeRes.items;
          break;
        case 'deployments':
          const depRes = namespace
            ? await appsApi.listNamespacedDeployment({ namespace, labelSelector: labels })
            : await appsApi.listDeploymentForAllNamespaces({ labelSelector: labels });
          items = depRes.items;
          break;
        case 'services':
          const svcRes = namespace
            ? await coreApi.listNamespacedService({ namespace, labelSelector: labels })
            : await coreApi.listServiceForAllNamespaces({ labelSelector: labels });
          items = svcRes.items;
          break;
        case 'namespaces':
          const nsRes = await coreApi.listNamespace({ labelSelector: labels });
          items = nsRes.items;
          break;
        default:
          return { success: false, error: { message: `Unsupported resource kind: ${kind}` }, metadata: { timestamp: new Date().toISOString() } };
      }

      const resources: KubernetesResource[] = items.map(item => ({
        kind: item.kind || kind,
        apiVersion: item.apiVersion || '',
        metadata: {
          name: item.metadata.name,
          namespace: item.metadata.namespace,
          uid: item.metadata.uid,
          creationTimestamp: item.metadata.creationTimestamp?.toISOString(),
          labels: item.metadata.labels,
          annotations: item.metadata.annotations,
        },
        status: item.status,
        spec: item.spec,
      }));

      return {
        success: true,
        data: resources,
        metadata: { clusterId: id, timestamp: new Date().toISOString() },
      };
    } catch (error: any) {
      return {
        success: false,
        error: { message: error.message },
        metadata: { clusterId: id, timestamp: new Date().toISOString() },
      };
    }
  });
};

export default resourceRoutes;
