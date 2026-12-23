import { ExternalLink, Play } from "lucide-react";
import { chapterVideos } from "@/content/videos";

/** Links out to YouTube rather than embedding players, so a lesson stays light and loads nothing from outside. */
export function ChapterVideos({ chapter }: { chapter: string }) {
  const videos = chapterVideos[chapter];
  if (!videos?.length) return null;
  return (
    <section className="mt-12 font-sans" aria-labelledby="chapter-videos" data-focus-hide>
      <h2 id="chapter-videos" className="mb-2 text-[12px] font-medium uppercase tracking-[0.08em] text-muted">Watch it explained</h2>
      <ul className="space-y-2">
        {videos.map((video) => (
          <li key={video.id}>
            <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer"
              className="group flex items-center gap-3.5 rounded-[var(--radius-lg)] border border-line bg-card px-4 py-3 no-underline transition-colors hover:border-line-strong">
              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line-strong text-muted transition-colors group-hover:border-accent group-hover:text-accent" aria-hidden="true">
                <Play size={14} className="translate-x-px fill-current" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium leading-snug text-ink">{video.title}</span>
                <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{video.by ? `${video.by} · ` : ""}{video.note}</span>
              </span>
              <ExternalLink size={14} className="shrink-0 text-muted" aria-hidden="true" />
              <span className="sr-only">(opens YouTube in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
