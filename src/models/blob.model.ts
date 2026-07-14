import { z } from "zod";

export const createBlobSchema = z.object({
  name: z.string().min(1),
  data: z.record(z.unknown()),
  key: z.string().min(1).optional(),
});

export const updateBlobSchema = z.object({
  name: z.string().min(1),
  data: z.record(z.unknown()),
});

export const patchBlobSchema = z
  .object({
    name: z.string().min(1).optional(),
    data: z.record(z.unknown()).optional(),
  })
  .refine((body) => body.name !== undefined || body.data !== undefined, {
    message: "At least one of name or data is required",
  });

export const compareJsonSchema = z.object({
  left: z.unknown(),
  right: z.unknown(),
});

export type CreateBlobInput = z.infer<typeof createBlobSchema>;
export type UpdateBlobInput = z.infer<typeof updateBlobSchema>;
export type PatchBlobInput = z.infer<typeof patchBlobSchema>;
export type CompareJsonInput = z.infer<typeof compareJsonSchema>;

export interface BlobRecord {
  id: string;
  key: string;
  name: string;
  data: Record<string, unknown>;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface BlobHistoryRecord {
  id: string;
  blobId: string;
  version: number;
  name: string;
  data: Record<string, unknown>;
  createdAt: string;
}

export interface BlobRow {
  id: string;
  key: string;
  name: string;
  data: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface BlobHistoryRow {
  id: string;
  blob_id: string;
  version: number;
  name: string;
  data: string;
  created_at: string;
}

export function rowToBlob(row: BlobRow): BlobRecord {
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    data: JSON.parse(row.data) as Record<string, unknown>,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function rowToHistory(row: BlobHistoryRow): BlobHistoryRecord {
  return {
    id: row.id,
    blobId: row.blob_id,
    version: row.version,
    name: row.name,
    data: JSON.parse(row.data) as Record<string, unknown>,
    createdAt: row.created_at,
  };
}
