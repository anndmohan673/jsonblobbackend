import type {
  BlobHistoryRecord,
  BlobRecord,
  BlobRow,
  BlobHistoryRow,
  CreateBlobInput,
  PatchBlobInput,
  UpdateBlobInput,
} from "../models/blob.model";
import { rowToBlob, rowToHistory } from "../models/blob.model";
import { badRequest, conflict, notFound } from "../middleware/error";
import { deepMerge, generateId, nowIso, slugify } from "../utils/id";
import { diffJson, type JsonDiffResult } from "../utils/json-diff";

export class BlobService {
  constructor(private readonly db: D1Database) {}

  async createBlob(input: CreateBlobInput): Promise<BlobRecord> {
    const id = generateId();
    const key = await this.resolveUniqueKey(input.key ?? slugify(input.name));
    const now = nowIso();
    const dataJson = JSON.stringify(input.data);

    await this.db.batch([
      this.db
        .prepare(
          `INSERT INTO blobs (id, key, name, data, version, created_at, updated_at)
           VALUES (?, ?, ?, ?, 1, ?, ?)`,
        )
        .bind(id, key, input.name, dataJson, now, now),
      this.db
        .prepare(
          `INSERT INTO blob_history (id, blob_id, version, name, data, created_at)
           VALUES (?, ?, 1, ?, ?, ?)`,
        )
        .bind(generateId(), id, input.name, dataJson, now),
    ]);

    return {
      id,
      key,
      name: input.name,
      data: input.data,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
  }

  async getBlob(id: string): Promise<BlobRecord> {
    const row = await this.db
      .prepare(`SELECT * FROM blobs WHERE id = ?`)
      .bind(id)
      .first<BlobRow>();

    if (!row) {
      throw notFound();
    }

    return rowToBlob(row);
  }

  async listBlobs(): Promise<BlobRecord[]> {
    const result = await this.db
      .prepare(`SELECT * FROM blobs ORDER BY created_at DESC`)
      .all<BlobRow>();

    return (result.results ?? []).map(rowToBlob);
  }

  async updateBlob(id: string, input: UpdateBlobInput): Promise<BlobRecord> {
    const existing = await this.getBlob(id);
    const version = existing.version + 1;
    const now = nowIso();
    const dataJson = JSON.stringify(input.data);

    await this.db.batch([
      this.db
        .prepare(
          `UPDATE blobs SET name = ?, data = ?, version = ?, updated_at = ? WHERE id = ?`,
        )
        .bind(input.name, dataJson, version, now, id),
      this.db
        .prepare(
          `INSERT INTO blob_history (id, blob_id, version, name, data, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(generateId(), id, version, input.name, dataJson, now),
    ]);

    return {
      ...existing,
      name: input.name,
      data: input.data,
      version,
      updatedAt: now,
    };
  }

  async patchBlob(id: string, input: PatchBlobInput): Promise<BlobRecord> {
    const existing = await this.getBlob(id);
    const name = input.name ?? existing.name;
    const data = input.data
      ? deepMerge(existing.data, input.data)
      : existing.data;
    const version = existing.version + 1;
    const now = nowIso();
    const dataJson = JSON.stringify(data);

    await this.db.batch([
      this.db
        .prepare(
          `UPDATE blobs SET name = ?, data = ?, version = ?, updated_at = ? WHERE id = ?`,
        )
        .bind(name, dataJson, version, now, id),
      this.db
        .prepare(
          `INSERT INTO blob_history (id, blob_id, version, name, data, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(generateId(), id, version, name, dataJson, now),
    ]);

    return {
      ...existing,
      name,
      data,
      version,
      updatedAt: now,
    };
  }

  async deleteBlob(id: string): Promise<void> {
    const result = await this.db
      .prepare(`DELETE FROM blobs WHERE id = ?`)
      .bind(id)
      .run();

    if (!result.meta.changes) {
      throw notFound();
    }
  }

  async getHistory(id: string): Promise<BlobHistoryRecord[]> {
    await this.getBlob(id);

    const result = await this.db
      .prepare(
        `SELECT * FROM blob_history WHERE blob_id = ? ORDER BY version ASC`,
      )
      .bind(id)
      .all<BlobHistoryRow>();

    return (result.results ?? []).map(rowToHistory);
  }

  compareJson(left: unknown, right: unknown): JsonDiffResult {
    return diffJson(left, right);
  }

  async compareVersions(
    id: string,
    fromVersion: number,
    toVersion: number,
  ): Promise<{
    blobId: string;
    fromVersion: number;
    toVersion: number;
    fromName: string;
    toName: string;
    left: Record<string, unknown>;
    right: Record<string, unknown>;
    equal: boolean;
    changes: JsonDiffResult["changes"];
  }> {
    if (
      !Number.isInteger(fromVersion) ||
      !Number.isInteger(toVersion) ||
      fromVersion < 1 ||
      toVersion < 1
    ) {
      throw badRequest("from and to must be positive integers");
    }

    await this.getBlob(id);

    const rows = await this.db
      .prepare(
        `SELECT * FROM blob_history
         WHERE blob_id = ? AND version IN (?, ?)
         ORDER BY version ASC`,
      )
      .bind(id, fromVersion, toVersion)
      .all<BlobHistoryRow>();

    const history = (rows.results ?? []).map(rowToHistory);
    const leftEntry = history.find((h) => h.version === fromVersion);
    const rightEntry = history.find((h) => h.version === toVersion);

    if (!leftEntry) {
      throw notFound(`Version ${fromVersion} not found for blob`);
    }
    if (!rightEntry) {
      throw notFound(`Version ${toVersion} not found for blob`);
    }

    const diff = diffJson(leftEntry.data, rightEntry.data);

    return {
      blobId: id,
      fromVersion,
      toVersion,
      fromName: leftEntry.name,
      toName: rightEntry.name,
      left: leftEntry.data,
      right: rightEntry.data,
      equal: diff.equal,
      changes: diff.changes,
    };
  }

  private async resolveUniqueKey(baseKey: string): Promise<string> {
    let key = baseKey;
    for (let attempt = 0; attempt < 8; attempt++) {
      const existing = await this.db
        .prepare(`SELECT id FROM blobs WHERE key = ?`)
        .bind(key)
        .first();

      if (!existing) {
        return key;
      }

      key = `${baseKey}-${generateId(2)}`;
    }

    throw conflict(`Unable to allocate unique key for "${baseKey}"`);
  }
}
