import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse } from '@kubeui/shared';
import { z } from 'zod';
import { GeminiService } from '../services/ai/gemini.js';
import { authorize } from '../middleware/security.middleware.js';

const chatSchema = z.object({
  message: z.string().min(1),
  context: z.string().optional(),
});

const aiRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  const gemini = GeminiService.getInstance();

  const AI_RATE_LIMIT = new Map<string, { count: number, resetAt: number }>();

  // Helper to check rate limit
  const checkRateLimit = (userId: string) => {
    const now = Date.now();
    const limit = AI_RATE_LIMIT.get(userId);
    
    if (!limit || now > limit.resetAt) {
        AI_RATE_LIMIT.set(userId, { count: 1, resetAt: now + 60000 });
        return true;
    }

    if (limit.count >= 5) return false;
    limit.count++;
    return true;
  };

  // 1. Tool-Aware AI Chat (Hardened for Phase 7 Corrections)
  fastify.post('/api/clusters/:id/ai/chat', { preHandler: [authorize('read', 'cluster')] }, async (request, reply) => {
    const user = (request as any).user;
    if (!checkRateLimit(user.id)) {
        return reply.status(429).send({ success: false, error: { message: 'Rate limit exceeded. Please wait a minute.' } });
    }

    const { id } = request.params as { id: string };
    const { message, sessionId } = z.object({
        message: z.string().min(1),
        sessionId: z.string().min(1).optional(),
    }).parse(request.body);

    const activeSessionId = sessionId || `session-${Date.now()}`;

    try {
        const result = await gemini.processChatTurn(
            message, 
            { core: request.k8s.core, apps: request.k8s.apps },
            user,
            id,
            activeSessionId
        );

        return { 
            success: true, 
            data: {
              response: result.response,
              sessionId: activeSessionId
            },
            metadata: { steps: result.steps } 
        };
    } catch (err: any) {
        fastify.log.error(err);
        return { success: false, error: { message: `AI Chat failed: ${err.message}` } };
    }
  });

  // 2. Diagnostic Routes (Updated to pass security context & sessions)
  fastify.post('/api/clusters/:id/ai/analyze-pod/:namespace/:name', { preHandler: [authorize('read', 'pod')] }, async (request, reply): Promise<ApiResponse<string>> => {
    const user = (request as any).user;
    const { id, namespace, name } = request.params as { id: string; namespace: string; name: string };
    const sessionId = `analysis-pod-${name}-${Date.now()}`;
    
    try {
      const result = await gemini.processChatTurn(
          `Analyze the pod "${name}" in namespace "${namespace}" and explain any failures.`,
          { core: request.k8s.core, apps: request.k8s.apps },
          user,
          id,
          sessionId
      );
      return { success: true, data: result.response, metadata: { steps: result.steps, sessionId } };
    } catch (err: any) {
      return { success: false, error: { message: `Analysis failed: ${err.message}` } };
    }
  });

  fastify.post('/api/clusters/:id/ai/analyze-logs/:namespace/:pod/:container', { preHandler: [authorize('read', 'pod')] }, async (request, reply): Promise<ApiResponse<string>> => {
    const user = (request as any).user;
    const { id, namespace, pod, container } = request.params as { id: string; namespace: string; pod: string; container: string };
    const sessionId = `analysis-logs-${pod}-${Date.now()}`;
    
    try {
      const result = await gemini.processChatTurn(
          `Scan the logs for pod "${pod}" (container: "${container}") in namespace "${namespace}" for errors.`,
          { core: request.k8s.core, apps: request.k8s.apps },
          user,
          id,
          sessionId
      );
      return { success: true, data: result.response, metadata: { steps: result.steps, sessionId } };
    } catch (err: any) {
      return { success: false, error: { message: `Log analysis failed: ${err.message}` } };
    }
  });

  // 3. YAML Assistant Routes (Updated Permission Context)
  fastify.post('/api/ai/generate', { preHandler: [authorize('write', 'apply')] }, async (request, reply): Promise<ApiResponse<string>> => {
    const result = await gemini.generateYaml((request.body as any).prompt);
    return { success: true, data: result };
  });

  fastify.post('/api/ai/repair', { preHandler: [authorize('write', 'apply')] }, async (request, reply): Promise<ApiResponse<string>> => {
    const result = await gemini.repairYaml((request.body as any).yaml);
    return { success: true, data: result };
  });

  fastify.post('/api/ai/explain', { preHandler: [authorize('read', 'pod')] }, async (request, reply): Promise<ApiResponse<string>> => {
    const result = await gemini.explainYaml((request.body as any).yaml);
    return { success: true, data: result };
  });
};

export default aiRoutes;
