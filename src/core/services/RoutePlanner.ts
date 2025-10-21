import { withRetries } from "@/utils/retry";
import { bedrock } from "@ai-sdk/amazon-bedrock";
import { generateObject } from "ai";
import { z } from "zod";

/**
 * Minimal routing utility for distance calculations.
 * Uses OpenRouteService for road distances (trucks), haversine for air travel.
 * Uses LLM for geocoding location names to coordinates.
 */
export class RoutePlanner {
  private openRouteServiceApiKey: string | undefined;
  private geocodeCache: Map<string, { lat: number; lng: number }> = new Map();

  constructor(openRouteServiceApiKey?: string) {
    this.openRouteServiceApiKey = openRouteServiceApiKey;
  }

  /**
   * Calculate distance between two locations.
   * - For trucks: uses OpenRouteService API for road distance
   * - For planes: uses haversine formula for great-circle distance
   */
  async calculateDistanceKm(
    from: { country: string; region?: string },
    to: { country: string; region?: string },
    mode: "truck_diesel" | "plane_intercontinental" | "plane_continental"
  ): Promise<number | null> {
    if (mode === "truck_diesel" && this.openRouteServiceApiKey) {
      try {
        return await this.getRoadDistance(from, to);
      } catch (error) {
        console.warn(
          `OpenRouteService failed, falling back to haversine: ${error}`
        );
        // Fallback to haversine with road factor
        const coords1 = await this.getGeocodeLocation(from);
        const coords2 = await this.getGeocodeLocation(to);
        return this.haversineDistance(coords1, coords2) * 1.3; // ~30% detour factor for roads
      }
    }

    // For planes or when no API key, use haversine
    const coords1 = await this.getGeocodeLocation(from);
    const coords2 = await this.getGeocodeLocation(to);
    return this.haversineDistance(coords1, coords2);
  }

  /**
   * Get road distance using OpenRouteService API
   */
  private async getRoadDistance(
    from: { country: string; region?: string },
    to: { country: string; region?: string }
  ): Promise<number> {
    const fromCoords = await this.getGeocodeLocation(from);
    const toCoords = await this.getGeocodeLocation(to);

    const url = "https://api.openrouteservice.org/v2/directions/driving-hgv";
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: this.openRouteServiceApiKey!,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        coordinates: [
          [fromCoords.lng, fromCoords.lat],
          [toCoords.lng, toCoords.lat],
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenRouteService API error: ${response.status}`);
    }

    const data = (await response.json()) as {
      routes: Array<{ summary: { distance: number } }>;
    };
    const distanceMeters = data.routes[0].summary.distance;
    return distanceMeters / 1000; // Convert to km
  }

  private haversineDistance(
    coord1: { lat: number; lng: number },
    coord2: { lat: number; lng: number }
  ): number {
    const R = 6371; // Earth radius in km
    const dLat = this.toRad(coord2.lat - coord1.lat);
    const dLon = this.toRad(coord2.lng - coord1.lng);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(coord1.lat)) *
        Math.cos(this.toRad(coord2.lat)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRad(degrees: number): number {
    return (degrees * Math.PI) / 180;
  }

  /**
   * Geocode location using LLM.
   * Returns approximate coordinates for the main city/economic center of the location.
   * Results are cached to avoid repeated LLM calls.
   */
  private async getGeocodeLocation(location: {
    country: string;
    region?: string;
  }): Promise<{ lat: number; lng: number }> {
    const cacheKey = `${location.country}|${location.region || ""}`;

    // Check cache first
    if (this.geocodeCache.has(cacheKey)) {
      return this.geocodeCache.get(cacheKey)!;
    }

    const locationStr = location.region
      ? `${location.region}, ${location.country}`
      : location.country;

    try {
      const schema = z.object({
        latitude: z
          .number()
          .min(-90)
          .max(90)
          .describe("Latitude of the main city or economic center"),
        longitude: z
          .number()
          .min(-180)
          .max(180)
          .describe("Longitude of the main city or economic center"),
      });

      const generateObjectArgs = {
        model: bedrock("openai.gpt-oss-120b-1:0"),
        temperature: 0,
        mode: "json" as const,
        streaming: false as const,
        schema,
        messages: [
          {
            role: "user" as const,
            content: `What are the approximate latitude and longitude coordinates for "${locationStr}"? 
            
            Provide coordinates for the main city or economic/logistics center of this location. 
            For countries without a region specified, use the capital or main logistics hub.
            
            Examples:
            - "Sweden" → Stockholm (59.3, 18.1)
            - "Munich, Germany" → Munich (48.1, 11.6)
            - "China" → Shanghai (31.2, 121.5)`,
          },
        ],
      };
      const result = await withRetries(
        () => generateObject(generateObjectArgs),
        5
      );

      const coords = {
        lat: result.object.latitude,
        lng: result.object.longitude,
      };

      // Cache the result
      this.geocodeCache.set(cacheKey, coords);

      return coords;
    } catch (error) {
      console.warn(
        `LLM geocoding failed for ${locationStr}, using Europe fallback: ${error}`
      );
      // Fallback to central Europe if LLM fails
      return { lat: 50.0, lng: 10.0 };
    }
  }
}
