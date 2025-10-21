import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import fs from "fs/promises";
import { EcoDb, EcoDbSchema } from "../PicklerEcoDbProvider.schema";

export interface EcoDbDataSource {
  load(): Promise<EcoDb>;
}

export class S3EcoDbDataSource implements EcoDbDataSource {
  constructor(
    private s3Client: S3Client,
    private bucket: string,
    private key: string
  ) {}

  async load(): Promise<EcoDb> {
    const response = await this.s3Client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: this.key,
      })
    );

    const content = await response.Body?.transformToString();
    if (!content) {
      throw new Error(`Empty S3 object: s3://${this.bucket}/${this.key}`);
    }

    return EcoDbSchema.parse(JSON.parse(content));
  }
}

export class FileEcoDbDataSource implements EcoDbDataSource {
  constructor(private filePath: string) {}

  async load(): Promise<EcoDb> {
    const file = await fs.readFile(this.filePath, "utf8");
    return EcoDbSchema.parse(JSON.parse(file));
  }
}

export class InMemoryEcoDbDataSource implements EcoDbDataSource {
  constructor(private ecoDb: EcoDb) {}

  async load(): Promise<EcoDb> {
    return this.ecoDb;
  }
}
