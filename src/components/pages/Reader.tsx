"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Bookmark, Check, CheckCircle2, NotebookPen } from "lucide-react";
import { flatChapters, lessonNumber, partColor } from "@/content/curriculum";
import { lessonHref, partHref } from "@/lib/course-anchor";
import { cn } from "@/lib/ui";
import { clearNoteDraft, readNoteDraft, useNoteDraft } from "@/hooks/useNoteDraft";
import { useCommand } from "../keys/KeybindingProvider";
import { useFocusMode } from "../providers/FocusModeProvider";
import { useProgress } from "../providers/ProgressProvider";
import { useSettings } from "../providers/SettingsProvider";
import {
  FocusOutline, MobileOutline, ReaderFrame, ReaderOutline, ReaderToolbar,
  useDomOutline, useParagraphSpotlight, useReaderCommands, useReadingMinutes, useReadingProgress,
} from "../reader/ReaderChrome";
import { ChapterVideos } from "../reader/ChapterVideos";
import { appendHighlight, parseHighlights, SelectionToolbar, useRenderedHighlights, type HighlightDraft } from "../reader/Highlights";
import { Badge, CommandKey } from "../ui/Badge";
import { Button, ButtonLink, IconButton } from "../ui/Button";
import { CelebrationToast } from "../ui/Celebration";
import { TextArea } from "../ui/Field";
import { Card } from "../ui/Surface";

const NOTES_ID = "chapter-notes";
const draftKey = (id: string) => `notes:${id}`;
const href = (x: (typeof flatChapters)[number]) => `/lesson/${x.lesson.slug}/${x.chapter.slug}/`;

export function Reader({ lesson, chapter, children }: { lesson: string; chapter: string; children: ReactNode }) {
  const router = useRouter();
  const idx = flatChapters.findIndex((x) => x.lesson.slug === lesson && x.chapter.slug === chapter);
  const { lesson: l, chapter: ch } = flatChapters[idx];
  const prev = flatChapters[idx - 1];
  const next = flatChapters[idx + 1];
  const id = `${lesson}/${chapter}`;
  const { isDone, setDone, visit, isSaved, setSaved, notesFor, setNotes } = useProgress();
  const { settings } = useSettings();
  const focus = useFocusMode();
  const done = isDone(id);
  const saved = isSaved(id);
  const notes = notesFor(id);
  const n = l.chapters.findIndex((c) => c.slug === chapter) + 1;
  const color = partColor(l.part);

  const articleRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [typographyOpen, setTypographyOpen] = useState(false);
  const [focusOutlineOpen, setFocusOutlineOpen] = useState(false);
  const [noteFocus, setNoteFocus] = useState(0);
  const [celebration, setCelebration] = useState(0);

  const outline = useDomOutline(articleRef, id);
  const progress = useReadingProgress(articleRef);
  const minutes = useReadingMinutes(articleRef, id);
  useParagraphSpotlight(articleRef, focus.focusMode && settings.reading.spotlight);
  const highlights = useMemo(() => parseHighlights(notes), [notes]);
  useRenderedHighlights(articleRef, highlights, id);

  useEffect(() => { visit(id); }, [id, visit]);

  function markDone(value: boolean) {
    setDone(id, value);
    if (value && !done) {
      if (settings.reading.celebrate) setCelebration(Date.now());
      if (settings.reading.autoAdvance && next) window.setTimeout(() => router.push(href(next)), 900);
    }
  }

  function saveHighlight(draft: HighlightDraft, withNote = false) {
    // Unsaved notebook text is kept along with the highlight rather than dropped.
    setNotes(id, appendHighlight(readNoteDraft(draftKey(id)) ?? notes, draft));
    clearNoteDraft(draftKey(id));
    if (withNote) {
      setNoteFocus((v) => v + 1);
      requestAnimationFrame(() => document.getElementById(NOTES_ID)?.scrollIntoView({ behavior: "smooth", block: "center" }));
    }
  }

  useReaderCommands({
    nextHref: next ? href(next) : undefined,
    prevHref: prev ? href(prev) : undefined,
    onDone: () => markDone(!done),
    onTypography: () => setTypographyOpen((o) => !o),
  });
  useCommand("reader.bookmark", () => setSaved(id, !saved));
  useCommand("reader.notes", () => {
    setNoteFocus((v) => v + 1);
    document.getElementById(NOTES_ID)?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  useCommand("reader.outline", () => setFocusOutlineOpen((v) => !v), focus.focusMode);

  const crumbs = [
    { label: "Course", href: "/" },
    { label: `${l.part.id} · ${l.part.title}`, href: partHref(l.part.id) },
    { label: l.title, href: lessonHref(l.slug) },
  ];

  return (
    <>
      {celebration ? (
        <CelebrationToast key={celebration} label={`${ch.title} done`} onDismiss={() => setCelebration(0)}
          detail={next ? "One more step. The next chapter is ready." : "That was the last chapter. Well done."} />
      ) : null}

      {/* Thin progress line for screens without the outline rail. */}
      <div className="fixed inset-x-0 top-[var(--topbar-h)] z-10 h-0.5 md:left-[var(--sidebar-width)] xl:hidden" aria-hidden="true" data-focus-hide>
        <div className="h-full transition-[width] duration-150" style={{ width: `${progress}%`, background: color }} />
      </div>

      <ReaderFrame
        toolbar={
          <ReaderToolbar
            crumbs={crumbs}
            typographyOpen={typographyOpen}
            onTypographyOpenChange={setTypographyOpen}
            actions={
              <>
                <IconButton size="sm" label={saved ? "Remove from saved" : "Save for later"} active={saved} aria-pressed={saved} onClick={() => setSaved(id, !saved)}>
                  <Bookmark size={15} className={saved ? "fill-current" : ""} />
                </IconButton>
                <IconButton size="sm" label={done ? "Mark as unread" : "Mark as read"} active={done} aria-pressed={done} onClick={() => markDone(!done)}>
                  <CheckCircle2 size={15} />
                </IconButton>
                <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
              </>
            }
          />
        }
        outline={
          <ReaderOutline
            outline={outline}
            progress={progress}
            footer={
              <ul className="space-y-0.5">
                <li className="mb-1.5 text-[11.5px] font-medium uppercase tracking-[0.08em] text-muted">This lesson</li>
                {l.chapters.map((c) => {
                  const cDone = isDone(`${l.slug}/${c.slug}`);
                  return (
                    <li key={c.slug}>
                      <Link href={`/lesson/${l.slug}/${c.slug}/`} className={cn("flex items-center gap-2 py-1 text-[12.5px] no-underline", c.slug === chapter ? "font-medium text-ink" : "text-muted hover:text-ink")}>
                        <span className={cn("grid size-3.5 shrink-0 place-items-center rounded-full border", cDone ? "border-success bg-success text-bg" : c.slug === chapter ? "border-accent" : "border-line-strong")}>
                          {cDone ? <Check size={8} strokeWidth={4} /> : null}
                        </span>
                        <span className="truncate">{c.title}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            }
          />
        }
      >
        <header className="animate-rise mb-8">
          <p className="flex flex-wrap items-center gap-x-2 text-[12px] font-medium uppercase tracking-[0.08em]">
            <span style={{ color }}>Lesson {lessonNumber(l.slug)} · {l.title}</span>
            <span className="tabular text-muted">Chapter {n} of {l.chapters.length}</span>
          </p>
          <h1 className="font-display mt-3 text-[clamp(2.1rem,4.2vw,3.1rem)] leading-[1.06] font-medium text-ink">{ch.title}</h1>
          <p className="font-display mt-3 text-[1.25rem] leading-snug text-muted italic">{ch.summary}</p>
          <div className="mt-4 flex flex-wrap items-center gap-1.5" data-focus-hide>
            {done ? <Badge tone="success"><Check size={11} strokeWidth={3} /> Read</Badge> : null}
            {saved ? <Badge tone="warning"><Bookmark size={10} className="fill-current" /> Saved</Badge> : null}
            {highlights.length ? <Badge tone="accent">{highlights.length} highlight{highlights.length === 1 ? "" : "s"}</Badge> : null}
            {minutes ? <span className="text-[12.5px] text-muted">About {minutes} min read</span> : null}
          </div>
        </header>

        <MobileOutline outline={outline} />

        <div ref={articleRef}>
          <div data-reader-markdown className="prose-lesson">{children}</div>
        </div>
        <div ref={endRef} className="h-px" aria-hidden="true" />

        <ChapterVideos chapter={chapter} />

        <div data-focus-hide>
          <ChapterFinish
            lesson={lesson}
            chapter={chapter}
            done={done}
            saved={saved}
            next={next ? { href: href(next), title: next.chapter.title } : undefined}
            onDone={() => markDone(true)}
            onUndo={() => markDone(false)}
            onToggleSaved={() => setSaved(id, !saved)}
          />
        </div>

        <Notebook key={id} chapterId={id} title={ch.title} savedNotes={notes} highlightCount={highlights.length}
          focusToken={noteFocus} onSave={(text) => setNotes(id, text)} />

        <nav className="mt-10 grid grid-cols-1 gap-3 font-sans sm:grid-cols-2" aria-label="Chapter navigation" data-focus-hide>
          {prev ? <NavLink direction="previous" href={href(prev)} title={prev.chapter.title} /> : <span />}
          {next ? <NavLink direction="next" href={href(next)} title={next.chapter.title} /> : null}
        </nav>
      </ReaderFrame>

      <SelectionToolbar containerRef={articleRef} onHighlight={(d) => saveHighlight(d)} onNote={(d) => saveHighlight(d, true)} />

      {focus.focusMode ? (
        <FocusChapterBar
          prev={prev ? { href: href(prev), title: prev.chapter.title } : undefined}
          next={next ? { href: href(next), title: next.chapter.title } : undefined}
          position={`${n} of ${l.chapters.length}`}
          endRef={endRef}
        />
      ) : null}

      {focus.focusMode ? <FocusOutline outline={outline} progress={progress} open={focusOutlineOpen} onOpenChange={setFocusOutlineOpen} /> : null}
    </>
  );
}

/** Focus reading hides the page's own navigation, so this small bar appears once the end of the chapter is on screen. */
function FocusChapterBar({ prev, next, position, endRef }: {
  prev?: { href: string; title: string }; next?: { href: string; title: string }; position: string; endRef: React.RefObject<HTMLDivElement | null>;
}) {
  const [atEnd, setAtEnd] = useState(false);
  useEffect(() => {
    const end = endRef.current;
    if (!end) return;
    // Also true once the end has scrolled off the top.
    const measure = () => setAtEnd(end.getBoundingClientRect().top <= window.innerHeight);
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(document.body);
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      resized.disconnect();
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [endRef]);
  const item = "flex h-10 items-center gap-2 rounded-full px-3 sm:px-4 text-[13px] font-medium leading-none no-underline";
  const link = cn(item, "text-ink hover:bg-hover");
  const off = cn(item, "text-muted opacity-40");
  return (
    <nav aria-label="Chapter navigation" className={cn(
      "fixed bottom-6 left-[calc(50%-1.5rem)] z-30 flex -translate-x-1/2 items-center gap-1 sm:left-1/2 sm:gap-2 whitespace-nowrap rounded-full border border-line bg-card p-1.5 font-sans shadow-lg transition-[opacity,translate,visibility] duration-200",
      atEnd ? "visible opacity-100" : "invisible translate-y-3 opacity-0",
    )}>
      {prev ? <Link href={prev.href} title={prev.title} className={link}><ArrowLeft size={15} /> Previous</Link>
        : <span className={off}><ArrowLeft size={15} /> Previous</span>}
      <span className="tabular px-2 text-[12.5px] leading-none text-muted">{position}</span>
      {next ? <Link href={next.href} title={next.title} className={link}>Next <ArrowRight size={15} /></Link>
        : <span className={off}>Next <ArrowRight size={15} /></span>}
    </nav>
  );
}

function ChapterFinish({ lesson, chapter, done, saved, next, onDone, onUndo, onToggleSaved }: {
  lesson: string; chapter: string; done: boolean; saved: boolean; next?: { href: string; title: string };
  onDone: () => void; onUndo: () => void; onToggleSaved: () => void;
}) {
  return (
    <Card id="chapter-finish" className="mt-6 p-5 font-sans sm:p-6">
      {!done ? (
        <div className="flex flex-col gap-4">
          <div>
            <p className="font-display text-[1.35rem] text-ink">Finished reading?</p>
            <p className="mt-1 text-[13.5px] text-muted">Mark it read to track your progress, or save it to come back to.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" icon={<Check size={15} />} onClick={onDone}>
              Mark as read
              <CommandKey command="reader.done" className="ml-1 [&_kbd]:border-transparent [&_kbd]:bg-[color-mix(in_srgb,var(--bg)_18%,transparent)] [&_kbd]:text-bg" />
            </Button>
            <ButtonLink href={`/practice/${lesson}/#${chapter}`} variant="ghost">Practice questions</ButtonLink>
            <Button variant="ghost" icon={<Bookmark size={15} className={saved ? "fill-current" : ""} />} onClick={onToggleSaved}>
              {saved ? "Saved" : "Save for later"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.08em] text-success"><CheckCircle2 size={14} /> Chapter read</p>
              <p className="font-display mt-1.5 text-[1.35rem] text-ink">{next ? "On to the next one." : "You reached the end of the course."}</p>
            </div>
            <button type="button" onClick={onUndo} className="text-[12.5px] text-muted hover:text-ink">Undo</button>
          </div>
          {next ? (
            <Link href={next.href} className="group flex items-center justify-between gap-3 rounded-[var(--radius)] border border-line bg-panel px-4 py-3 no-underline hover:border-line-strong">
              <span className="min-w-0">
                <span className="block text-[11.5px] font-medium uppercase tracking-[0.08em] text-muted">Next chapter</span>
                <span className="block truncate text-[14.5px] font-medium text-ink">{next.title}</span>
              </span>
              <span className="flex items-center gap-2 text-muted">
                <CommandKey command="reader.next" />
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ) : null}
        </div>
      )}
    </Card>
  );
}

function Notebook({ chapterId, title, savedNotes, highlightCount, focusToken, onSave }: {
  chapterId: string; title: string; savedNotes: string; highlightCount: number; focusToken: number; onSave: (notes: string) => void;
}) {
  const [draft, setDraft] = useNoteDraft(draftKey(chapterId), savedNotes);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (focusToken === 0 || !ref.current) return;
    ref.current.focus();
    ref.current.setSelectionRange(ref.current.value.length, ref.current.value.length);
  }, [focusToken]);
  const dirty = draft !== savedNotes;
  const save = (text: string) => { clearNoteDraft(draftKey(chapterId)); onSave(text); };

  return (
    <section id={NOTES_ID} className="mt-6 scroll-mt-24 font-sans" aria-label="Chapter notes" data-focus-hide>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
          <NotebookPen size={15} className="text-muted" /> Notes
          {highlightCount > 0 ? <Badge tone="accent">{highlightCount} highlight{highlightCount === 1 ? "" : "s"}</Badge> : null}
        </p>
        <span className="text-[12px] text-muted">{dirty ? "Unsaved" : savedNotes ? "Saved in this browser" : "Select any text in the chapter to highlight it"}</span>
      </div>
      <TextArea
        ref={ref}
        value={draft}
        onChange={(e) => setDraft(e.currentTarget.value)}
        onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); save(draft); } }}
        onBlur={() => { if (dirty) save(draft); }}
        placeholder="The idea in your own words, a number worth remembering, or a question to come back to."
        aria-label={`Notes for ${title}`}
        rows={3}
        indentWithTab
        className="min-h-24 resize-y font-mono text-[13px]"
      />
      <div className="mt-2 flex items-center justify-end gap-2">
        {savedNotes ? <Button size="sm" variant="ghost" onClick={() => save("")}>Clear</Button> : null}
        <Button size="sm" disabled={!dirty} onClick={() => save(draft)}>Save</Button>
      </div>
    </section>
  );
}

function NavLink({ direction, href, title }: { direction: "previous" | "next"; href: string; title: string }) {
  return (
    <Link href={href} className={cn(
      "group flex min-h-16 items-center gap-3 rounded-[var(--radius-lg)] border border-line bg-card px-4 py-3 no-underline transition-colors hover:border-line-strong",
      direction === "next" && "flex-row-reverse text-right sm:col-start-2",
    )}>
      {direction === "previous" ? <ArrowLeft size={16} className="shrink-0 text-muted group-hover:text-ink" /> : <ArrowRight size={16} className="shrink-0 text-muted group-hover:text-ink" />}
      <span className="min-w-0 flex-1">
        <span className="block text-[11.5px] font-medium uppercase tracking-[0.08em] text-muted">{direction === "previous" ? "Previous" : "Next"}</span>
        <span className="block truncate text-[14px] font-medium text-ink">{title}</span>
      </span>
    </Link>
  );
}
