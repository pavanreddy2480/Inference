"use client";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { usePractice, type Doubt } from "../providers/PracticeProvider";
import { Button, IconButton } from "../ui/Button";
import { TextArea } from "../ui/Field";
import { Badge } from "../ui/Badge";
import { EmptyState } from "../ui/Surface";

/** Pondr's concept doubts: note what is unclear now, explain it in your own words later. Open ones sort first. */
export function Doubts({ lesson }: { lesson: string }) {
  const { doubts, setDoubts } = usePractice();
  const [text, setText] = useState("");
  const list = [...(doubts[lesson] ?? [])].sort((a, b) => Number(Boolean(a.answer)) - Number(Boolean(b.answer)) || b.at - a.at);

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        setDoubts(lesson, (l) => [{ id: `${Date.now()}`, text: text.trim(), answer: "", at: Date.now() }, ...l]);
        setText("");
      }}>
        <TextArea value={text} onChange={(e) => setText(e.currentTarget.value)} rows={2} placeholder="What is still unclear?" aria-label="New doubt" />
        <div className="mt-2 flex justify-end"><Button type="submit" size="sm" variant="primary" disabled={!text.trim()}>Add doubt</Button></div>
      </form>
      {list.length === 0 ? <EmptyState title="No doubts yet" description="Write a doubt while studying, then explain it later in your own words." />
        : list.map((d) => <DoubtCard key={d.id} doubt={d}
          onSave={(answer) => setDoubts(lesson, (l) => l.map((x) => (x.id === d.id ? { ...x, answer } : x)))}
          onDelete={() => setDoubts(lesson, (l) => l.filter((x) => x.id !== d.id))} />)}
    </div>
  );
}

function DoubtCard({ doubt, onSave, onDelete }: { doubt: Doubt; onSave: (a: string) => void; onDelete: () => void }) {
  const [draft, setDraft] = useState<string>();
  const editing = draft !== undefined;
  return (
    <article className="rounded-[var(--radius-lg)] border border-line bg-card p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <p className="font-display min-w-0 flex-1 text-[1.1rem] leading-snug whitespace-pre-wrap text-ink">{doubt.text}</p>
        <Badge tone={doubt.answer ? "success" : "warning"}>{doubt.answer ? "Explained" : "Open"}</Badge>
        <IconButton size="sm" label="Delete doubt" onClick={() => { if (window.confirm("Delete this doubt?")) onDelete(); }}><Trash2 size={14} /></IconButton>
      </div>
      {editing ? (
        <>
          <TextArea value={draft} onChange={(e) => setDraft(e.currentTarget.value)} rows={4} className="mt-3" aria-label="Your explanation" autoFocus />
          <div className="mt-2 flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setDraft(undefined)}>Cancel</Button>
            <Button size="sm" variant="primary" onClick={() => { onSave(draft.trim()); setDraft(undefined); }}>Save</Button>
          </div>
        </>
      ) : (
        <>
          {doubt.answer ? <p className="mt-2 text-[14px] leading-relaxed whitespace-pre-wrap text-ink-soft">{doubt.answer}</p> : null}
          <Button size="sm" variant="ghost" className="mt-2" onClick={() => setDraft(doubt.answer)}>{doubt.answer ? "Edit explanation" : "Explain it"}</Button>
        </>
      )}
    </article>
  );
}
