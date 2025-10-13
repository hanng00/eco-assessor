import axios from "axios";
import { getPicklerAccessToken } from "../utils/secrets";
import type { components, paths } from "./pickler";

const picklerClient = axios.create({
  baseURL: "https://app.pickler.io/api/",
});

// Re-export ONLY the raw types from the generated schema
export type { components as PicklerComponents, paths as PicklerPaths } from "./pickler";

export class PicklerService {
  /**
   * Get authenticated headers for API requests
   */
  private getAuthHeaders() {
    return {
      Authorization: `Bearer ${getPicklerAccessToken()}`,
    };
  }

  /**
   * Create new products in Pickler
   */
  async createProducts(
    products: paths["/products"]["post"]["requestBody"]["content"]["application/json"]["products"]
  ): Promise<components["schemas"]["PaginatedProductQueryResultDto"]> {
    try {
      const response = await picklerClient.post<components["schemas"]["PaginatedProductQueryResultDto"]>(
        "/products",
        { products },
        { headers: this.getAuthHeaders() }
      );
      return response.data;
    } catch (err: any) {
      throw new Error(
        `Failed to create products: ${JSON.stringify(
          err?.response?.data || err?.message || err
        )}`
      );
    }
  }

  /**
   * Update existing products in Pickler
   */
  async updateProducts(
    products: paths["/products"]["put"]["requestBody"]["content"]["application/json"]["products"]
  ): Promise<components["schemas"]["PaginatedProductQueryResultDto"]> {
    try {
      const response = await picklerClient.put<components["schemas"]["PaginatedProductQueryResultDto"]>(
        "/products",
        { products },
        { headers: this.getAuthHeaders() }
      );
      return response.data;
    } catch (err: any) {
      throw new Error(
        `Failed to update products: ${JSON.stringify(
          err?.response?.data || err?.message || err
        )}`
      );
    }
  }

  /**
   * Delete products by IDs
   */
  async deleteProducts(productIds: string[]): Promise<string[]> {
    try {
      const response = await picklerClient.delete<string[]>("/products", {
        data: { ids: productIds },
        headers: this.getAuthHeaders(),
      });
      return response.data;
    } catch (err: any) {
      throw new Error(
        `Failed to delete products: ${JSON.stringify(
          err?.response?.data || err?.message || err
        )}`
      );
    }
  }

  /**
   * Find products by IDs
   */
  async findProductsByIds(
    productIds: string[],
    currency?: "EUR" | "USD" | "GBP" | "NZD" | "AUD" | "SGD" | "HKD"
  ): Promise<components["schemas"]["PaginatedProductQueryResultDto"]> {
    try {
      const response = await picklerClient.post<components["schemas"]["PaginatedProductQueryResultDto"]>(
        "/products/ids",
        { ids: productIds },
        {
          headers: this.getAuthHeaders(),
          params: currency ? { currency } : undefined,
        }
      );
      return response.data;
    } catch (err: any) {
      throw new Error(
        `Failed to find products: ${JSON.stringify(
          err?.response?.data || err?.message || err
        )}`
      );
    }
  }

  /**
   * Get IDEMAT list for production methods and transport methods
   */
  async getIdematList(): Promise<components["schemas"]["IdematListResultDto"]> {
    try {
      const response = await picklerClient.get<components["schemas"]["IdematListResultDto"]>("/idemat/list", {
        headers: this.getAuthHeaders(),
      });
      return response.data;
    } catch (err: any) {
      throw new Error(
        `Failed to get IDEMAT list: ${JSON.stringify(
          err?.response?.data || err?.message || err
        )}`
      );
    }
  }
}
