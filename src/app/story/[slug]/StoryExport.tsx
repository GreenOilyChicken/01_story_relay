"use client";

import { useState } from "react";

type Props = {
  title: string;
  sentences: string[];
  wordCount: number;
};

const PAPER = "#FAF7F0";
const INK = "#1C1A17";
const GREY = "#6B655C";
const LINE = "#DED6C7";
const RED = "#B3392B";
const KAI = '"LXGW WenKai", "Kaiti SC", KaiTi, STKaiti, serif';
const SANS = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = [];
  let line = "";

  for (const char of Array.from(text)) {
    const next = line + char;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = char;
    } else {
      line = next;
    }
  }

  if (line) lines.push(line);
  return lines;
}

export default function StoryExport({ title, sentences, wordCount }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function exportImage() {
    setBusy(true);
    setError("");

    try {
      await document.fonts.ready;
      await document.fonts.load(`20px ${KAI}`);

      const width = 750;
      const padding = 72;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("无法创建画布");

      ctx.font = `34px ${KAI}`;
      const titleLines = wrap(ctx, title, width - padding * 2);
      ctx.font = `20px ${KAI}`;
      const bodyLines = wrap(ctx, sentences.join(""), width - padding * 2);

      const titleHeight = titleLines.length * 52;
      const bodyHeight = bodyLines.length * 40;
      const footerHeight = 130;
      const height = padding * 2 + titleHeight + bodyHeight + footerHeight;

      canvas.width = width;
      canvas.height = height;

      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = INK;
      ctx.font = `34px ${KAI}`;
      titleLines.forEach((line, index) => {
        ctx.fillText(line, padding, padding + 34 + index * 52);
      });

      const ruleY = padding + titleHeight + 18;
      ctx.fillStyle = LINE;
      ctx.fillRect(padding, ruleY, width - padding * 2, 1);

      ctx.fillStyle = INK;
      ctx.font = `20px ${KAI}`;
      bodyLines.forEach((line, index) => {
        ctx.fillText(line, padding, ruleY + 48 + index * 40);
      });

      const footerY = ruleY + 60 + bodyHeight;
      ctx.fillStyle = GREY;
      ctx.font = `13px ${SANS}`;
      ctx.fillText(`· ${wordCount} 字 · 接力写`, padding, footerY + 48);

      ctx.strokeStyle = RED;
      ctx.lineWidth = 2;
      ctx.strokeRect(width - padding - 62, footerY + 18, 62, 62);
      ctx.fillStyle = RED;
      ctx.font = `28px ${KAI}`;
      ctx.fillText("完", width - padding - 45, footerY + 61);

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, "image/png");
      });
      if (!blob) throw new Error("导出失败");

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${title}-接力写.png`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("导出失败，请稍后再试。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-10">
      <button
        className="h-9 px-5 text-[13px] tracking-[0.04em] text-on-red bg-red hover:bg-[#9C2E22] disabled:bg-faint"
        type="button"
        disabled={busy}
        onClick={exportImage}
      >
        {busy ? "正在导出" : "导出这张长图"}
      </button>
      {error ? <p className="mt-3 text-[12px] text-red">{error}</p> : null}
    </div>
  );
}
