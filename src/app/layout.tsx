import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "接力写 · 一间房一条故事线",
  description: "多人实时接力写故事，同一时刻只有一个句位。",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="stylesheet" href="/fonts/lxgwwenkai-regular.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
