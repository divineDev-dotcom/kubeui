import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { Log } from '@kubernetes/client-node';
import { pipeline } from 'node:stream/promises';
import { PassThrough } from 'node:stream';
import { authorize } from '../middleware/security.middleware.js';
import { AuditService } from '../services/k8s/audit.js';

const logRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get('/api/clusters/:id/logs/:namespace/:pod/:container', { preHandler: [authorize('read', 'logs')] }, async (request, reply) => {
    const user = (request as any).user;
    const { id, namespace, pod, container } = request.params as any;
    const { tailLines, follow } = request.query as any;

    const { kc } = request.k8s;
    const logClient = new Log(kc);

    await AuditService.log({
      workspaceId: user.workspaceId,
      userId: user.id,
      username: user.username,
      action: 'view_logs',
      resourceType: 'logs',
      resourceName: pod,
      namespace,
      clusterId: id,
      status: 'success'
    });

    // PassThrough helps glue the K8s stream to Fastify response with backpressure
    const logPipe = new PassThrough();

    reply.raw.setHeader('Content-Type', 'text/plain');
    reply.raw.setHeader('Transfer-Encoding', 'chunked');
    reply.raw.setHeader('Cache-Control', 'no-cache');
    reply.raw.setHeader('Connection', 'keep-alive');

    try {
      // Initiate K8s log stream
      const k8sStream = await logClient.log(
        namespace,
        pod,
        container,
        logPipe,
        {
          follow: follow === 'true',
          tailLines: tailLines ? parseInt(tailLines) : undefined,
          pretty: false,
          timestamps: true,
        }
      );

      // Handle client disconnect to abort K8s stream
      request.raw.on('close', () => {
        fastify.log.info(`Client disconnected from logs: ${pod}`);
        if (k8sStream && typeof (k8sStream as any).destroy === 'function') {
          (k8sStream as any).destroy();
        }
        logPipe.destroy();
      });

      // Pipeline handles backpressure between the logPipe and the HTTP response
      await pipeline(logPipe, reply.raw);

      return reply.hijack();
    } catch (error: any) {
      fastify.log.error(error, 'Log streaming failed');
      // If headers aren't sent, we can send a proper error
      if (!reply.raw.headersSent) {
        return reply.status(500).send({ success: false, error: { message: error.message } });
      }
      reply.raw.end();
    }
  });
};

export default logRoutes;
