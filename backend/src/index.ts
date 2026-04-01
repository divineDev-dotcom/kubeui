import Fastify from 'fastify';
import fastifyCookie from '@fastify/cookie';
import { config } from './config/index.js';
import fastifyWebsocket from '@fastify/websocket';

// Services
import { PrismaService } from './services/prisma.service.js';
import { config as configService } from './services/config.service.js';
import { MigrationService } from './services/migration.service.js';
import { WorkerManager } from './services/workers/index.js';
import { AuthService } from './services/auth.service.js';
import { PluginService } from './services/plugin.service.js';

// Routes
import authRoutes from './routes/auth.routes.js';
import workspaceRoutes from './routes/workspaces.js';
import pluginRoutes from './routes/plugins.js';
import clusterRoutes from './routes/cluster.js';
import logRoutes from './routes/logs.js';
import actionRoutes from './routes/actions.js';
import rolloutRoutes from './routes/rollout.js';
import applyRoutes from './routes/apply.js';
import execRoutes from './routes/exec.js';
import aiRoutes from './routes/ai.js';
import metricsRoutes from './routes/metrics.routes.js';
import dashboardRoutes from './routes/dashboards.js';
import settingsRoutes from './routes/settings.js';

// Middleware
import errorHandler from './middleware/errorHandler.js';
import clusterContext from './middleware/clusterContext.js';
import { authenticate } from './middleware/security.middleware.js';

// Resource Routes
import podRoutes from './routes/resources/pods.js';
import deploymentRoutes from './routes/resources/deployments.js';
import nodeRoutes from './routes/resources/nodes.js';
import serviceRoutes from './routes/resources/services.js';
import namespaceRoutes from './routes/resources/namespaces.js';

const fastify = Fastify({
  logger: {
    level: config.LOG_LEVEL as string,
    transport: (config as any).NODE_ENV === 'development' ? {
      target: 'pino-pretty',
      options: { colorize: true },
    } : undefined,
  },
});

// Register Middleware & Plugins
fastify.register(fastifyCookie, {
  secret: (config as any).COOKIE_SECRET as string,
  parseOptions: {} 
});
fastify.register(fastifyWebsocket);
fastify.register(errorHandler);

// PUBLIC ROUTES (No Auth Required)
fastify.register(authRoutes);

// PROTECTED API GROUP
fastify.register(async (api) => {
  // Apply authentication to all routes in this group
  api.addHook('preHandler', authenticate);
  
  // Workspace & Plugin Core
  api.register(workspaceRoutes);
  api.register(pluginRoutes);
  api.register(settingsRoutes);

  // Context-aware cluster operations
  api.register(clusterContext);

  // Protected Core Routes
  api.register(clusterRoutes);
  api.register(logRoutes);
  api.register(actionRoutes);
  api.register(rolloutRoutes);
  api.register(applyRoutes);
  api.register(execRoutes);
  api.register(aiRoutes);
  api.register(metricsRoutes);
  api.register(dashboardRoutes);

  // Protected Resource-Specific Routes
  api.register(podRoutes);
  api.register(deploymentRoutes);
  api.register(nodeRoutes);
  api.register(serviceRoutes);
  api.register(namespaceRoutes);
});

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
    console.log('🚀 Starting KubeUI Production Backend...');

    // 1. Initialize Prisma (DB Connectivity)
    const prisma = PrismaService.getInstance();
    
    // 2. Resolve Config from DB overrides
    await configService.loadFromDb();

    // 3. Run Data Migrations (JSON -> PG)
    await MigrationService.runMigrations();

    // 4. Initialize Background Workers
    await WorkerManager.init();

    // 5. Initialize Services
    await AuthService.init();
    await PluginService.init();
    
    const port = (config as any).PORT as number;
    await fastify.listen({ port, host: '0.0.0.0' });
    
    console.log(`✅ Production Server listening on port ${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

// Graceful Shutdown
const shutdown = async () => {
    console.log('🛑 Shutting down KubeUI services...');
    await WorkerManager.shutdown();
    await PrismaService.getInstance().$disconnect();
    await fastify.close();
    process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

start();
