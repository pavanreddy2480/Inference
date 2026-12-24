"use client";
import { useState } from "react";
import { ExternalLink, Play } from "lucide-react";
import { chapterVideos, type Video } from "@/content/videos";

export function ChapterVideos({ chapter }: { chapter: string }) {
  const videos = chapterVideos[chapter];
  if (!videos?.length) return null;
  return (
    <section className="mt-14 font-sans" aria-labelledby="chapter-videos" data-focus-hide>
      <h2 id="chapter-videos" className="mb-2 text-[12px] font-medium uppercase tracking-[0.08em] text-muted">Watch it explained</h2>
      <div className="space-y-4">
        {videos.map((video) => <Player key={video.id} video={video} />)}
      </div>
    </section>
  );
}

/** A still picture until pressed, then YouTube's own player in its place, so a lesson stays light. */
function Player({ video }: { video: Video }) {
  const [playing, setPlaying] = useState(false);
  return (
    <figure className="overflow-hidden rounded-[var(--radius-lg)] border border-line bg-card">
      <div className="relative aspect-video bg-sunken">
        {playing ? (
          <iframe className="absolute inset-0 size-full" title={video.title}
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} aria-label={`Play ${video.title}`} className="group absolute inset-0 cursor-pointer">
            {/* eslint-disable-next-line @next/next/no-img-element -- a static export has no image optimiser */}
            <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" loading="lazy" className="size-full object-cover" />
            <span className="absolute left-1/2 top-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/65 text-white transition-transform group-hover:scale-110" aria-hidden="true">
              <Play size={22} className="translate-x-0.5 fill-current" />
            </span>
          </button>
        )}
      </div>
      <figcaption className="flex items-center gap-3 border-t border-line px-4 py-3">
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-medium leading-snug text-ink">{video.title}</span>
          <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{video.by ? `${video.by} · ` : ""}{video.note}</span>
        </span>
        <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer" title="Open on YouTube"
          className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-hover hover:text-ink">
          <ExternalLink size={14} aria-hidden="true" />
          <span className="sr-only">Open on YouTube</span>
        </a>
      </figcaption>
    </figure>
  );
}
