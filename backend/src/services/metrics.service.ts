import axios from 'axios';
import { MetricSeries, Cluster } from '@kubeui/shared';
import { ClusterRegistry } from './k8s/registry.js';
import { MetricValidator } from '../utils/metrics/validator.js';
import { MetricNormalizer } from '../utils/metrics/normalizer.js';
import { MetricCache } from '../utils/metrics/cache.js';

/**
 * Metrics Service for Phase 3
 * Hardened service for Prometheus queries with multi-cluster support
 */
export class MetricsService {
  private static TIMEOUT = 10000;

  /**
   * Executes an instant query (summary/stats)
   */
  public static async queryInstant(clusterId: string, query: string): Promise<MetricSeries[]> {
    MetricValidator.validateQuery(query);
    
    const key = MetricCache.generateKey(clusterId, query);
    const cached = MetricCache.get(key);
    if (cached) return MetricNormalizer.normalize(cached);

    const inFlight = MetricCache.getInFlight(key);
    if (inFlight) return MetricNormalizer.normalize(await inFlight);

    const promise = this.execute(clusterId, '/api/v1/query', { query });
    MetricCache.setInFlight(key, promise);

    const raw = await promise;
    MetricCache.set(key, raw);
    
    return MetricNormalizer.normalize(raw);
  }

  /**
   * Executes a range query (history/trends)
   */
  public static async queryRange(
    clusterId: string, 
    query: string, 
    start: number, 
    end: number, 
    step: string = '30s'
  ): Promise<MetricSeries[]> {
    MetricValidator.validateQuery(query);
    MetricValidator.validateRange(start, end);

    const key = MetricCache.generateKey(clusterId, query, start, end, step);
    const cached = MetricCache.get(key);
    if (cached) return MetricNormalizer.normalize(cached);

    const inFlight = MetricCache.getInFlight(key);
    if (inFlight) return MetricNormalizer.normalize(await inFlight);

    const promise = this.execute(clusterId, '/api/v1/query_range', { query, start, end, step });
    MetricCache.setInFlight(key, promise);

    const raw = await promise;
    MetricCache.set(key, raw);

    return MetricNormalizer.normalize(raw);
  }

  /**
   * Fetches alerts from Prometheus
   */
  public static async getAlerts(clusterId: string): Promise<any[]> {
    const raw = await this.execute(clusterId, '/api/v1/alerts');
    return MetricNormalizer.normalizeAlerts(raw);
  }

  /**
   * Internal Axios execution logic
   */
  private static async execute(clusterId: string, endpoint: string, params: any = {}): Promise<any> {
    const registry = await ClusterRegistry.getInstance();
    const cluster = await registry.get(clusterId);

    if (!cluster?.prometheusUrl) {
      throw new Error(`Prometheus URL not configured for cluster ${clusterId}. Please check cluster settings.`);
    }

    const headers: Record<string, string> = {
      'Accept': 'application/json'
    };

    if (cluster.prometheusAuth) {
      headers['Authorization'] = cluster.prometheusAuth;
    }

    try {
      const response = await axios.get(`${cluster.prometheusUrl}${endpoint}`, {
        params,
        headers,
        timeout: this.TIMEOUT
      });

      if (response.data?.status !== 'success') {
        throw new Error(response.data?.error || 'Prometheus query failed');
      }

      return response.data;
    } catch (error: any) {
      const message = error.response?.data?.error || error.message;
      throw new MetricError(message, 'PROM_QUERY_ERROR');
    }
  }
}

/**
 * Custom Error for Prometheus Queries
 */
export class MetricError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'MetricError';
  }
}
