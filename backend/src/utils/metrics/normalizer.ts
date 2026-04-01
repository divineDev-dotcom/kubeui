import { MetricSeries, MetricPoint } from '@kubeui/shared';

/**
 * Metric Normalizer for Phase 3
 * Converts raw Prometheus JSON into curated KubeUI types
 */
export class MetricNormalizer {
  /**
   * Normalizes Prometheus response (Vector or Matrix)
   */
  public static normalize(raw: any): MetricSeries[] {
    if (!raw || !raw.data || !raw.data.result) {
      return [];
    }

    const { resultType, result } = raw.data;

    return result.map((item: any) => {
      const labels = item.metric || {};
      const name = labels.__name__ || 'unknown_metric';
      
      // Clean up internal labels
      const cleanLabels = { ...labels };
      delete cleanLabels.__name__;

      let values: MetricPoint[] = [];

      if (resultType === 'matrix') {
        // Range query results: [[timestamp, value], ...]
        values = item.values.map((v: any[]) => this.parsePoint(v));
      } else if (resultType === 'vector') {
        // Instant query results: [timestamp, value]
        values = [this.parsePoint(item.value)];
      }

      return {
        name,
        labels: cleanLabels,
        values
      };
    });
  }

  /**
   * Parses a Prometheus point [timestamp, value]
   */
  private static parsePoint(point: any[]): MetricPoint {
    const [ts, val] = point;
    return {
      timestamp: Number(ts), // Ensure number
      value: parseFloat(val)  // Ensure float
    };
  }

  /**
   * Normalizes Prometheus Alerts
   */
  public static normalizeAlerts(raw: any): any[] {
    if (!raw || !raw.data || !raw.data.alerts) {
      return [];
    }

    return raw.data.alerts.map((a: any) => ({
      name: a.labels.alertname,
      severity: a.labels.severity || 'warning',
      state: a.state,
      labels: a.labels,
      annotations: a.annotations,
      activeAt: a.activeAt
    }));
  }
}
