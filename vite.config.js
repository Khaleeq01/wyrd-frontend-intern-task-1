import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, "data");

function createDataMiddleware() {
  return (req, res, next) => {
    const reqPath = (req.url || "").split("?")[0];
    const match = reqPath.match(/(?:^|\/)data\/([^/]+)$/);
    if (!match) return next();

    const fileName = path.basename(match[1]);
    const filePath = path.join(dataDir, fileName);
    if (!filePath.startsWith(dataDir) || !fs.existsSync(filePath)) {
      return next();
    }

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    fs.createReadStream(filePath).pipe(res);
  };
}

function studioDataPlugin() {
  return {
    name: "studio-data-plugin",
    configureServer(server) {
      server.middlewares.use(createDataMiddleware());
    },
    configurePreviewServer(server) {
      server.middlewares.use(createDataMiddleware());
    },
    writeBundle(options) {
      const outDir = options.dir ? path.resolve(options.dir) : path.resolve(__dirname, "dist");
      const targetDataDir = path.join(outDir, "data");
      fs.mkdirSync(targetDataDir, { recursive: true });
      for (const entry of fs.readdirSync(dataDir, { withFileTypes: true })) {
        if (entry.isFile()) {
          fs.copyFileSync(path.join(dataDir, entry.name), path.join(targetDataDir, entry.name));
        }
      }
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), studioDataPlugin()],
  test: {
    environment: "node",
  },
});
