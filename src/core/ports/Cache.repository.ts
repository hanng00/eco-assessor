/**
 * Repository for caching computation results
 * Used to avoid reprocessing unchanged products
 */
export interface CacheRepository {
  /**
   * Check if a cache entry exists for the given key
   */
  exists(key: string): Promise<boolean>;

  /**
   * Set a cache entry
   */
  set(key: string, value: any, ttlSeconds?: number): Promise<void>;

  /**
   * Get a cache entry
   */
  get<T>(key: string): Promise<T | null>;

  /**
   * Delete a cache entry
   */
  delete(key: string): Promise<void>;
}

