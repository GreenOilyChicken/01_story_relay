"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type {
  ClientMessage,
  RoomStateDTO,
  ServerMessage,
} from "@/lib/realtime-types";

type OtherRoom = {
  id: number;
  slug: string;
  title: string;
  sentenceCount: number;
  targetWords: number;
};

type Props = {
  initialState: RoomStateDTO;
  otherRooms: OtherRoom[];
  userId: number | null;
  ownerId: number;
};

export default function RoomRealtime({
  initialState,
  otherRooms,
  userId,
  ownerId,
}: Props) {
  const [state, setState] = useState(initialState);
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const [now, setNow] = useState(Date.now());
  const tokenRef = useRef<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<number | null>(null);
  const userIdRef = useRef(userId);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let stopped = false;

    function connect() {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(
        `${protocol}//${window.location.host}/ws?room=${encodeURIComponent(initialState.slug)}`,
      );
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        setError("");
      };

      ws.onmessage = (event) => {
        let message: ServerMessage;
        try {
          message = JSON.parse(event.data as string) as ServerMessage;
        } catch {
          return;
        }

        if (message.type === "state") {
          setState(message.payload);
          if (message.payload.lock?.holderId !== userIdRef.current) {
            tokenRef.current = null;
          }
          return;
        }

        if (message.type === "claimed") {
          tokenRef.current = message.payload.token;
          return;
        }

        if (message.type === "appended") {
          setState(message.payload.state);
          setContent("");
          if (!message.payload.state.lock) tokenRef.current = null;
          return;
        }

        if (message.type === "finished") {
          setState(message.payload);
          setContent("");
          tokenRef.current = null;
          return;
        }

        if (message.type === "error") {
          setError(message.payload.message);
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (!stopped) {
          reconnectRef.current = window.setTimeout(connect, 1000);
        }
      };
    }

    connect();
    return () => {
      stopped = true;
      if (reconnectRef.current) window.clearTimeout(reconnectRef.current);
      wsRef.current?.close();
    };
  }, [initialState.slug]);

  const send = (message: ClientMessage) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      setError("连接中，请稍后再试。");
      return;
    }
    setError("");
    wsRef.current.send(JSON.stringify(message));
  };

  const seconds = state.lock
    ? Math.max(0, Math.ceil((new Date(state.lock.expiresAt).getTime() - now) / 1000))
    : 0;
  const cooldown = state.cooldownUntil
    ? Math.max(0, Math.ceil((new Date(state.cooldownUntil).getTime() - now) / 1000))
    : 0;
  const chars = Array.from(content);
  const lockedByMe = state.lock?.holderId === userId;
  const lockedByOther = Boolean(state.lock && !lockedByMe);
  const pct = Math.min(100, (state.sentenceCount / state.targetWords) * 100);

  const submit = () => {
    if (!content.trim()) return;
    if (!tokenRef.current) {
      setError("请重新抢句。");
      return;
    }
    send({ type: "submit", content, token: tokenRef.current });
  };

  return (
    <main
      data-room={state.slug}
      className="mx-auto flex min-h-dvh max-w-[1080px] flex-col border-line md:grid md:grid-cols-[240px_minmax(0,640px)_200px] md:border-x"
    >
      <aside className="hidden border-r border-line bg-paper-2 px-5 py-6 md:block">
        <div className="flex items-baseline justify-between">
          <span className="label">房间</span>
          <span className="label num">{otherRooms.length}</span>
        </div>
        {otherRooms.map((room) => (
          <Link
            key={room.id}
            href={`/room/${room.slug}`}
            className={`mt-3 block border-l-2 px-5 py-2 font-kai text-[14px] ${
              room.id === state.id ? "border-red bg-paper" : "border-transparent"
            }`}
          >
            {room.title}
            <span className="mt-[2px] block font-sans text-[11px] text-grey">
              {room.sentenceCount} 字 · {room.targetWords} 字目标
            </span>
          </Link>
        ))}
      </aside>

      <section className="flex min-w-0 flex-col">
        <header className="border-b border-line px-5 py-6 md:px-11">
          <Link href="/" className="text-[11.5px] text-grey">← 全部房间</Link>
          <p className="label mt-4">
            第 {String(state.id).padStart(3, "0")} 号房 · {state.finished ? "已封笔" : "进行中"}
            <span className={`ml-3 inline-block h-1 w-1 rounded-full align-[1px] ${connected ? "bg-green" : "bg-faint"}`} />
          </p>
          <h1 className="mt-2 font-kai text-[26px] font-normal leading-[1.4]">
            {state.finished ? "已封笔：" : "正在写："}{state.title}
          </h1>
          <div className="mt-4 h-[2px] bg-line">
            <i className="block h-[2px] bg-red" style={{ width: `${pct}%` }} />
          </div>
          {userId === ownerId ? (
            <Link className="mt-3 inline-block text-[11.5px] text-grey underline decoration-line underline-offset-4" href={`/room/${state.slug}/settings`}>
              房间设置
            </Link>
          ) : null}
        </header>

        <div className="flex-1 overflow-y-auto px-5 pb-8 pt-6 md:px-11">
          {state.sentences.length === 0 ? (
            <p className="font-kai text-[18px] leading-[1.9] text-grey">这个故事还没有第一句。</p>
          ) : (
            <p className="font-kai text-[18px] leading-[1.9] tracking-[0.02em]">
              {state.sentences.map((item, index) => (
                <span key={item.id} className={index === state.sentences.length - 1 ? "s-new" : undefined}>
                  {item.content}
                </span>
              ))}
              {!state.finished ? (
                <>
                  <i className="ml-[1px] inline-block h-[1em] w-[2px] animate-pulse bg-red align-[-0.14em]" />
                  <span className="ml-[7px] align-[0.3em] font-sans text-[11px] tracking-[0.06em] text-red">{seconds}s</span>
                </>
              ) : null}
            </p>
          )}
          {state.finished ? <div className="end-seal">完</div> : null}
        </div>

        <div className="sticky bottom-0 border-t border-line bg-paper px-5 py-4 md:static md:px-11">
          {error ? <p className="mb-3 text-[12px] text-red">{error}</p> : null}

          {!userId ? (
            state.finished ? (
              <div className="flex items-center justify-between gap-3 text-[12px] text-grey">
                <span>这个故事写完了，{state.sentenceCount} 字。</span>
                <Link className="text-red" href={`/story/${state.slug}`}>看成品</Link>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 text-[12px] text-grey">
                <span>登录后才能接这一句。</span>
                <Link className="text-red" href={`/login?next=${encodeURIComponent(`/room/${state.slug}`)}`}>登录</Link>
              </div>
            )
          ) : state.finished ? (
            <div className="flex items-center justify-between gap-3 text-[12px] text-grey">
              <span>这个故事写完了，{state.sentenceCount} 字。</span>
              <Link className="text-red" href={`/story/${state.slug}`}>看成品</Link>
            </div>
          ) : lockedByOther ? (
            <p className="text-[12px] text-grey">#{state.lock?.holderId} 手里有这一句，{seconds} 秒后轮空。</p>
          ) : cooldown > 0 && !state.lock ? (
            <p className="text-[12px] text-grey">句位冷却中，{cooldown} 秒后可抢。</p>
          ) : lockedByMe ? (
            <div className="flex items-center gap-3">
              <input
                autoFocus
                className="min-w-0 flex-1 border-0 border-b border-line bg-transparent py-2 font-kai text-[18px] outline-none placeholder:text-faint focus:border-ink"
                placeholder="写下这一句"
                aria-label="写下这一句"
                value={content}
                onChange={(event) => setContent(Array.from(event.target.value).slice(0, 10).join(""))}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  submit();
                }}
              />
              <span className="whitespace-nowrap text-[12px] text-grey">还可写 {10 - chars.length} 字</span>
              <button
                className="grid h-8 w-8 shrink-0 place-items-center rounded-sm bg-red text-[16px] text-on-red hover:bg-[#9C2E22] disabled:bg-faint"
                type="button"
                aria-label="交出去"
                disabled={chars.length === 0}
                onClick={submit}
              >
                ↑
              </button>
              <button
                className="whitespace-nowrap text-[11.5px] text-grey underline decoration-line underline-offset-4"
                type="button"
                onClick={() => send({ type: "release" })}
              >
                放弃
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="text-[12px] text-grey">这一句空着，谁先抢到谁写。</p>
              <button
                className="h-8 px-5 text-[13px] text-on-red bg-red hover:bg-[#9C2E22]"
                type="button"
                onClick={() => send({ type: "claim" })}
              >
                抢一句
              </button>
            </div>
          )}
        </div>
      </section>

      <aside className="hidden border-l border-line bg-paper-2 px-[18px] py-6 md:block">
        <p className="label mb-2">在场</p>
        <p className="font-kai text-[13px]">{userId ? "你" : "游客"}</p>
        <div className="mt-5 border-t border-line pt-[18px]">
          <p className="label mb-[9px]">进度</p>
          <span className="text-[12px] num">
            {state.sentenceCount} / {state.targetWords} 字
          </span>
          <div className="mt-2 h-px bg-line">
            <i className="block h-px bg-red" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-[9px] text-[11.5px] text-grey">房主 #{ownerId}</p>
        </div>
      </aside>
    </main>
  );
}
