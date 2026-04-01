import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse } from '@kubeui/shared';
import fp from 'fastify-plugin';
import { ZodError } from 'zod';

const errorHandlerPlugin: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.setErrorHandler((error, request, reply) => {
    // 1. Log full error internally via Pino (Server-side logs only)
    fastify.log.error({
      err: error,
      requestId: request.id,
      url: request.url,
      method: request.method,
      user: (request as any).user?.id
    });

    const response: ApiResponse = {
      success: false,
      error: {
        message: 'An internal server error occurred.',
        code: 'INTERNAL_SERVER_ERROR'
      },
      metadata: { 
          timestamp: new Date().toISOString(),
          requestId: request.id
      },
    };

    // 2. Handle known safe errors (Validation)
    if (error instanceof ZodError) {
      response.error = {
        message: 'Validation failed',
        code: 'VALIDATION_ERROR',
        details: error.flatten(),
      };
      return reply.status(400).send(response);
    }

    // 3. Handle known K8s errors if safe
    if ((error as any).body && (error as any).body.message) {
      // Kubernetes errors are usually safe to show as they relate to user manifests
      response.error!.message = (error as any).body.message;
      response.error!.code = 'K8S_API_ERROR';
      return reply.status((error as any).statusCode || 500).send(response);
    }

    // 4. Handle Custom Auth/RBAC errors
    if (error.statusCode && error.statusCode < 500) {
        response.error!.message = error.message;
        response.error!.code = (error as any).code || 'CLIENT_ERROR';
        return reply.status(error.statusCode).send(response);
    }

    // Default: Return generic 500 to user to prevent leakage
    return reply.status(500).send(response);
  });
};

export default fp(errorHandlerPlugin);
