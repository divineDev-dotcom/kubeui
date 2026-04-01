import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { GitService, Repository } from '../services/git.service.js';
import { authorize } from '../middleware/security.middleware.js';
import { z } from 'zod';

const connectSchema = z.object({
  name: z.string().min(1),
  url: z.string().url(),
  provider: z.enum(['github', 'gitlab']),
  branch: z.string().min(1),
  manifestPath: z.string().optional(),
  token: z.string().optional()
});

const gitRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  
  // List all repositories (Workspace-Filtered + Sanitized)
  fastify.get('/api/git/repositories', { preHandler: [authorize('read', 'cluster')] }, async (request, reply) => {
    const user = (request as any).user;
    const repos = await GitService.listRepos(user.workspaceId);
    return { 
        success: true, 
        data: repos.map(r => GitService.sanitizeRepo(r)) 
    };
  });

  // Connect a new repository (With workspaceId)
  fastify.post('/api/git/connect', { preHandler: [authorize('write', 'cluster')] }, async (request, reply) => {
    const user = (request as any).user;
    const body = connectSchema.parse(request.body);
    const repo = await GitService.saveRepo({ ...body, workspaceId: user.workspaceId });
    return { success: true, data: GitService.sanitizeRepo(repo) };
  });

  // Delete a repository (With workspace-check)
  fastify.delete('/api/git/repositories/:id', { preHandler: [authorize('write', 'cluster')] }, async (request, reply) => {
    const user = (request as any).user;
    const { id } = request.params as { id: string };
    await GitService.deleteRepo(id, user.workspaceId);
    return { success: true };
  });

  // List files in a repository (Workspace enforced)
  fastify.get('/api/git/repositories/:id/files', { preHandler: [authorize('read', 'cluster')] }, async (request, reply) => {
    const user = (request as any).user;
    const { id } = request.params as { id: string };
    const { branch } = request.query as { branch?: string };
    const files = await GitService.getFileTree(id, user.workspaceId, branch);
    return { success: true, data: files };
  });

  // Get file content (Workspace enforced)
  fastify.get('/api/git/repositories/:id/file', { preHandler: [authorize('read', 'cluster')] }, async (request, reply) => {
    const user = (request as any).user;
    const { id } = request.params as { id: string };
    const { path } = request.query as { path: string };
    const content = await GitService.getFileContent(id, user.workspaceId, path);
    return { success: true, data: content };
  });

  // Fetch Sync Status (Ownership enforced)
  fastify.get('/api/clusters/:clusterId/git/:repoId/sync-status', { preHandler: [authorize('read', 'cluster')] }, async (request, reply) => {
    const user = (request as any).user;
    const { clusterId, repoId } = request.params as { clusterId: string; repoId: string };
    const { path, namespace } = request.query as { path: string; namespace: string };
    
    if (!path || !namespace) {
        return reply.status(400).send({ success: false, error: { message: 'Path and namespace are required' } });
    }

    try {
        const status = await SyncService.checkSyncStatus(repoId, user.id, path, clusterId, namespace, request.k8s);
        return { success: true, data: status };
    } catch (err: any) {
        return { success: false, error: { message: `Sync check failed: ${err.message}` } };
    }
  });

  // Webhook Ingestion (Secure HMAC verification)
  fastify.post('/api/git/webhooks/:repoId', async (request, reply) => {
    const { repoId } = request.params as { repoId: string };
    const signature = request.headers['x-hub-signature-256'] as string;
    const secret = process.env.GITHUB_WEBHOOK_SECRET || 'insecure_default_secret';
    const payload = JSON.stringify(request.body);

    if (signature && !WebhookService.verifyGitHubSignature(payload, signature, secret)) {
        fastify.log.warn(`[GitOps] Invalid signature for repo ${repoId}`);
        return reply.status(401).send({ success: false, error: { message: 'Invalid signature' } });
    }

    await WebhookService.handlePushEvent(repoId, request.body);
    return { success: true };
  });
};

export default gitRoutes;
