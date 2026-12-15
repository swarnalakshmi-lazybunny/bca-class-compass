import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { CalendarClock, NotebookPen, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { Textarea } from "@/components/ui/textarea";
import { daysUntil } from "@/lib/exam";

export const settingsQuery = queryOptions({
  queryKey: ["student_settings"],
  queryFn: async () => {
    const { data, error } = await supabase.from("student_settings").select("exam_date").maybeSingle();
    if (error) throw error;
    return data;
  },
});
export const notesQuery = queryOptions({
  queryKey: ["notes"],
  queryFn: async () => {
    const { data, error } = await supabase.from("notes").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export function ExamCountdown() {
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(settingsQuery);
  const saved = data?.exam_date ?? "";
  const [date, setDate] = useState(saved);
  const [calendarOpen, setCalendarOpen] = useState(false);
  useEffect(() => setDate(saved), [saved]);

  const save = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Not signed in");
      const { error } = await supabase
        .from("student_settings")
        .upsert({ user_id: u.user.id, exam_date: date || null, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Exam date saved"); qc.invalidateQueries({ queryKey: ["student_settings"] }); },
    onError: () => toast.error("Could not save exam date"),
  });

  const days = saved ? daysUntil(saved) : null;
  return (
    <section className="grid gap-5 rounded-2xl border bg-primary p-6 text-primary-foreground shadow-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest opacity-80">
          <CalendarClock className="h-4 w-4" /> Semester Exam Countdown
        </p>
        {days === null ? (
          <p className="mt-2 font-display text-3xl font-semibold">Set your exam start date</p>
        ) : days > 0 ? (
          <p className="mt-2 font-display text-5xl font-semibold">
            {days} <span className="text-2xl">day{days === 1 ? "" : "s"} to go</span>
          </p>
        ) : days === 0 ? (
          <p className="mt-2 font-display text-4xl font-semibold">Exams start today — good luck!</p>
        ) : (
          <p className="mt-2 font-display text-3xl font-semibold">Exams started {-days} day{days === -1 ? "" : "s"} ago</p>
        )}
        {saved && <p className="mt-1 text-sm opacity-80">Starts on {new Date(saved + "T00:00").toLocaleDateString(undefined, { dateStyle: "long" })}</p>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="flex gap-2">
        <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" aria-label="Exam start date" className="bg-background text-foreground">
              <CalendarClock className="mr-2 h-4 w-4" />
              {date ? format(new Date(date + "T00:00"), "PPP") : "Pick a date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0 pointer-events-auto" align="end">
            <Calendar
              mode="single"
              selected={date ? new Date(date + "T00:00") : undefined}
              onSelect={(selected) => { setDate(selected ? format(selected, "yyyy-MM-dd") : ""); setCalendarOpen(false); }}
              className="p-3 pointer-events-auto"
            />
          </PopoverContent>
        </Popover>
        <Button type="submit" variant="secondary" disabled={save.isPending}>Save</Button>
      </form>
    </section>
  );
}

export function QuickNotes() {
  const qc = useQueryClient();
  const { data: notes } = useSuspenseQuery(notesQuery);
  const { data: subjects } = useSuspenseQuery(
    queryOptions({
      queryKey: ["subjects"],
      queryFn: async () => {
        const { data, error } = await supabase.from("subjects").select("*").order("created_at");
        if (error) throw error;
        return data;
      },
    }),
  );
  const [subjectId, setSubjectId] = useState("");
  const [content, setContent] = useState("");
  const chosen = subjectId || subjects[0]?.id || "";
  const refresh = () => qc.invalidateQueries({ queryKey: ["notes"] });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("notes").insert({ subject_id: chosen, content: content.trim() });
      if (error) throw error;
    },
    onSuccess: () => { setContent(""); refresh(); },
    onError: () => toast.error("Could not save note"),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("Could not delete note"),
  });

  return (
    <section>
      <div className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-foreground/70">Revision</p>
        <h2 className="font-display text-3xl font-semibold">Quick Notes</h2>
      </div>
      {subjects.length === 0 ? (
        <p className="text-sm text-muted-foreground">Add a subject first to start saving notes.</p>
      ) : (
        <form
          onSubmit={(e) => { e.preventDefault(); if (content.trim() && chosen) add.mutate(); }}
          className="mb-5 grid gap-2 rounded-xl border bg-card p-4 sm:grid-cols-[1fr_3fr_auto] sm:items-start"
        >
          <select
            aria-label="Note subject"
            value={chosen}
            onChange={(e) => setSubjectId(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <Textarea
            aria-label="Note"
            placeholder="e.g. De Morgan: (A·B)' = A' + B'"
            rows={2}
            maxLength={500}
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          <Button type="submit" disabled={add.isPending}><Plus className="mr-1 h-4 w-4" />Save note</Button>
        </form>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {subjects.map((s) => {
          const list = notes.filter((n) => n.subject_id === s.id);
          if (list.length === 0) return null;
          return (
            <div key={s.id} className="rounded-xl border bg-card p-5 shadow-sm">
              <h3 className="mb-3 flex items-center gap-2 font-medium">
                <NotebookPen className="h-4 w-4 shrink-0 text-primary" />
                <span className="truncate">{s.name}</span>
              </h3>
              <ul className="space-y-2">
                {list.map((n) => (
                  <li key={n.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-md bg-muted px-3 py-2">
                    <p className="whitespace-pre-wrap break-words font-mono text-sm">{n.content}</p>
                    <button onClick={() => remove.mutate(n.id)} aria-label="Delete note" className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      {notes.length === 0 && subjects.length > 0 && (
        <p className="text-sm text-muted-foreground">No notes yet. Save your first formula above.</p>
      )}
    </section>
  );
}
