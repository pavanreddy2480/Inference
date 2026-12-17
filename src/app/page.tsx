import Link from "next/link";
import { parts, lessonNumber } from "@/content/curriculum";

const tone = { clay: "text-clay", ochre: "text-ochre", sage: "text-sage", blue: "text-blue", plum: "text-plum", teal: "text-teal" };

export default function Home() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-12 lg:px-10">
      <h1 className="font-serif text-5xl leading-[1.1] tracking-tight text-ink max-w-3xl">
        Understand AI inference, <em className="text-clay not-italic">from the model down to the silicon.</em>
      </h1>
      <p className="mt-5 max-w-2xl font-serif text-xl text-soft">
        Short chapters, one idea each, with diagrams you can step through and numbers you can change.
        Start at the top, or jump to any lesson.
      </p>
      <Link href="/lesson/what-is-inference/training-vs-inference/" className="mt-7 inline-block rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-bg hover:opacity-90">
        Start with lesson 1 →
      </Link>

      <div className="mt-16 space-y-14">
        {parts.map((p) => (
          <section key={p.id}>
            <div className="flex items-baseline gap-3 border-b border-line pb-2">
              <span className={`font-mono text-sm ${tone[p.color]}`}>{p.id}</span>
              <h2 className="text-xl font-semibold tracking-tight">{p.title}</h2>
            </div>
            <p className="mt-2 max-w-2xl text-sm text-muted">{p.blurb}</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {p.lessons.map((l) => (
                <Link key={l.slug} href={`/lesson/${l.slug}/`}
                  className="group rounded-2xl border border-line bg-card p-4 shadow-[var(--shadow-md)] transition hover:-translate-y-0.5 hover:border-line2">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-xs text-muted">{String(lessonNumber(l.slug)).padStart(2, "0")}</span>
                    <h3 className="font-medium text-ink group-hover:text-clay">{l.title}</h3>
                  </div>
                  <p className="mt-1 text-sm text-muted">{l.summary}</p>
                  <p className="mt-3 text-xs text-muted">{l.chapters.length} chapters</p>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
