import { createServer, type IncomingMessage } from "node:http";
import { parse } from "node:url";
import { getToken } from "next-auth/jwt";
import next from "next";
import { WebSocketServer } from "ws";
import {
  attachRealtime,
  startLeaseJanitor,
} from "./src/lib/realtime-server";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME ?? "localhost";
const port = Number(process.env.PORT ?? 3000);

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
