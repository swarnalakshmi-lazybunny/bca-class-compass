import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { BookOpen, CheckCircle2, Circle, GraduationCap, LogOut, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ThemeToggle } from "@/components/ThemeToggle";
import { attendancePercent, classesNeeded } from "@/lib/attendance";
import { cn } from "@/lib/utils";
import { ExamCountdown, QuickNotes, notesQuery, settingsQuery } from "@/components/ExamAndNotes";

const subjectsQuery = queryOptions({
  queryKey: ["subjects"],
  queryFn: async () => {
    const { data, error } = await supabase.from("subjects").select("*").order("created_at");
    if (error) throw error;
    return data;
  },
});
const tasksQuery = queryOptions({
  queryKey: ["tasks"],
  queryFn: async () => {
    const { data, error } = await supabase.from("tasks").select("*").order("due_date", { nullsFirst: false });
    if (error) throw error;
    return data;
  },
});

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — BCA Study Portal" },
      { name: "description", content: "Your attendance and assignment dashboard." },
      { property: "og:title", content: "Dashboard — BCA Study Portal" },
      { property: "og:description", content: "Your attendance and assignment dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(subjectsQuery),
      context.queryClient.ensureQueryData(tasksQuery),
      context.queryClient.ensureQueryData(settingsQuery),
      context.queryClient.ensureQueryData(notesQuery),
    ]),
  component: Dashboard,
  errorComponent: () => <p className="p-8 text-destructive">Could not load your dashboard.</p>,
  notFoundComponent: () => <p className="p-8">Not found.</p>,
});

function Dashboard() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card/60 backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2 text-primary">
            <GraduationCap className="h-6 w-6 shrink-0" />
            <span className="truncate font-display text-lg font-semibold">BCA Study Portal</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-muted-foreground sm:inline">{user.email}</span>
            <ThemeToggle />
            <Button variant="outline" size="icon" onClick={signOut} aria-label="Log out">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-12 px-5 py-8">
        <ExamCountdown />
        <Attendance />
        <Tasks />
        <QuickNotes />
      </main>
    </div>
  );
}

function Attendance() {
  const qc = useQueryClient();
  const { data: subjects } = useSuspenseQuery(subjectsQuery);
  const [name, setName] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["subjects"] });

  const add = useMutation({
    mutationFn: async (n: string) => {
      const { error } = await supabase.from("subjects").insert({ name: n });
      if (error) throw error;
    },
    onSuccess: () => { setName(""); refresh(); },
    onError: () => toast.error("Could not add subject"),
  });
  const mark = useMutation({
    mutationFn: async (v: { id: string; attended: number; total: number }) => {
      const { error } = await supabase.from("subjects").update({ attended: v.attended, total: v.total }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("Could not save"),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("subjects").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
  });

  const totA = subjects.reduce((s, x) => s + x.attended, 0);
  const totT = subjects.reduce((s, x) => s + x.total, 0);

  return (
    <section>
      <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-foreground/70">75% rule</p>
          <h2 className="font-display text-3xl font-semibold">Attendance</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Overall: <span className="font-semibold text-foreground">{attendancePercent(totA, totT).toFixed(1)}%</span> ({totA}/{totT})
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {subjects.map((s) => {
          const pct = attendancePercent(s.attended, s.total);
          const low = s.total > 0 && pct < 75;
          const need = classesNeeded(s.attended, s.total);
          return (
            <div key={s.id} className={cn("rounded-xl border bg-card p-5 shadow-sm", low && "border-destructive/60 bg-destructive/5")}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <h3 className="truncate font-medium">{s.name}</h3>
                <button onClick={() => remove.mutate(s.id)} aria-label={`Delete ${s.name}`} className="text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <p className={cn("mt-3 font-display text-4xl font-semibold", low ? "text-destructive" : "text-primary")}>
                {pct.toFixed(1)}%
              </p>
              <Progress value={pct} className="mt-3 h-2" />
              <div className="mt-3 flex justify-between text-sm text-muted-foreground">
                <span>Attended: <b className="text-foreground">{s.attended}</b></span>
                <span>Total: <b className="text-foreground">{s.total}</b></span>
              </div>
              {low && (
                <p className="mt-2 text-sm font-medium text-destructive">
                  Attend {need} more class{need === 1 ? "" : "es"} in a row to reach 75%
                </p>
              )}
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button size="sm" onClick={() => mark.mutate({ id: s.id, attended: s.attended + 1, total: s.total + 1 })}>+ Present</Button>
                <Button size="sm" variant="outline" onClick={() => mark.mutate({ id: s.id, attended: s.attended, total: s.total + 1 })}>+ Absent</Button>
              </div>
            </div>
          );
        })}
        <form
          onSubmit={(e) => { e.preventDefault(); if (name.trim()) add.mutate(name.trim()); }}
          className="flex flex-col justify-center gap-3 rounded-xl border border-dashed p-5"
        >
          <BookOpen className="h-5 w-5 text-muted-foreground" />
          <Input placeholder="New subject name" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" variant="secondary" disabled={add.isPending}><Plus className="mr-1 h-4 w-4" />Add subject</Button>
        </form>
      </div>
    </section>
  );
}

function Tasks() {
  const qc = useQueryClient();
  const { data: tasks } = useSuspenseQuery(tasksQuery);
  const { data: subjects } = useSuspenseQuery(subjectsQuery);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [due, setDue] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["tasks"] });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("tasks").insert({ title: title.trim(), subject, ...(due ? { due_date: due } : {}) });
      if (error) throw error;
    },
    onSuccess: () => { setTitle(""); setDue(""); refresh(); },
    onError: () => toast.error("Could not add task"),
  });
  const toggle = useMutation({
    mutationFn: async (v: { id: string; status: string }) => {
      const { error } = await supabase.from("tasks").update({ status: v.status }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tasks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
  });
  const today = new Date().toISOString().slice(0, 10);
  const pending = tasks.filter((t) => t.status !== "completed").length;

  return (
    <section>
      <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-foreground/70">Checklist</p>
          <h2 className="font-display text-3xl font-semibold">Assignments & Labs</h2>
        </div>
        <p className="text-sm text-muted-foreground">{pending} pending · {tasks.length - pending} completed</p>
      </div>
      <form
        onSubmit={(e) => { e.preventDefault(); if (title.trim()) add.mutate(); }}
        className="mb-4 grid gap-2 rounded-xl border bg-card p-4 sm:grid-cols-[2fr_1fr_1fr_auto]"
      >
        <Input placeholder="Task title" aria-label="Task title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <select
          aria-label="Subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">General</option>
          {subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
        </select>
        <Input type="date" aria-label="Due date" value={due} onChange={(e) => setDue(e.target.value)} />
        <Button type="submit" disabled={add.isPending}><Plus className="mr-1 h-4 w-4" />Add</Button>
      </form>
      <ul className="divide-y rounded-xl border bg-card">
        {tasks.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">No tasks yet. Add your first assignment above.</li>}
        {tasks.map((t) => {
          const done = t.status === "completed";
          const overdue = !done && t.due_date !== null && t.due_date < today;
          return (
            <li key={t.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4">
              <button
                onClick={() => toggle.mutate({ id: t.id, status: done ? "pending" : "completed" })}
                aria-label={done ? "Mark pending" : "Mark completed"}
                className="text-primary"
              >
                {done ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
              </button>
              <div className="min-w-0">
                <p className={cn("truncate font-medium", done && "text-muted-foreground line-through")}>{t.title}</p>
                <p className="text-xs text-muted-foreground">
                  {t.subject || "General"}{t.due_date ? ` · Due ${t.due_date}` : ""}
                  {overdue && <span className="ml-1 font-medium text-destructive">· Overdue</span>}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={done ? "secondary" : "default"} className="hidden sm:inline-flex">{done ? "Completed" : "Pending"}</Badge>
                <button onClick={() => remove.mutate(t.id)} aria-label={`Delete ${t.title}`} className="text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
