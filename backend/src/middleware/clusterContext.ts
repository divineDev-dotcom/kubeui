import { FastifyInstance, FastifyRequest, FastifyReply, FastifyPluginAsync } from 'fastify';
import { KubeConfigManager } from '../services/k8s/kubeconfig.js';
import { ClusterRegistry } from '../services/k8s/registry.js';
import * as k8s from '@kubernetes/client-node';
import fp from 'fastify-plugin';

declare module 'fastify' {
  interface FastifyRequest {
    k8s: {
      kc: k8s.KubeConfig;
      core: k8s.CoreV1Api;
      apps: k8s.AppsV1Api;
      batch: k8s.BatchV1Api;
      networking: k8s.NetworkingV1Api;
    };
  }
}

const clusterContextPlugin: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  const registry = await ClusterRegistry.getInstance();

  fastify.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as { id?: string };
    if (!id) return;

    const cluster = await registry.get(id);
    if (!cluster) {
      return reply.status(404).send({
        success: false,
        error: { message: `Cluster context "${id}" not found.` },
      });
    }

    try {
      const kc = await KubeConfigManager.loadKubeConfig(id);
      kc.setCurrentContext(cluster.context);

      request.k8s = {
        kc,
        core: kc.makeApiClient(k8s.CoreV1Api),
        apps: kc.makeApiClient(k8s.AppsV1Api),
        batch: kc.makeApiClient(k8s.BatchV1Api),
        networking: kc.makeApiClient(k8s.NetworkingV1Api),
      };
    } catch (error: any) {
      fastify.log.error(error);
      return reply.status(500).send({
        success: false,
        error: { message: `Failed to initialize Kubernetes client: ${error.message}` },
      });
    }
  });
};

export default fp(clusterContextPlugin);
