export type Day = { start: number; end: number; limit: number };
export type Block = { id: string; title: string; start: number; end: number; days: number[] };
export type EventItem = {
  id: string; title: string; date: string; start: number; duration: number;
  kind: string; subjects: string[];
};
export type Task = {
  id: string; title: string; subject: string; duration: number; date: string; start: number;
  done: boolean; priority: string; event: string; notes: string; kind: string; weakId?: string;
};
export type Weak = { id: string; title: string; subject: string; level: string; date: string };
export type Mock = {
  id: string; title: string; subject: string; date: string; score: number;
  total: number; notes: string; event: string;
};
export type Plan = {
  profile?: {name:string; goal:string; subjects:string[]};
  tasks: Task[]; days: Day[]; blocks: Block[]; events: EventItem[];
  weak: Weak[]; mocks: Mock[]; sample: boolean;
};

const breakMinutes = 10;
const rank: Record<string, number> = { High: 0, Medium: 1, Low: 2 };

// Calendar arithmetic in UTC keeps weekday indexing independent of time zones and DST.
function shift(date: string, days: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

type Busy = { title: string; start: number; end: number; study: boolean };
type Schedule = { date: string; hours: Day; occupied: Busy[]; minutes: number };

function reserve(day: Schedule, task: Task) {
  day.minutes += task.duration;
  day.occupied.push({
    title: task.title, start: task.start, end: task.start + task.duration, study: true,
  });
}

function schedule(plan: Plan, date: string, skipId?: string): Schedule {
  const weekday = (new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7;
  const hours = plan.days[weekday] ?? { start: 0, end: 0, limit: 0 };
  const previous = shift(date, -1);
  const occupied: Busy[] = [];
  for (const block of plan.blocks) {
    const overnight = block.end < block.start;
    if (block.days.includes(weekday)) {
      occupied.push({
        title: block.title, start: block.start, end: overnight ? 1440 : block.end, study: false,
      });
    }
    if (overnight && block.days.includes((weekday + 6) % 7)) {
      occupied.push({ title: block.title, start: 0, end: block.end, study: false });
    }
  }
  for (const event of plan.events) {
    if (event.date !== date && event.date !== previous) continue;
    const start = event.start - (event.date === date ? 0 : 1440);
    if (start + event.duration > 0) {
      occupied.push({ title: event.title, start, end: start + event.duration, study: false });
    }
  }
  const day = { date, hours, occupied, minutes: 0 };
  for (const task of plan.tasks) {
    if (task.date === date && task.id !== skipId) reserve(day, task);
  }
  return day;
}

function deadline(day: Schedule, event?: EventItem) {
  if (!event || event.date > day.date) return day.hours.end;
  return event.date < day.date ? 0 : Math.min(day.hours.end, event.start);
}

/** Check a proposed assignment, ignoring the task's old position. */
export function conflict(plan: Plan, task: Task): string {
  if (!task.date) return "";
  if (!Number.isFinite(Date.parse(task.date + "T00:00:00Z"))) return "Choose a valid date.";
  if (!Number.isFinite(task.start) || !Number.isFinite(task.duration) || task.duration <= 0)
    return "Choose a start time and a positive duration.";
  const day = schedule(plan, task.date, task.id);
  const { start, end, limit } = day.hours;
  const finish = task.start + task.duration;
  if (limit <= 0) return "This is a day off. Choose another day or adjust availability.";
  if (task.start < start || finish > end)
    return "This task falls outside your study hours. Choose another time or adjust availability.";
  const event = plan.events.find(e => e.id === task.event);
  if (event && finish > deadline(day, event)) return "Schedule this task before " + event.title + ".";
  const overlap = day.occupied.find(item => task.start < item.end && finish > item.start);
  if (overlap) return "This overlaps with " + overlap.title + ". Choose another time.";
  if (task.duration + day.minutes > limit)
    return "This exceeds your daily study limit. Choose another day or adjust availability.";
  return "";
}

// Occupied intervals can overlap. Moving the cursor forward only handles their union.
function findSlot(day: Schedule, duration: number, event: EventItem | undefined, earliest: number, gap: number) {
  if (duration <= 0 || duration + day.minutes > day.hours.limit) return -1;
  const end = deadline(day, event);
  let cursor = Math.max(day.hours.start, Math.ceil(earliest));
  const padding = (item: Busy) => item.study ? gap : 0;
  const ordered = day.occupied.slice().sort((a, b) => a.start - padding(a) - (b.start - padding(b)));
  for (const item of ordered) {
    if (cursor + duration <= item.start - padding(item)) break;
    cursor = Math.max(cursor, item.end + padding(item));
  }
  return cursor + duration <= end ? cursor : -1;
}

/** Prefer a break for manual moves but offer an adjacent slot if necessary. */
export function nextSlot(plan: Plan, task: Task, date: string, earliest: number): number {
  if (!Number.isFinite(Date.parse(date + "T00:00:00Z"))) return -1;
  const day = schedule(plan, date, task.id);
  const event = plan.events.find(e => e.id === task.event);
  const start = findSlot(day, task.duration, event, earliest, breakMinutes);
  return start >= 0 ? start : findSlot(day, task.duration, event, earliest, 0);
}

/** Build seven consecutive local calendar days without modifying the caller's plan. */
export function generate(plan: Plan, from: string, now: number, replan: boolean, today = from) {
  const until = shift(from, 7);
  const tasks = plan.tasks.map(task => ({ ...task }));
  const queue = tasks.filter(task => !task.done && (!task.date || (replan &&
    (task.date < today || (task.date >= from && task.date < until)))));
  const events = new Map(plan.events.map(event => [event.id, event]));
  for (const task of queue) {
    task.date = "";
    task.start = 0;
  }
  const days = Array.from({ length: 7 }, (_, i) => schedule({ ...plan, tasks }, shift(from, i)));
  queue.sort((a, b) => {
    const first = events.get(a.event);
    const second = events.get(b.event);
    if (first && second) {
      const delta = first.date.localeCompare(second.date) || first.start - second.start;
      if (delta) return delta;
    } else if (first || second) return first ? -1 : 1;
    return (rank[a.priority] ?? 1) - (rank[b.priority] ?? 1) || b.duration - a.duration;
  });

  let placed = 0;
  for (const task of queue) {
    const event = events.get(task.event);
    let best: { day: Schedule; start: number; cost: number } | undefined;
    for (const [i, day] of days.entries()) {
      const start = findSlot(day, task.duration, event, i ? 0 : Math.ceil(now / 5) * 5, breakMinutes);
      if (start < 0) continue;
      // Spread work according to each day's budget. Prefer earlier days at similar loads.
      const cost = day.minutes / day.hours.limit + i * 0.012;
      if (!best || cost < best.cost) best = { day, start, cost };
    }
    if (!best) continue;
    task.date = best.day.date;
    task.start = best.start;
    reserve(best.day, task);
    placed++;
  }
  return { tasks, placed, remaining: queue.length - placed };
}
