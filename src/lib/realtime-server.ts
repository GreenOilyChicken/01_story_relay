import type { WebSocket } from "ws";
import {
  claimLease,
  expireLeases,
  getRoomSlugById,
  getRoomState,
  releaseLease,
  submitSentence,
} from "@/lib/lease";
import { canAccessPrivateRoom, getRoomBySlug } from "@/lib/rooms";
import type { ClientMessage, ServerMessage } from "@/lib/realtime-types";

const clients = new Map<string, Set<WebSocket>>();

const errors: Record<string, string> = {
  unauthorized: "请先登录",
  not_found: "房间不存在",
  finished: "这个故事已经封笔",
  cooldown: "句位冷却中，请稍后再抢",
  locked: "这一句有人正在写",
  invalid_content: "每次只能写 1 到 10 个字",
  sensitive_content: "这句话触发了敏感词，换一个说法",
  invalid_token: "句位已经失效，请重新抢句",
  forbidden: "操作失败",
};

function send(ws: WebSocket, message: ServerMessage) {
  if (ws.readyState === 1) ws.send(JSON.stringify(message));
}

function broadcast(slug: string, message: ServerMessage) {
  const set = clients.get(slug);
  if (!set) return;
  for (const ws of set) send(ws, message);
}

function sendError(ws: WebSocket, code: string) {
  send(ws, {
    type: "error",
    payload: { code, message: errors[code] ?? "操作失败" },
  });
}

export async function attachRealtime(
  ws: WebSocket,
  slug: string,
  userId: number | null,
) {
  const room = await getRoomBySlug(slug);
  if (!room) {
    sendError(ws, "not_found");
    ws.close(4404, "room not found");
    return;
  }

  const allowed = await canAccessPrivateRoom(room, userId, null);
  if (!allowed) {
    sendError(ws, "unauthorized");
    ws.close(4401, "invite required");
    return;
  }

  const set = clients.get(slug) ?? new Set<WebSocket>();
  set.add(ws);
  clients.set(slug, set);

  const initial = await getRoomState(slug);
  if (initial) send(ws, { type: "state", payload: initial });
  if (initial?.lock?.holderId === userId && room.lockToken) {
    send(ws, {
      type: "claimed",
      payload: {
        token: room.lockToken,
        expiresAt: initial.lock.expiresAt,
      },
    });
  }

  ws.on("message", async (raw) => {
    let message: ClientMessage;
    try {
      message = JSON.parse(raw.toString()) as ClientMessage;
    } catch {
      sendError(ws, "forbidden");
      return;
    }

    if (message.type === "claim") {
      if (!userId) {
        sendError(ws, "unauthorized");
        return;
      }
      const result = await claimLease(slug, userId);
      if (!result.ok) {
        sendError(ws, result.code);
        return;
      }
      send(ws, {
        type: "claimed",
        payload: { token: result.token, expiresAt: result.expiresAt },
      });
      const state = await getRoomState(slug);
      if (state) broadcast(slug, { type: "state", payload: state });
      return;
    }

    if (message.type === "submit") {
      if (!userId) {
        sendError(ws, "unauthorized");
        return;
      }
      const result = await submitSentence(
        slug,
        userId,
        message.token,
        message.content,
      );
      if (!result.ok) {
        sendError(ws, result.code);
        return;
      }
      broadcast(slug, {
        type: "appended",
        payload: { sentence: result.sentence, state: result.state },
      });
      if (result.finished) {
        broadcast(slug, { type: "finished", payload: result.state });
      }
      return;
    }

    if (message.type === "release") {
      if (!userId) {
        sendError(ws, "unauthorized");
        return;
      }
      const result = await releaseLease(slug, userId);
      if (!result.ok) {
        sendError(ws, result.code);
        return;
      }
      broadcast(slug, { type: "state", payload: result.state });
    }
  });

  ws.on("close", () => {
    const current = clients.get(slug);
    if (!current) return;
    current.delete(ws);
    if (current.size === 0) clients.delete(slug);
  });
}

let janitor: NodeJS.Timeout | null = null;

export function startLeaseJanitor() {
  if (janitor) return;

  janitor = setInterval(async () => {
    try {
      const ids = await expireLeases();
      for (const id of ids) {
        const slug = await getRoomSlugById(id);
        if (!slug) continue;
        const state = await getRoomState(slug);
        if (state) broadcast(slug, { type: "state", payload: state });
      }
    } catch {
      // 下一轮继续重试
    }
  }, 1000);

  janitor.unref();
}
