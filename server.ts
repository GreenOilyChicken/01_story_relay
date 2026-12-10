import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import { join, sep } from "node:path";
import { parse } from "node:url";
import { getToken } from "next-auth/jwt";
import { WebSocketServer } from "ws";
import {
  attachRealtime,
  startLeaseJanitor,
} from "./src/lib/realtime-server";

const isBuilt = __dirname.endsWith(`${sep}dist`);

if (isBuilt) {
  const env = process.env as Record<string, string | undefined>;
  env.NODE_ENV = "production";
  process.chdir(__dirname);
  const required = JSON.parse(
    readFileSync(join(__dirname, ".next", "required-server-files.json"), "utf8"),
  ) as { config: unknown };
  env.__NEXT_PRIVATE_STANDALONE_CONFIG = JSON.stringify(required.config);
}

const dev = process.env.NODE_ENV !== "production" && !isBuilt;
const hostname = process.env.HOSTNAME ?? "localhost";
const port = Number(process.env.PORT ?? 3000);

const next = require("next") as typeof import("next").default;
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

async function readUserId(req: IncomingMessage): Promise<number | null> {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;

  const request = new Request(
    `http://${req.headers.host ?? "localhost"}${req.url ?? ""}`,
    { headers: { cookie: req.headers.cookie ?? "" } },
  );
  const token = await getToken({ req: request, secret });
  return token?.sub ? Number(token.sub) : null;
}

async function main() {
  await app.prepare();
  startLeaseJanitor();

  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url ?? "", true);
    void handle(req, res, parsedUrl);
  });

  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", async (req, socket, head) => {
    const { pathname, query } = parse(req.url ?? "", true);
    if (pathname !== "/ws") {
      socket.destroy();
      return;
    }

    const slug = String(query.room ?? "");
    if (!slug || !/^[a-z0-9-]+$/i.test(slug)) {
      socket.destroy();
      return;
    }

    const userId = await readUserId(req);
    wss.handleUpgrade(req, socket, head, (ws) => {
      void attachRealtime(ws, slug, userId).catch(() => {
        ws.close(4500, "internal error");
      });
    });
  });

  server.listen(port, hostname, () => {
    console.log(`> 接力写已启动：http://${hostname}:${port}`);
  });
}

void main();
