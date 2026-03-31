export class QuickCache<T> {
  private cache = new Map<string, { data: T; expires: number }>();
  private readonly ttl: number;

  constructor(ttlMs: number = 5000) {
    this.ttl = ttlMs;
  }

  public get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expires) {
      this.cache.delete(key);
      return null;
    }
    return entry.data;
  }

  public set(key: string, data: T): void {
    this.cache.set(key, {
      data,
      expires: Date.now() + this.ttl,
    });
  }

  public clear(): void {
    this.cache.clear();
  }
}
