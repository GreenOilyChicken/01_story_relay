import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { canAccessPrivateRoom, getRoomBySlug } from "@/lib/rooms";
import { getFinishedStory } from "@/lib/story";
import StoryExport from "./StoryExport";

export const dynamic = "force-dynamic";

export default async function StoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ code?: string }>;
}) {
  const [{ slug }, { code }] = await Promise.all([params, searchParams]);
  const room = await getRoomBySlug(slug);
  if (!room) notFound();

  const session = await auth();
  const userId = session?.user?.id ? Number(session.user.id) : null;
  const allowed = await canAccessPrivateRoom(room, userId, code ?? null);
  if (!allowed) redirect(`/room/${slug}`);

  const story = await getFinishedStory(slug);
  if (!story) redirect(`/room/${slug}`);

  return (
    <main className="mx-auto max-w-[720px] px-8 py-16">
      <Link href={`/room/${slug}`} className="text-[11.5px] text-grey">← 回到房间</Link>
      <p className="label mt-12">已封笔 · {story.wordCount} 字</p>
      <h1 className="mt-3 font-kai text-[34px] font-normal leading-[1.5]">成品：{story.title}</h1>

      <article className="mt-10 border-t border-line pt-8">
        <p className="font-kai text-[19px] leading-[2] tracking-[0.02em]">
          {story.sentences.join("")}
        </p>
        <div className="end-seal">完</div>
      </article>

      <div className="mt-10 border-t border-line pt-6">
        <p className="label">参与者</p>
        <p className="mt-3 font-kai text-[14px] leading-[1.9] text-grey">
          {story.participants.length > 0 ? story.participants.join(" · ") : "参与者未记录"}
        </p>
      </div>

      <StoryExport
        title={story.title}
        sentences={story.sentences}
        wordCount={story.wordCount}
      />
    </main>
  );
}
