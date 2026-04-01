import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse, MetricSeries } from '@kubeui/shared';
import { MetricsService, MetricError } from '../services/metrics.service.js';
import { z } from 'zod';
import { authorize } from '../middleware/security.middleware.js';

const rangeQuerySchema = z.object({
  promql: z.string().min(1),
  start: z.number().optional(),
  end: z.number().optional(),
  step: z.string().optional()
});

const metricsRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  
  /**
   * Helper to format error responses
   */
  const formatError = (err: any): ApiResponse => {
    const code = err instanceof MetricError ? err.code : 'UNKNOWN_ERROR';
    return {
      success: false,
      error: {
        code,
        message: err.message
      },
      metadata: { timestamp: new Date().toISOString() }
    };
  };

  // GET /api/clusters/:id/metrics/summary
  fastify.get('/api/clusters/:id/metrics/summary', { preHandler: [authorize('read', 'metrics')] }, async (request, reply): Promise<ApiResponse<MetricSeries[]>> => {
    const { id } = request.params as { id: string };
    
    try {
      const cpuQuery = `sum(rate(container_cpu_usage_seconds_total{container!="",container!="POD"}[5m]))`;
      const memQuery = `sum(container_memory_usage_bytes{container!="",container!="POD"})`;

      const [cpu, mem] = await Promise.all([
        MetricsService.queryInstant(id, cpuQuery),
        MetricsService.queryInstant(id, memQuery)
      ]);

      return {
        success: true,
        data: [...cpu, ...mem],
        metadata: { timestamp: new Date().toISOString() }
      };
    } catch (err: any) {
      return formatError(err);
    }
  });

  // GET /api/clusters/:id/metrics/history
  fastify.get('/api/clusters/:id/metrics/history', { preHandler: [authorize('read', 'metrics')] }, async (request, reply): Promise<ApiResponse<MetricSeries[]>> => {
    const { id } = request.params as { id: string };
    
    try {
      const end = Math.floor(Date.now() / 1000);
      const start = end - 3600; // 1 hour default
      const step = '30s'; // 30s default

      const cpuQuery = `sum(rate(container_cpu_usage_seconds_total{container!="",container!="POD"}[5m]))`;
      const memQuery = `sum(container_memory_usage_bytes{container!="",container!="POD"})`;

      const [cpu, mem] = await Promise.all([
        MetricsService.queryRange(id, cpuQuery, start, end, step),
        MetricsService.queryRange(id, memQuery, start, end, step)
      ]);

      return {
        success: true,
        data: [...cpu, ...mem],
        metadata: { timestamp: new Date().toISOString() }
      };
    } catch (err: any) {
      return formatError(err);
    }
  });

  // GET /api/clusters/:id/metrics/alerts
  fastify.get('/api/clusters/:id/metrics/alerts', { preHandler: [authorize('read', 'metrics')] }, async (request, reply): Promise<ApiResponse<any[]>> => {
    const { id } = request.params as { id: string };
    try {
      const alerts = await MetricsService.getAlerts(id);
      return { success: true, data: alerts, metadata: { timestamp: new Date().toISOString() } };
    } catch (err: any) {
      return formatError(err);
    }
  });

  // POST /api/clusters/:id/metrics/query
  fastify.post('/api/clusters/:id/metrics/query', { preHandler: [authorize('read', 'metrics')] }, async (request, reply): Promise<ApiResponse<MetricSeries[]>> => {
    const { id } = request.params as { id: string };
    
    try {
      const { promql, start, end, step } = rangeQuerySchema.parse(request.body);
      
      let data: MetricSeries[];
      
      if (start && end) {
        const stepVal = step || '30s';
        data = await MetricsService.queryRange(id, promql, start, end, stepVal);
      } else {
        data = await MetricsService.queryInstant(id, promql);
      }

      return {
        success: true,
        data: data.slice(0, 10),
        metadata: { timestamp: new Date().toISOString() }
      };
    } catch (err: any) {
      return formatError(err);
    }
  });
};

export default metricsRoutes;

export default metricsRoutes;
