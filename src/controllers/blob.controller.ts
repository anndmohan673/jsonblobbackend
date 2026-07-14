import type { Context } from "hono";
import {
  compareJsonSchema,
  createBlobSchema,
  patchBlobSchema,
  updateBlobSchema,
} from "../models/blob.model";
import { BlobService } from "../services/blob.service";
import { badRequest } from "../middleware/error";
import type { ZodSchema } from "zod";

type AppEnv = {
  Bindings: Env;
};

function service(c: Context<AppEnv>): BlobService {
  return new BlobService(c.env.DB);
}

function parseBody<T>(schema: ZodSchema<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw badRequest(result.error.errors.map((e) => e.message).join("; "));
  }
  return result.data;
}

function blobId(c: Context<AppEnv>): string {
  const id = c.req.param("id");
  if (!id) {
    throw badRequest("Missing blob id");
  }
  return id;
}

export async function createBlob(c: Context<AppEnv>) {
  const body = parseBody(createBlobSchema, await c.req.json());
  const blob = await service(c).createBlob(body);
  return c.json(
    { id: blob.id, key: blob.key, version: blob.version },
    201,
  );
}

export async function listBlobs(c: Context<AppEnv>) {
  const blobs = await service(c).listBlobs();
  return c.json(blobs);
}

export async function getBlob(c: Context<AppEnv>) {
  const blob = await service(c).getBlob(blobId(c));
  return c.json(blob);
}

export async function updateBlob(c: Context<AppEnv>) {
  const body = parseBody(updateBlobSchema, await c.req.json());
  const blob = await service(c).updateBlob(blobId(c), body);
  return c.json(blob);
}

export async function patchBlob(c: Context<AppEnv>) {
  const body = parseBody(patchBlobSchema, await c.req.json());
  const blob = await service(c).patchBlob(blobId(c), body);
  return c.json(blob);
}

export async function deleteBlob(c: Context<AppEnv>) {
  await service(c).deleteBlob(blobId(c));
  return c.body(null, 204);
}

export async function getBlobHistory(c: Context<AppEnv>) {
  const history = await service(c).getHistory(blobId(c));
  return c.json(history);
}

export async function compareJson(c: Context<AppEnv>) {
  const body = parseBody(compareJsonSchema, await c.req.json());
  const result = service(c).compareJson(body.left, body.right);
  return c.json({
    left: body.left,
    right: body.right,
    ...result,
  });
}

export async function compareBlobVersions(c: Context<AppEnv>) {
  const from = Number(c.req.query("from"));
  const to = Number(c.req.query("to"));

  if (!Number.isFinite(from) || !Number.isFinite(to)) {
    throw badRequest("Query params from and to are required (version numbers)");
  }

  const result = await service(c).compareVersions(blobId(c), from, to);
  return c.json(result);
}
