'use client';

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { SectionCard } from "@/components/section-card";
import { usePersistentState } from "@/hooks/usePersistentState";

type ScheduleItem = {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  category: string;
  location?: string;
  notes?: string;
};

type Goal = {
  id: string;
  title: string;
  motivation?: string;
  dueDate?: string;
  completed: boolean;
  progress: number;
};

type AssignmentSource = "manual" | "canvas";

type Assignment = {
  id: string;
  title: string;
  course?: string;
  dueAt?: string | null;
  status: "Not Started" | "In Progress" | "Done";
  url?: string | null;
  source: AssignmentSource;
  updatedAt: string;
};

type Reminder = {
  id: string;
  title: string;
  remindAt: string;
  type: string;
  notes?: string;
};

type CanvasSettings = {
  baseUrl: string;
  token: string;
  autoIncludePastDue: boolean;
};

type CanvasPlannerResponse = {
  items: {
    id?: string | number;
    title?: string;
    context_name?: string;
    html_url?: string;
    plannable?: {
      id?: string | number;
      title?: string;
      due_at?: string | null;
      html_url?: string;
    };
    plannable_date?: string | null;
    todo_date?: string | null;
  }[];
  fetchedAt: string;
};

const categories = ["Deep Work", "Study", "Wellness", "Personal", "Errands", "Meetings", "Social"];
const assignmentStatuses: Assignment["status"][] = ["Not Started", "In Progress", "Done"];
const reminderTypes = ["Course", "Health", "Finance", "Errand", "Relationship", "Other"];

const defaultToday = new Date().toISOString().slice(0, 10);

const defaultSchedule: ScheduleItem[] = [
  {
    id: "sample-schedule-1",
    title: "Morning Planning",
    date: defaultToday,
    startTime: "08:30",
    endTime: "08:50",
    category: "Personal",
    notes: "Review priorities and energy level.",
  },
  {
    id: "sample-schedule-2",
    title: "Canvas Assignment Sprint",
    date: defaultToday,
    startTime: "10:00",
    endTime: "12:00",
    category: "Study",
    location: "Library",
    notes: "Focus on upcoming Canvas submissions.",
  },
];

const defaultGoals: Goal[] = [
  {
    id: "sample-goal-1",
    title: "Finish Research Outline",
    motivation: "Needed for midterm deliverable.",
    dueDate: defaultToday,
    completed: false,
    progress: 30,
  },
  {
    id: "sample-goal-2",
    title: "Move the Needle on Fitness",
    motivation: "30 minutes of activity 5x this week.",
    dueDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    completed: false,
    progress: 40,
  },
];

const defaultAssignments: Assignment[] = [
  {
    id: "manual-sample-1",
    title: "Draft Essay Introduction",
    course: "ENGR 201",
    dueAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    status: "In Progress",
    url: null,
    source: "manual",
    updatedAt: new Date().toISOString(),
  },
];

const defaultReminders: Reminder[] = [
  {
    id: "reminder-sample-1",
    title: "Canvas discussion reply",
    remindAt: `${defaultToday}T17:00`,
    type: "Course",
    notes: "ENGR 201 weekly thread.",
  },
  {
    id: "reminder-sample-2",
    title: "Hydrate and stretch",
    remindAt: `${defaultToday}T15:30`,
    type: "Health",
  },
];

const defaultCanvasSettings: CanvasSettings = {
  baseUrl: "",
  token: "",
  autoIncludePastDue: true,
};

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2);
}

function formatDate(date: string | undefined | null, options: Intl.DateTimeFormatOptions = {}) {
  if (!date) return "No date";
  const parsed = date.length <= 10 ? new Date(`${date}T00:00:00`) : new Date(date);
  if (Number.isNaN(parsed.getTime())) return "No date";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(options ?? {}),
  }).format(parsed);
}

function formatTimeRange(start: string, end: string) {
  const toReadable = (value: string) => {
    if (!value) return "—";
    const [hours, minutes] = value.split(":").map((v) => parseInt(v, 10));
    if (Number.isNaN(hours)) {
      return value;
    }
    const date = new Date();
    date.setHours(hours, minutes || 0, 0, 0);
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  };
  return `${toReadable(start)} – ${toReadable(end)}`;
}

function isPast(date: string | undefined | null) {
  if (!date) return false;
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() < Date.now();
}

export default function HomePage() {
  const [focusedDate, setFocusedDate] = useState(defaultToday);

  const [scheduleDraft, setScheduleDraft] = useState({
    title: "",
    date: defaultToday,
    startTime: "09:00",
    endTime: "10:00",
    category: categories[0],
    location: "",
    notes: "",
  });

  const [goalDraft, setGoalDraft] = useState({
    title: "",
    motivation: "",
    dueDate: defaultToday,
    progress: 0,
  });

  const [assignmentDraft, setAssignmentDraft] = useState({
    title: "",
    course: "",
    dueAt: "",
    url: "",
    status: assignmentStatuses[0],
  });

  const [reminderDraft, setReminderDraft] = useState({
    title: "",
    remindAt: `${defaultToday}T09:00`,
    type: reminderTypes[0],
    notes: "",
  });

  const [scheduleItems, setScheduleItems] = usePersistentState<ScheduleItem[]>(
    "agentic-schedule",
    defaultSchedule
  );
  const [goals, setGoals] = usePersistentState<Goal[]>("agentic-goals", defaultGoals);
  const [assignments, setAssignments] = usePersistentState<Assignment[]>(
    "agentic-assignments",
    defaultAssignments
  );
  const [reminders, setReminders] = usePersistentState<Reminder[]>("agentic-reminders", defaultReminders);
  const [canvasSettings, setCanvasSettings] = usePersistentState<CanvasSettings>(
    "agentic-canvas-settings",
    defaultCanvasSettings
  );
  const [lastCanvasSync, setLastCanvasSync] = usePersistentState<string | null>(
    "agentic-canvas-last-sync",
    null
  );

  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    setScheduleDraft((prev) => ({ ...prev, date: focusedDate }));
  }, [focusedDate]);

  const todaysSchedule = useMemo(
    () =>
      [...scheduleItems]
        .filter((item) => item.date === focusedDate)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [scheduleItems, focusedDate]
  );

  const upcomingAssignments = useMemo(() => {
    return [...assignments].sort((a, b) => {
      if (!a.dueAt) return 1;
      if (!b.dueAt) return -1;
      return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
    });
  }, [assignments]);

  const nextReminders = useMemo(() => {
    return [...reminders].sort(
      (a, b) => new Date(a.remindAt).getTime() - new Date(b.remindAt).getTime()
    );
  }, [reminders]);

  const handleScheduleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!scheduleDraft.title.trim()) return;
    setScheduleItems((prev) => [
      ...prev,
      {
        id: createId(),
        ...scheduleDraft,
      },
    ]);
    setScheduleDraft((prev) => ({
      ...prev,
      title: "",
      startTime: "09:00",
      endTime: "10:00",
      location: "",
      notes: "",
    }));
  };

  const handleGoalSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!goalDraft.title.trim()) return;
    setGoals((prev) => [
      ...prev,
      {
        id: createId(),
        title: goalDraft.title,
        motivation: goalDraft.motivation,
        dueDate: goalDraft.dueDate,
        completed: false,
        progress: Math.min(100, Math.max(0, goalDraft.progress)),
      },
    ]);
    setGoalDraft({
      title: "",
      motivation: "",
      dueDate: focusedDate,
      progress: 0,
    });
  };

  const handleAssignmentSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!assignmentDraft.title.trim()) return;
    setAssignments((prev) => [
      ...prev,
      {
        id: createId(),
        title: assignmentDraft.title,
        course: assignmentDraft.course || undefined,
        dueAt: assignmentDraft.dueAt ? new Date(assignmentDraft.dueAt).toISOString() : undefined,
        status: assignmentDraft.status,
        url: assignmentDraft.url || undefined,
        source: "manual",
        updatedAt: new Date().toISOString(),
      },
    ]);
    setAssignmentDraft({
      title: "",
      course: "",
      dueAt: "",
      url: "",
      status: assignmentStatuses[0],
    });
  };

  const handleReminderSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reminderDraft.title.trim()) return;
    setReminders((prev) => [
      ...prev,
      {
        id: createId(),
        title: reminderDraft.title,
        remindAt: reminderDraft.remindAt,
        type: reminderDraft.type,
        notes: reminderDraft.notes || undefined,
      },
    ]);
    setReminderDraft({
      title: "",
      remindAt: `${focusedDate}T09:00`,
      type: reminderTypes[0],
      notes: "",
    });
  };

  const toggleGoalCompletion = (id: string) => {
    setGoals((prev) =>
      prev.map((goal) =>
        goal.id === id
          ? {
              ...goal,
              completed: !goal.completed,
              progress: !goal.completed ? 100 : Math.min(goal.progress, 90),
            }
          : goal
      )
    );
  };

  const updateGoalProgress = (id: string, progress: number) => {
    setGoals((prev) =>
      prev.map((goal) => (goal.id === id ? { ...goal, progress: Math.max(0, Math.min(100, progress)) } : goal))
    );
  };

  const updateAssignmentStatus = (id: string, status: Assignment["status"]) => {
    setAssignments((prev) =>
      prev.map((assignment) =>
        assignment.id === id ? { ...assignment, status, updatedAt: new Date().toISOString() } : assignment
      )
    );
  };

  const removeManualAssignment = (id: string) => {
    setAssignments((prev) => prev.filter((assignment) => assignment.id !== id));
  };

  const deleteScheduleItem = (id: string) => {
    setScheduleItems((prev) => prev.filter((item) => item.id !== id));
  };

  const deleteReminder = (id: string) => {
    setReminders((prev) => prev.filter((item) => item.id !== id));
  };

  const handleCanvasSync = async () => {
    if (!canvasSettings.baseUrl || !canvasSettings.token) {
      setSyncError("Add your Canvas base URL and access token first.");
      return;
    }

    setSyncing(true);
    setSyncError(null);

    try {
      const response = await fetch("/api/canvas/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl: canvasSettings.baseUrl,
          token: canvasSettings.token,
        }),
      });

      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error || "Canvas sync failed.");
      }

      const payload = (await response.json()) as CanvasPlannerResponse;

      setAssignments((prev) => {
        const manualAssignments = prev.filter((item) => item.source === "manual");
        const existingCanvas = prev.filter((item) => item.source === "canvas");
        const existingMap = new Map(existingCanvas.map((item) => [item.id, item]));

        const mapped = payload.items.map<Assignment>((item) => {
          const canvasId = item.plannable?.id ?? item.id ?? createId();
          const id = `canvas-${canvasId}`;
          const previous = existingMap.get(id);
          const dueDate =
            item.plannable?.due_at ?? item.plannable_date ?? item.todo_date ?? null;
          return {
            id,
            title: item.plannable?.title ?? item.title ?? "Canvas Assignment",
            course: item.context_name,
            dueAt: dueDate ? new Date(dueDate).toISOString() : null,
            url: item.plannable?.html_url ?? item.html_url ?? null,
            status: previous?.status ?? "Not Started",
            source: "canvas",
            updatedAt: new Date().toISOString(),
          };
        });

        const deduped = new Map<string, Assignment>();
        mapped.forEach((assignment) => {
          if (!canvasSettings.autoIncludePastDue && assignment.dueAt && isPast(assignment.dueAt)) {
            return;
          }
          deduped.set(assignment.id, assignment);
        });

        return [...manualAssignments, ...deduped.values()];
      });
      setLastCanvasSync(payload.fetchedAt);
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : "Canvas sync failed.");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-100 via-zinc-100 to-white px-4 py-10 dark:from-zinc-950 dark:via-zinc-950 dark:to-zinc-900 sm:px-6 lg:px-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
        <header className="flex flex-col gap-4 rounded-3xl border border-zinc-200 bg-white/70 p-8 shadow-lg shadow-zinc-950/5 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/80 dark:shadow-black/20 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.25rem] text-emerald-500">Agentic Hub</p>
            <h1 className="mt-2 text-3xl font-semibold text-zinc-900 dark:text-white sm:text-4xl">
              Daily Schedule & Canvas Companion
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
              Set your focus for the day, keep goals on track, and pull assignments straight out of Canvas. Everything
              saves locally so you can iterate quickly.
            </p>
          </div>
          <div className="flex flex-col items-end gap-2 text-right text-xs text-zinc-500 dark:text-zinc-400">
            <span>
              Today · {new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(new Date(defaultToday))}
            </span>
            {lastCanvasSync ? (
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                Canvas synced {formatDate(lastCanvasSync, { month: "short", day: "numeric" })} ·{" "}
                {new Date(lastCanvasSync).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
              </span>
            ) : (
              <span className="rounded-full bg-zinc-50 px-3 py-1 text-[11px] font-medium text-zinc-500 dark:bg-zinc-800">
                Canvas not synced yet
              </span>
            )}
          </div>
        </header>

        <main className="grid gap-6 lg:grid-cols-[350px_minmax(0,1fr)]">
          <div className="flex flex-col gap-6">
            <SectionCard
              title="Daily Schedule"
              description="Sequence your day and stay mindful of the commitments that matter."
              actions={
                <input
                  type="date"
                  value={focusedDate}
                  onChange={(event) => setFocusedDate(event.target.value)}
                  className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                />
              }
            >
              <ul className="space-y-3">
                {todaysSchedule.length ? (
                  todaysSchedule.map((item) => (
                    <li
                      key={item.id}
                      className="group rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-zinc-900 dark:text-white">{item.title}</p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">{formatTimeRange(item.startTime, item.endTime)}</p>
                          {item.location ? (
                            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                              <span className="font-medium text-zinc-600 dark:text-zinc-300">Location:</span>{" "}
                              {item.location}
                            </p>
                          ) : null}
                          {item.notes ? (
                            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{item.notes}</p>
                          ) : null}
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <span className="rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                            {item.category}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteScheduleItem(item.id)}
                            className="text-xs text-zinc-400 opacity-0 transition group-hover:opacity-100 hover:text-red-500"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </li>
                  ))
                ) : (
                  <li className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-zinc-400">
                    No blocks scheduled yet. Set the tone of your day.
                  </li>
                )}
              </ul>

              <form onSubmit={handleScheduleSubmit} className="mt-5 space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Block name
                    <input
                      required
                      value={scheduleDraft.title}
                      onChange={(event) => setScheduleDraft((prev) => ({ ...prev, title: event.target.value }))}
                      placeholder="Deep work, break, meeting..."
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Category
                    <select
                      value={scheduleDraft.category}
                      onChange={(event) => setScheduleDraft((prev) => ({ ...prev, category: event.target.value }))}
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    >
                      {categories.map((category) => (
                        <option key={category}>{category}</option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Start
                    <input
                      type="time"
                      value={scheduleDraft.startTime}
                      onChange={(event) => setScheduleDraft((prev) => ({ ...prev, startTime: event.target.value }))}
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    End
                    <input
                      type="time"
                      value={scheduleDraft.endTime}
                      onChange={(event) => setScheduleDraft((prev) => ({ ...prev, endTime: event.target.value }))}
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    />
                  </label>
                </div>
                <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Location
                  <input
                    value={scheduleDraft.location}
                    onChange={(event) => setScheduleDraft((prev) => ({ ...prev, location: event.target.value }))}
                    placeholder="Optional"
                    className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Notes
                  <textarea
                    value={scheduleDraft.notes}
                    onChange={(event) => setScheduleDraft((prev) => ({ ...prev, notes: event.target.value }))}
                    rows={3}
                    placeholder="Success criteria, prep work..."
                    className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  />
                </label>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
                >
                  Add to schedule
                </button>
              </form>
            </SectionCard>

            <SectionCard
              title="Reminders"
              description="Nudge yourself before the important moments hit."
            >
              <ul className="space-y-3">
                {nextReminders.length ? (
                  nextReminders.map((reminder) => (
                    <li
                      key={reminder.id}
                      className="group flex items-start justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <div>
                        <p className="text-sm font-semibold text-zinc-900 dark:text-white">{reminder.title}</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {new Date(reminder.remindAt).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </p>
                        {reminder.notes ? (
                          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{reminder.notes}</p>
                        ) : null}
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className="rounded-full bg-sky-50 px-2 py-1 text-[11px] font-medium text-sky-600 dark:bg-sky-500/10 dark:text-sky-400">
                          {reminder.type}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteReminder(reminder.id)}
                          className="text-xs text-zinc-400 opacity-0 transition hover:text-red-500 group-hover:opacity-100"
                        >
                          Dismiss
                        </button>
                      </div>
                    </li>
                  ))
                ) : (
                  <li className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-zinc-400">
                    All clear. Schedule a reminder to stay proactive.
                  </li>
                )}
              </ul>

              <form onSubmit={handleReminderSubmit} className="mt-5 space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Title
                  <input
                    required
                    value={reminderDraft.title}
                    onChange={(event) => setReminderDraft((prev) => ({ ...prev, title: event.target.value }))}
                    placeholder="Check Canvas announcements..."
                    className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    When
                    <input
                      type="datetime-local"
                      value={reminderDraft.remindAt}
                      onChange={(event) => setReminderDraft((prev) => ({ ...prev, remindAt: event.target.value }))}
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Type
                    <select
                      value={reminderDraft.type}
                      onChange={(event) => setReminderDraft((prev) => ({ ...prev, type: event.target.value }))}
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    >
                      {reminderTypes.map((type) => (
                        <option key={type}>{type}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Notes
                  <textarea
                    value={reminderDraft.notes}
                    onChange={(event) => setReminderDraft((prev) => ({ ...prev, notes: event.target.value }))}
                    rows={3}
                    placeholder="Add context or links"
                    className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  />
                </label>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
                >
                  Set reminder
                </button>
              </form>
            </SectionCard>

            <SectionCard
              title="Canvas Settings"
              description="Connect to your Canvas instance to import assignments and deadlines."
            >
              <form
                className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                onSubmit={(event) => event.preventDefault()}
              >
                <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Canvas base URL
                  <input
                    required
                    placeholder="https://youruniversity.instructure.com"
                    value={canvasSettings.baseUrl}
                    onChange={(event) =>
                      setCanvasSettings((prev) => ({
                        ...prev,
                        baseUrl: event.target.value,
                      }))
                    }
                    className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Canvas access token
                  <input
                    required
                    type="password"
                    placeholder="Paste your long-lived token"
                    value={canvasSettings.token}
                    onChange={(event) =>
                      setCanvasSettings((prev) => ({
                        ...prev,
                        token: event.target.value,
                      }))
                    }
                    className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  <input
                    type="checkbox"
                    checked={canvasSettings.autoIncludePastDue}
                    onChange={(event) =>
                      setCanvasSettings((prev) => ({
                        ...prev,
                        autoIncludePastDue: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border border-zinc-300 text-emerald-500 focus:ring-emerald-500 dark:border-zinc-600 dark:bg-zinc-900"
                  />
                  Include assignments that are already past due.
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCanvasSync}
                    disabled={syncing}
                    className="flex-1 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 disabled:cursor-not-allowed disabled:bg-emerald-400"
                  >
                    {syncing ? "Syncing..." : "Sync from Canvas"}
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-600 transition hover:border-emerald-200 hover:text-emerald-600 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-emerald-500 dark:hover:text-emerald-400"
                  >
                    Save settings
                  </button>
                </div>
                {syncError ? (
                  <p className="text-xs font-medium text-red-500">{syncError}</p>
                ) : (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Tokens never leave your browser. Requests proxy securely through your Vercel deployment.
                  </p>
                )}
              </form>
            </SectionCard>
          </div>

          <div className="flex flex-col gap-6">
            <SectionCard
              title="Goals & Growth"
              description="Anchor to your near-term goals and make incremental progress."
            >
              <ul className="space-y-3">
                {goals.length ? (
                  goals
                    .sort((a, b) => {
                      if (!a.dueDate) return 1;
                      if (!b.dueDate) return -1;
                      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
                    })
                    .map((goal) => (
                      <li
                        key={goal.id}
                        className="flex items-start justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
                      >
                        <div className="flex-1">
                          <label className="flex items-center gap-3 text-sm font-semibold text-zinc-900 dark:text-white">
                            <input
                              type="checkbox"
                              checked={goal.completed}
                              onChange={() => toggleGoalCompletion(goal.id)}
                              className="h-4 w-4 rounded border border-zinc-300 text-emerald-500 focus:ring-emerald-500 dark:border-zinc-600 dark:bg-zinc-900"
                            />
                            <span className={goal.completed ? "line-through text-zinc-400" : ""}>{goal.title}</span>
                          </label>
                          {goal.motivation ? (
                            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{goal.motivation}</p>
                          ) : null}
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                              {goal.dueDate ? `Due ${formatDate(goal.dueDate)}` : "No due date"}
                            </span>
                            {goal.completed ? (
                              <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-600">
                                Completed
                              </span>
                            ) : isPast(goal.dueDate) ? (
                              <span className="rounded-full bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-500">
                                Past due
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-3">
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={goal.progress}
                              onChange={(event) => updateGoalProgress(goal.id, Number(event.target.value))}
                              className="h-2 w-full rounded-full bg-zinc-200 accent-emerald-500 dark:bg-zinc-700"
                            />
                            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{goal.progress}% complete</p>
                          </div>
                        </div>
                      </li>
                    ))
                ) : (
                  <li className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-zinc-400">
                    Define a clear target to channel your focus.
                  </li>
                )}
              </ul>

              <form onSubmit={handleGoalSubmit} className="mt-5 space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Goal
                  <input
                    required
                    value={goalDraft.title}
                    onChange={(event) => setGoalDraft((prev) => ({ ...prev, title: event.target.value }))}
                    placeholder="Ship Canvas dashboard UI refresh..."
                    className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Why it matters
                  <textarea
                    value={goalDraft.motivation}
                    onChange={(event) => setGoalDraft((prev) => ({ ...prev, motivation: event.target.value }))}
                    rows={3}
                    placeholder="The real-world leverage this unlocks..."
                    className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Target date
                    <input
                      type="date"
                      value={goalDraft.dueDate}
                      onChange={(event) => setGoalDraft((prev) => ({ ...prev, dueDate: event.target.value }))}
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Starting progress (%)
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={goalDraft.progress}
                      onChange={(event) =>
                        setGoalDraft((prev) => ({
                          ...prev,
                          progress: Number(event.target.value),
                        }))
                      }
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
                >
                  Capture goal
                </button>
              </form>
            </SectionCard>

            <SectionCard
              title="Assignments"
              description="Glance across Canvas imports and personal commitments."
            >
              <ul className="space-y-3">
                {upcomingAssignments.length ? (
                  upcomingAssignments.map((assignment) => (
                    <li
                      key={assignment.id}
                      className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-zinc-900 dark:text-white">{assignment.title}</p>
                            <span
                              className={`rounded-full px-2 py-1 text-[11px] font-medium ${
                                assignment.source === "canvas"
                                  ? "bg-indigo-500/10 text-indigo-500"
                                  : "bg-emerald-500/10 text-emerald-600"
                              }`}
                            >
                              {assignment.source === "canvas" ? "Canvas" : "Manual"}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                            {assignment.course ? <span>{assignment.course}</span> : null}
                            {assignment.dueAt ? (
                              <span className={isPast(assignment.dueAt) ? "text-red-500" : ""}>
                                Due {formatDate(assignment.dueAt)} ·{" "}
                                {new Date(assignment.dueAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                              </span>
                            ) : (
                              <span>No due date</span>
                            )}
                            <span className="text-zinc-400">
                              Updated {new Date(assignment.updatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                            </span>
                          </div>
                          {assignment.url ? (
                            <Link
                              href={assignment.url}
                              target="_blank"
                              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 transition hover:text-emerald-700 dark:text-emerald-400"
                            >
                              Open in Canvas →
                            </Link>
                          ) : null}
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <select
                            value={assignment.status}
                            onChange={(event) =>
                              updateAssignmentStatus(assignment.id, event.target.value as Assignment["status"])
                            }
                            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                          >
                            {assignmentStatuses.map((status) => (
                              <option key={status}>{status}</option>
                            ))}
                          </select>
                          {assignment.source === "manual" ? (
                            <button
                              type="button"
                              onClick={() => removeManualAssignment(assignment.id)}
                              className="text-xs text-zinc-400 transition hover:text-red-500"
                            >
                              Delete
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  ))
                ) : (
                  <li className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/50 dark:text-zinc-400">
                    No assignments queued. Sync Canvas or add your own commitments.
                  </li>
                )}
              </ul>

              <form onSubmit={handleAssignmentSubmit} className="mt-5 space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Title
                    <input
                      required
                      value={assignmentDraft.title}
                      onChange={(event) =>
                        setAssignmentDraft((prev) => ({
                          ...prev,
                          title: event.target.value,
                        }))
                      }
                      placeholder="Module reflection..."
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Course
                    <input
                      value={assignmentDraft.course}
                      onChange={(event) =>
                        setAssignmentDraft((prev) => ({
                          ...prev,
                          course: event.target.value,
                        }))
                      }
                      placeholder="Canvas course name"
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Due date
                    <input
                      type="datetime-local"
                      value={assignmentDraft.dueAt}
                      onChange={(event) =>
                        setAssignmentDraft((prev) => ({
                          ...prev,
                          dueAt: event.target.value,
                        }))
                      }
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Canvas link
                    <input
                      value={assignmentDraft.url}
                      onChange={(event) =>
                        setAssignmentDraft((prev) => ({
                          ...prev,
                          url: event.target.value,
                        }))
                      }
                      placeholder="https://..."
                      className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    />
                  </label>
                </div>
                <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Status
                  <select
                    value={assignmentDraft.status}
                    onChange={(event) =>
                      setAssignmentDraft((prev) => ({
                        ...prev,
                        status: event.target.value as Assignment["status"],
                      }))
                    }
                    className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    {assignmentStatuses.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
                >
                  Add assignment
                </button>
              </form>
            </SectionCard>
          </div>
        </main>

        <footer className="mb-4 flex flex-col items-center justify-between gap-3 border-t border-zinc-200 pt-6 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400 sm:flex-row">
          <p>
            Canvas trademarks belong to Instructure, Inc. Tokens are stored locally only.
          </p>
          <div className="flex items-center gap-3">
            <Link href="https://vercel.com" target="_blank" className="transition hover:text-emerald-600">
              Deploy with Vercel
            </Link>
            <span>·</span>
            <span>
              Built {new Date().toLocaleDateString()}
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
