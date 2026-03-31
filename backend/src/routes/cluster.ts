import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ClusterRegistry } from '../services/k8s/registry.js';
import { KubeConfigManager } from '../services/k8s/kubeconfig.js';
import { ApiResponse, Cluster } from '@kubeui/shared';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';

const importSchema = z.object({
  name: z.string().min(1),
  kubeconfig: z.string().min(1),
  context: z.string().min(1),
});

const clusterRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  const registry = await ClusterRegistry.getInstance();

  // List clusters
  fastify.get('/api/clusters', async (): Promise<ApiResponse<Cluster[]>> => {
    const clusters = await registry.list();
    return {
      success: true,
      data: clusters,
      metadata: { timestamp: new Date().toISOString() },
    };
  });

  // Import cluster
  fastify.post('/api/clusters/import', async (request, reply): Promise<ApiResponse<Cluster>> => {
    const { name, kubeconfig, context } = importSchema.parse(request.body);

    const clusterId = uuidv4();
    
    try {
      // Validate kubeconfig before saving
      KubeConfigManager.validateKubeConfig(kubeconfig, context);

      // Save encrypted kubeconfig
      await KubeConfigManager.saveKubeConfig(clusterId, kubeconfig);

      // Save metadata to registry
      const cluster: Cluster = {
        id: clusterId,
        name,
        context,
        health: 'unknown',
        status: 'unknown',
        version: 'unknown',
        nodeCount: 0,
        namespaceCount: 0,
        lastChecked: new Date().toISOString(),
      };

      await registry.add(cluster);

      return {
        success: true,
        data: cluster,
        metadata: { timestamp: new Date().toISOString() },
      };
    } catch (error: any) {
      // Cleanup on failure
      await KubeConfigManager.deleteKubeConfig(clusterId);
      return {
        success: false,
        error: { message: error.message },
        metadata: { timestamp: new Date().toISOString() },
      };
    }
  });

  // Delete cluster
  fastify.delete('/api/clusters/:id', async (request, reply): Promise<ApiResponse> => {
    const { id } = request.params as { id: string };
    const cluster = await registry.get(id);
    await registry.remove(id);
    if (cluster) {
      const kc = await KubeConfigManager.loadKubeConfig(id);
      kc.setCurrentContext(cluster.context || '');
    }
    await KubeConfigManager.deleteKubeConfig(id);

    return {
      success: true,
      metadata: { timestamp: new Date().toISOString() },
    };
  });
};

export default clusterRoutes;
