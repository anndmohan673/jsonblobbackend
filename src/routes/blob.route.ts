import { Hono } from "hono";
import * as blobController from "../controllers/blob.controller";

type AppEnv = {
  Bindings: Env;
};

export const blobRoutes = new Hono<AppEnv>();

blobRoutes.post("/", blobController.createBlob);
blobRoutes.get("/", blobController.listBlobs);
blobRoutes.post("/compare", blobController.compareJson);
blobRoutes.get("/:id/history", blobController.getBlobHistory);
blobRoutes.get("/:id/compare", blobController.compareBlobVersions);
blobRoutes.get("/:id", blobController.getBlob);
blobRoutes.post("/:id/update", blobController.updateBlob);
blobRoutes.post("/:id/patch", blobController.patchBlob);
blobRoutes.post("/:id/delete", blobController.deleteBlob);
