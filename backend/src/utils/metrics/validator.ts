/**
 * PromQL Validator for Phase 3
 * Enforces production-grade safety rules for Prometheus queries
 */
export class MetricValidator {
  /**
   * Validates a PromQL query string for basic safety
   */
  public static validateQuery(query: string): void {
    if (!query || query.trim().length === 0) {
      throw new Error('Prometheus query cannot be empty');
    }

    // Block overly broad regex queries that could crash Prometheus
    // Examples: =~".*", =~".+", {instance=~".*"}
    const broadRegexPattern = /=~"(\.\*|\.\+)"/;
    if (broadRegexPattern.test(query)) {
      throw new Error('Broad regex queries (e.g. .* or .+) are rejected for performance safety');
    }

    // Additional safety: block common dangerous patterns if needed
    if (query.includes('{}=~') || query.includes('up{}=~')) {
       throw new Error('Invalid or dangerous selector pattern');
    }
  }

  /**
   * Validates time range for history queries
   */
  public static validateRange(start: number, end: number, maxRangeSeconds: number = 3600): void {
    if (start >= end) {
      throw new Error('Start time must be before end time');
    }

    if (end - start > maxRangeSeconds) {
       throw new Error(`Query range exceeds the maximum allowed duration of ${maxRangeSeconds / 3600}h`);
    }
  }
}
