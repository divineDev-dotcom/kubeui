import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse } from '@kubeui/shared';
import fp from 'fastify-plugin';
import { ZodError } from 'zod';

const errorHandlerPlugin: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.setErrorHandler((error, request, reply) => {
    fastify.log.error(error);

    const response: ApiResponse = {
      success: false,
      error: {
        message: error.message || 'An internal server error occurred.',
      },
      metadata: { timestamp: new Date().toISOString() },
    };

    if (error instanceof ZodError) {
      response.error = {
        message: 'Validation failed',
        details: error.flatten(),
      };
      return reply.status(400).send(response);
    }

    // Handle K8s API errors specifically if needed
    if ((error as any).body && (error as any).body.message) {
      response.error!.message = (error as any).body.message;
      return reply.status((error as any).statusCode || 500).send(response);
    }

    return reply.status(error.statusCode || 500).send(response);
  });
};

export default fp(errorHandlerPlugin);
