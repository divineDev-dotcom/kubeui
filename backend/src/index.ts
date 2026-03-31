import Fastify from 'fastify';
import { config } from './config/index.js';
import fastifyWebsocket from '@fastify/websocket';

// Routes
import clusterRoutes from './routes/cluster.js';
import logRoutes from './routes/logs.js';
import actionRoutes from './routes/actions.js';
import rolloutRoutes from './routes/rollout.js';
import applyRoutes from './routes/apply.js';
import execRoutes from './routes/exec.js';
import aiRoutes from './routes/ai.js';

// Middleware
import errorHandler from './middleware/errorHandler.js';
import clusterContext from './middleware/clusterContext.js';

// Resource Routes
import podRoutes from './routes/resources/pods.js';
import deploymentRoutes from './routes/resources/deployments.js';
import nodeRoutes from './routes/resources/nodes.js';
import serviceRoutes from './routes/resources/services.js';
import namespaceRoutes from './routes/resources/namespaces.js';

const fastify = Fastify({
  logger: {
    level: config.LOG_LEVEL,
    transport: config.NODE_ENV === 'development' ? {
      target: 'pino-pretty',
      options: {
        colorize: true,
      },
    } : undefined,
  },
});

// Register Middleware & Plugins
fastify.register(fastifyWebsocket);
fastify.register(errorHandler);
fastify.register(clusterContext);

// Register Core Routes
fastify.register(clusterRoutes);
fastify.register(logRoutes);
fastify.register(actionRoutes);
fastify.register(rolloutRoutes);
fastify.register(applyRoutes);
fastify.register(execRoutes);
fastify.register(aiRoutes);

// Register Resource-Specific Routes
fastify.register(podRoutes);
fastify.register(deploymentRoutes);
fastify.register(nodeRoutes);
fastify.register(serviceRoutes);
fastify.register(namespaceRoutes);

// Health check
fastify.get('/health', async () => ({
  success: true,
  data: {
    status: 'UP',
    uptime: process.uptime(),
  },
  metadata: { timestamp: new Date().toISOString() }
}));

const start = async () => {
  try {
    await fastify.listen({ port: config.PORT, host: '0.0.0.0' });
    fastify.log.info(`Server listening on port ${config.PORT}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
