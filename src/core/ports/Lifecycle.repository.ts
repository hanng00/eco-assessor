import { ProductLifecycle } from "../domain/ProductLifecycle";

/**
 * Repository for persisting ProductLifecycle
 */
export interface LifecycleRepository {
  /**
   * Save a product lifecycle
   */
  save(lifecycle: ProductLifecycle): Promise<void>;

  /**
   * Get the latest lifecycle for a product
   */
  getLatest(productSku: string): Promise<ProductLifecycle | null>;

  /**
   * List all versions of a lifecycle
   */
  listVersions(productSku: string): Promise<Array<{ version: number; createdAt: string }>>;
}

