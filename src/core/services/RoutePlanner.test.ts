import { beforeEach, describe, expect, it, vi } from "vitest";
import { RoutePlanner } from "./RoutePlanner";

describe("RoutePlanner", () => {
  describe("geocoding and distance calculation", () => {
    let planner: RoutePlanner;

    beforeEach(() => {
      planner = new RoutePlanner();

      // Mock the private getGeocodeLocation method to avoid AWS credentials in tests
      const mockGetGeocodeLocation = vi
        .fn()
        .mockImplementation(
          async (location: { country: string; region?: string }) => {
            const mockCoords: Record<string, { lat: number; lng: number }> = {
              sweden: { lat: 59.3, lng: 18.1 },
              china: { lat: 31.2, lng: 121.5 },
              norway: { lat: 59.9, lng: 10.8 },
              unknowncountry: { lat: 50.0, lng: 10.0 },
            };
            const key = location.country.toLowerCase();
            return mockCoords[key] || { lat: 50.0, lng: 10.0 };
          }
        );
      (planner as any).getGeocodeLocation = mockGetGeocodeLocation;
    });

    it("calculates air distance between Sweden and China", async () => {
      const distance = await planner.calculateDistanceKm(
        { country: "Sweden" },
        { country: "China" },
        "plane_intercontinental"
      );
      // Approximate great-circle distance between Stockholm and Shanghai
      expect(distance).toBeGreaterThan(7000);
      expect(distance).toBeLessThan(8000);
    });

    it("calculates truck distance with road factor fallback", async () => {
      const distance = await planner.calculateDistanceKm(
        { country: "Sweden" },
        { country: "Norway" },
        "truck_diesel"
      );
      // Should use haversine * 1.3 for road factor (no API key, so falls back)
      expect(distance).toBeGreaterThan(200);
      expect(distance).toBeLessThan(600);
    });

    it("handles different locations correctly", async () => {
      const distance = await planner.calculateDistanceKm(
        { country: "UnknownCountry" },
        { country: "Sweden" },
        "plane_intercontinental"
      );
      // Should return some distance between fallback and Sweden
      expect(distance).toBeGreaterThan(1000);
    });
  });
});

