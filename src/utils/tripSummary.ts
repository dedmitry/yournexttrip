import type { TripMeta, TripStatus } from "@/types/trip";

export function parseDate(dateStr?: string) {
    if (!dateStr) return null;

    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d); // LOCAL date, no shift
}

export function tripTripRange(
    dateFrom?: string,
    dateTo?: string
): string {
    const start = parseDate(dateFrom);
    const end = parseDate(dateTo);

    if (!start || !end) return "";

    const startMonth = start.toLocaleString("en-US", { month: "short" });
    const endMonth = end.toLocaleString("en-US", { month: "short" });

    const sameMonth = start.getMonth() === end.getMonth();

    if (sameMonth) {
        return `${startMonth} ${start.getDate()}–${end.getDate()}`;
    }

    return `${startMonth} ${start.getDate()} – ${endMonth} ${end.getDate()}, ${end.getFullYear()}`
}

export function calculateTripDays(
    dateFrom: string,
    dateTo: string
): number | null {
    if (!dateFrom || !dateTo) return null;

    const start = new Date(dateFrom);
    const end = new Date(dateTo);

    // guard against invalid dates
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return null;

    const MS_PER_DAY = 1000 * 60 * 60 * 24;

    const diff = end.getTime() - start.getTime();

    // +1 because both start and end days are inclusive
    return Math.max(1, Math.floor(diff / MS_PER_DAY) + 1);
}


export function parseBudgetValue(budget?: unknown): number | null {
  if (typeof budget !== "string") return null;

  const match = budget.replace(/,/g, "").match(/[\d.]+/);

  if (!match) return null;

  const value = Number(match[0]);

  return Number.isNaN(value) ? null : value;
}

type Countable = { day?: number; group?: number; chosen?: boolean; budget?: string };

/**
 * The stops that count toward totals. In a "choose one" group (same day, same
 * group) only one option counts: the chosen one, or, while undecided, the most
 * expensive one, so the budget is a safe estimate.
 */
export function countedStops<T extends Countable>(stops: T[]): T[] {
    const keyOf = (s: T) => `${s.day ?? 0}|${s.group}`;
    const cost = (s: T) => parseBudgetValue(s.budget) ?? -1;
    const pick = new Map<string, T>();

    for (const s of stops) {
        if (!s.group) continue;
        const cur = pick.get(keyOf(s));
        if (!cur || (!cur.chosen && (s.chosen || cost(s) > cost(cur)))) pick.set(keyOf(s), s);
    }

    return stops.filter((s) => !s.group || pick.get(keyOf(s)) === s);
}

export type BudgetRange = { min: number; max: number };

/**
 * Trip budget as a range. Ordinary stops count fully; a decided group counts
 * its chosen option; an undecided group adds its cheapest option to `min` and
 * its most expensive one to `max`. Null when no stop has a price.
 */
export function budgetRange(stops: Countable[]): BudgetRange | null {
    let min = 0, max = 0, hasAny = false;
    const groups = new Map<string, { chosen: number | null; decided: boolean; prices: number[] }>();

    for (const s of stops) {
        const value = parseBudgetValue(s.budget);
        if (!s.group) {
            if (value === null) continue;
            min += value; max += value; hasAny = true;
            continue;
        }
        const key = `${s.day ?? 0}|${s.group}`;
        const g = groups.get(key) ?? { chosen: null, decided: false, prices: [] };
        if (s.chosen) { g.decided = true; g.chosen = value; }
        if (value !== null) g.prices.push(value);
        groups.set(key, g);
    }

    for (const g of groups.values()) {
        if (g.decided) {
            if (g.chosen === null) continue;
            min += g.chosen; max += g.chosen; hasAny = true;
        } else if (g.prices.length) {
            min += Math.min(...g.prices); max += Math.max(...g.prices); hasAny = true;
        }
    }

    return hasAny ? { min, max } : null;
}

/** "$1,250", or "$1,250–1,400" while undecided alternatives differ in price; "-" when unknown. */
export function formatBudgetRange(range: BudgetRange | null): string {
    if (!range) return "-";
    if (range.min === range.max) return formatBudget(range.min);
    return `${formatBudget(range.min)}–${formatBudget(range.max).replace("$", "")}`;
}

export function calculateTotalBudget(
    stops: { budget?: string }[]
): number | null {
    let sum = 0;
    let hasAny = false;

    for (const stop of stops) {
        const value = parseBudgetValue(stop.budget);

        if (value === null) continue;

        sum += value;
        hasAny = true;
    }

    return hasAny ? sum : null;
}

export function formatBudget(value?: number | string | null): string {
    if (value == null || value === "") return "-";

    const amount =
      typeof value === "string" ? Number(value.replace(/,/g, "")) : value;

    if (Number.isNaN(amount)) return "-";

    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(amount);
}

export type BudgetFormatMode = "raw" | "formatted";

export function totalTripBudget(
  stops: Countable[],
  mode: BudgetFormatMode = "formatted"
): number | string | null {
  const total = calculateTotalBudget(countedStops(stops));

  if (total === null) return "—";

  if (mode === "raw") return total;

  return total >= 1000
    ? `$${(total / 1000).toFixed(1)}k`
    : `$${Math.round(total)}`;
}




// utils/stops.ts
export type StopType =
  | "transit"
  | "stay"
  | "place"
  | "food";
//  | "other";
//  | "activity"

export type TripStop = Countable & {
    id?: string | number;
    type?: StopType;
};

export type StopCounts = {
    total: number;

    transit: number;
    stay: number;
    place: number;
    food: number;
};

/**
 * Counts stops by category.
 */
export function countTripStops(allStops: TripStop[]): StopCounts {
    const stops = countedStops(allStops); // a group of alternatives is one stop
    const counts: StopCounts = {
        total: stops.length,

        transit: 0,
        stay: 0,
        place: 0,
        food: 0,
    };

    for (const stop of stops) {
        switch (stop.type) {
        case "transit":
            counts.transit++;
            break;

        case "stay":
            counts.stay++;
            break;

        case "place":
            counts.place++;
            break;

        case "food":
            counts.food++;
            break;

        /*case "activity":
            counts.activities++;
            break;

        default:
            counts.other++;
            break;*/
        }
    }

    return counts;
}




export function getDayLabel(day: number, dateFrom: string | Date) {
    try {
        const start = new Date(dateFrom);
        if (isNaN(start.getTime())) throw new Error();
        const d = new Date(start);
        d.setDate(start.getDate() + (day));
        const weekday = d.toLocaleDateString("en-US", { weekday: "short" });
        const month   = d.toLocaleDateString("en-US", { month: "short" });
        return `Day ${day} · ${weekday} ${month} ${d.getDate()}`;
    } catch {
        return `Day ${day}`;
    }
}


export const plural = (
    n: number,
    one: string,
    many: string
) => `${n} ${n === 1 ? one : many}`;

/** Today's date as "YYYY-MM-DD" in the user's local time zone. */
export function localISODate(now: Date = new Date()): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A trip's status, worked out from its dates:
 * before the first day → "planning", first to last day → "ongoing",
 * after the last day → "completed". A trip without a valid start date
 * keeps its stored status. A missing end date counts as a one-day trip.
 * ISO dates compare correctly as strings, so no time-zone math is needed.
 */
export function getTripStatus(meta: TripMeta, today: string = localISODate()): TripStatus {
    const from = meta.dateFrom;
    if (!from || !ISO_DATE.test(from)) return meta.status;

    const to = meta.dateTo && ISO_DATE.test(meta.dateTo) && meta.dateTo >= from ? meta.dateTo : from;

    if (today < from) return "planning";
    if (today > to) return "completed";
    return "ongoing";
}
