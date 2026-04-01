/**
 * Metric Cache for Phase 3
 * Implements 10s TTL and request deduplication (thundering herd protection)
 */
export class MetricCache {
  private static cache = new Map<string, { data: any; expiry: number }>();
  private static inFlight = new Map<string, Promise<any>>();

  /**
   * Generates a unique cache key
   */
  public static generateKey(clusterId: string, query: string, start?: number, end?: number, step?: string): string {
    return `${clusterId}:${query}:${start || 'now'}:${end || 'now'}:${step || 'none'}`;
  }

  /**
   * Gets data from cache if valid
   */
  public static get(key: string): any | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    
    if (Date.now() > entry.expiry) {
      this.cache.delete(key);
      return null;
    }
    
    return entry.data;
  }

  /**
   * Sets data in cache with 10s TTL
   */
  public static set(key: string, data: any, ttlMs: number = 10000): void {
    this.cache.set(key, {
      data,
      expiry: Date.now() + ttlMs
    });
  }

  /**
   * Returns an in-flight promise if one exists for the key
   */
  public static getInFlight(key: string): Promise<any> | null {
    return this.inFlight.get(key) || null;
  }

  /**
   * Track an in-flight promise
   */
  public static setInFlight(key: string, promise: Promise<any>): void {
    this.inFlight.set(key, promise);
    
    // Auto-remove once promise resolves or rejects
    promise.finally(() => {
       this.inFlight.delete(key);
    });
  }
}
