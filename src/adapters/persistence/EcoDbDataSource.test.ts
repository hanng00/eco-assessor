import { S3Client } from "@aws-sdk/client-s3";
import { describe, expect, it, vi } from "vitest";
import { EcoDb } from "../PicklerEcoDbProvider.schema";
import { FileEcoDbDataSource, InMemoryEcoDbDataSource, S3EcoDbDataSource } from "./EcoDbDataSource";

describe("EcoDbDataSource implementations", () => {
  const mockEcoDb: EcoDb = {
    ecoDbEntities: [{
      _id: "1",
      type: "material",
      ecoDbId: "TEST.001",
      displayName: "Test Material",
      value: 1,
      unit: "kg",
      createdOn: "2024-01-01",
      updatedOn: "2024-01-01",
      version: "1.0.0",
      ecoCostCarbonFootprint: 1.5,
      ecoCostEcoSystems: 0.5,
      ecoCostHumanHealth: 0.8,
      ecoCostResourceScarcity: 0.2
    }],
    ecoDbTransportCategories: [],
    ecoDbProductCategories: [],
    ecoDbProductIndustries: [],
    ecoDbDefaultProductionMethods: [],
    ecoDbEOLMixEntities: [],
    ecoDbLocations: []
  };

  describe("InMemoryEcoDbDataSource", () => {
    it("loads data from memory", async () => {
      const dataSource = new InMemoryEcoDbDataSource(mockEcoDb);
      const result = await dataSource.load();
      
      expect(result).toEqual(mockEcoDb);
      expect(result.ecoDbEntities).toHaveLength(1);
      expect(result.ecoDbEntities[0].ecoDbId).toBe("TEST.001");
    });
  });

  describe("S3EcoDbDataSource", () => {
    it("loads data from S3", async () => {
      const mockS3Client = {
        send: vi.fn().mockResolvedValue({
          Body: {
            transformToString: vi.fn().mockResolvedValue(JSON.stringify(mockEcoDb))
          }
        })
      } as unknown as S3Client;

      const dataSource = new S3EcoDbDataSource(mockS3Client, "test-bucket", "test-key");
      const result = await dataSource.load();
      
      expect(result).toEqual(mockEcoDb);
      expect(mockS3Client.send).toHaveBeenCalled();
    });

    it("throws error for empty S3 object", async () => {
      const mockS3Client = {
        send: vi.fn().mockResolvedValue({
          Body: {
            transformToString: vi.fn().mockResolvedValue("")
          }
        })
      } as unknown as S3Client;

      const dataSource = new S3EcoDbDataSource(mockS3Client, "test-bucket", "test-key");
      
      await expect(dataSource.load()).rejects.toThrow("Empty S3 object: s3://test-bucket/test-key");
    });
  });

  describe("FileEcoDbDataSource", () => {
    it("loads data from file system", async () => {
      // Create a temporary file for testing
      const tempFile = "/tmp/test-ecodb.json";
      const fs = await import("fs/promises");
      await fs.writeFile(tempFile, JSON.stringify(mockEcoDb));

      try {
        const dataSource = new FileEcoDbDataSource(tempFile);
        const result = await dataSource.load();
        
        expect(result).toEqual(mockEcoDb);
        expect(result.ecoDbEntities).toHaveLength(1);
        expect(result.ecoDbEntities[0].ecoDbId).toBe("TEST.001");
      } finally {
        // Clean up
        await fs.unlink(tempFile);
      }
    });
  });
});
