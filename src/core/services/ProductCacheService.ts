import crypto from "crypto";
import { CacheRepository } from "../ports/Cache.repository";

/**
 * Service for checking if a product has changed since last processing
 * Uses content hashing to detect changes
 */
export class ProductCacheService {
  constructor(private readonly cacheRepo: CacheRepository) {}

  /**
   * Compute a stable hash of the product data
   * Only includes fields that affect eco score computation
   */
  computeHash(data: object): string {
    // Sort keys for stable hashing
    const sortedData = this.sortObject(data);
    const json = JSON.stringify(sortedData);
    return crypto.createHash("sha256").update(json).digest("hex");
  }

  /**
   * Check if product has been processed before with same content
   * Returns true if cached (skip processing), false if new/changed
   */
  async isProcessed(productSku: string, data: object): Promise<boolean> {
    const hash = this.computeHash(data);
    const cacheKey = this.getCacheKey(productSku, hash);
    return this.cacheRepo.exists(cacheKey);
  }

  /**
   * Mark a product as processed
   */
  async markAsProcessed(
    productSku: string,
    data: object,
    ttlSeconds?: number
  ): Promise<void> {
    const hash = this.computeHash(data);
    const cacheKey = this.getCacheKey(productSku, hash);
    await this.cacheRepo.set(
      cacheKey,
      { processedAt: new Date().toISOString() },
      ttlSeconds
    );
  }

  /**
   * Invalidate cache for a product (force reprocessing)
   */
  async invalidate(productSku: string, data: object): Promise<void> {
    const hash = this.computeHash(data);
    const cacheKey = this.getCacheKey(productSku, hash);
    await this.cacheRepo.delete(cacheKey);
  }

  /**
   * Generate cache key from product SKU and content hash
   */
  private getCacheKey(productSku: string, hash: string): string {
    return `CACHE#${productSku}#${hash}`;
  }

  /**
   * Sort object keys recursively for stable hashing
   */
  private sortObject(obj: any): any {
    if (obj === null || typeof obj !== "object") {
      return obj;
    }

    if (Array.isArray(obj)) {
      return obj.map((item) => this.sortObject(item));
    }

    const sorted: Record<string, any> = {};
    Object.keys(obj)
      .sort()
      .forEach((key) => {
        sorted[key] = this.sortObject(obj[key]);
      });

    return sorted;
  }
}
