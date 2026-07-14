import { Hono } from "hono";
import { cors } from "hono/cors";
import { blobRoutes } from "./routes/blob.route";
import { AppError } from "./middleware/error";

type AppEnv = {
  Bindings: Env;
};

const app = new Hono<AppEnv>();

app.use(
  "*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "OPTIONS", "HEAD"],
  }),
);

app.get("/health", (c) => c.json({ ok: true }));

app.route("/blobs", blobRoutes);

app.onError((err, c) => {
  if (err instanceof AppError) {
    return c.json({ error: err.message }, err.status as 400 | 404 | 409);
  }

  if (err instanceof SyntaxError) {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  console.error(err);
  return c.json({ error: "Internal server error" }, 500);
});

app.notFound((c) => c.json({ error: "Not found" }, 404));

export default app;
