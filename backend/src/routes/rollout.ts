import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse } from '@kubeui/shared';
import { z } from 'zod';
import { authorize } from '../middleware/security.middleware.js';
import { AuditService } from '../services/k8s/audit.js';

const rolloutSchema = z.object({
  name: z.string(),
  namespace: z.string(),
});

const rolloutRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {

  // Restart Deployment (Rollout Restart)
  fastify.post('/api/clusters/:id/rollout/restart', { preHandler: [authorize('write', 'deployment')] }, async (request, reply): Promise<ApiResponse> => {
    const user = (request as any).user;
    const { id } = request.params as any;
    const { name, namespace } = rolloutSchema.parse(request.body);
    const { apps } = request.k8s;

    try {
      const now = new Date().toISOString();
      const patch = [{ op: 'replace', path: '/spec/template/metadata/annotations', value: { 'kubectl.kubernetes.io/restartedAt': now } }];
      
      await (apps as any).patchNamespacedDeployment(
        name, namespace, patch, undefined, undefined, undefined, undefined, 
        { headers: { 'Content-type': 'application/json-patch+json' } }
      );

      await AuditService.log({
        workspaceId: user.workspaceId,
        userId: user.id, username: user.username, action: 'rollout_restart',
        resourceType: 'deployment', resourceName: name, namespace, clusterId: id, status: 'success'
      });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: { message: err.message } };
    }
  });

  // Pause Rollout
  fastify.post('/api/clusters/:id/rollout/pause', { preHandler: [authorize('write', 'deployment')] }, async (request, reply): Promise<ApiResponse> => {
    const user = (request as any).user;
    const { id } = request.params as any;
    const { name, namespace } = rolloutSchema.parse(request.body);
    const { apps } = request.k8s;

    try {
      const patch = [{ op: 'replace', path: '/spec/paused', value: true }];
      await (apps as any).patchNamespacedDeployment(name, namespace, patch, undefined, undefined, undefined, undefined, { headers: { 'Content-type': 'application/json-patch+json' } });
      await AuditService.log({ workspaceId: user.workspaceId, userId: user.id, username: user.username, action: 'rollout_pause', resourceType: 'deployment', resourceName: name, namespace, clusterId: id, status: 'success' });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: { message: err.message } };
    }
  });

  // Resume Rollout
  fastify.post('/api/clusters/:id/rollout/resume', { preHandler: [authorize('write', 'deployment')] }, async (request, reply): Promise<ApiResponse> => {
    const user = (request as any).user;
    const { id } = request.params as any;
    const { name, namespace } = rolloutSchema.parse(request.body);
    const { apps } = request.k8s;

    try {
      const patch = [{ op: 'replace', path: '/spec/paused', value: false }];
      await (apps as any).patchNamespacedDeployment(name, namespace, patch, undefined, undefined, undefined, undefined, { headers: { 'Content-type': 'application/json-patch+json' } });
      await AuditService.log({ workspaceId: user.workspaceId, userId: user.id, username: user.username, action: 'rollout_resume', resourceType: 'deployment', resourceName: name, namespace, clusterId: id, status: 'success' });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: { message: err.message } };
    }
  });

  // Get Rollout History (ReplicaSets)
  fastify.get('/api/clusters/:id/rollout/history/:namespace/:name', { preHandler: [authorize('read', 'deployment')] }, async (request, reply): Promise<ApiResponse> => {
    const { id } = request.params as any;
    const { namespace, name } = request.params as { namespace: string, name: string };
    const { apps } = request.k8s;

    try {
      const deployRes = await apps.readNamespacedDeployment({ name, namespace });
      const deployUid = deployRes.metadata?.uid;
      const rsRes = await apps.listNamespacedReplicaSet({ namespace });
      
      const history = (rsRes.items || [])
        .filter((rs: any) => rs.metadata?.ownerReferences?.[0]?.uid === deployUid)
        .sort((a: any, b: any) => {
          const revA = parseInt(a.metadata?.annotations?.['deployment.kubernetes.io/revision'] || '0');
          const revB = parseInt(b.metadata?.annotations?.['deployment.kubernetes.io/revision'] || '0');
          return revB - revA;
        })
        .map((rs: any) => ({
          revision: rs.metadata?.annotations?.['deployment.kubernetes.io/revision'],
          creationTimestamp: rs.metadata?.creationTimestamp,
          name: rs.metadata?.name,
          replicas: rs.status?.replicas,
          readyReplicas: rs.status?.readyReplicas,
          images: rs.spec?.template?.spec?.containers?.map((c: any) => c.image) || [],
        }));

      return { success: true, data: history, metadata: { timestamp: new Date().toISOString() } };
    } catch (err: any) {
      return { success: false, error: { message: err.message } };
    }
  });
};

export default rolloutRoutes;

export default rolloutRoutes;
