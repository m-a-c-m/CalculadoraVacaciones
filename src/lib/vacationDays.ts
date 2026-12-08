import { fromInputValue } from "./ageDate";

const DAY_MS = 86_400_000;

export interface VacationInput {
  year: string;
  start: string;
  end: string;
  allowance: string;
  used: string;
}

function hundredths(value: string): number | null {
  const parts = /^(\d{0,3})(?:[.,](\d{0,2}))?$/.exec(value.trim());
  if (!parts || (parts[1] === "" && (parts[2] ?? "") === "")) return null;
  return Number(parts[1]) * 100 + Number((parts[2] ?? "").padEnd(2, "0"));
}

export function calculateVacationDays(input: VacationInput) {
  const yearText = input.year.trim();
  const year = Number(yearText);
  if (!/^\d{4}$/.test(yearText) || year < 100) return { error: "year" } as const;

  const yearStart = Date.UTC(year, 0, 1);
  const yearEnd = Date.UTC(year, 11, 31);
  const startText = input.start.trim();
  const endText = input.end.trim();
  const start = startText === "" ? -Infinity : fromInputValue(startText)?.getTime();
  const end = endText === "" ? Infinity : fromInputValue(endText)?.getTime();
  if (start === undefined) return { error: "start" } as const;
  if (end === undefined) return { error: "end" } as const;
  if (end < start) return { error: "order" } as const;

  const yearDays = (yearEnd - yearStart) / DAY_MS + 1;
  const serviceDays = Math.max(0, (Math.min(end, yearEnd) - Math.max(start, yearStart)) / DAY_MS + 1);
  const allowance = hundredths(input.allowance);
  if (allowance === null || allowance === 0 || allowance > 36600) return { error: "allowance" } as const;
  const used = hundredths(input.used);
  if (used === null || used > 36600) return { error: "used" } as const;

  const accrued = allowance * serviceDays;
  const balance = accrued - used * yearDays;
  const divisor = yearDays * 100;
  return {
    yearDays,
    serviceDays,
    accrued: accrued / divisor,
    used: used / 100,
    pending: Math.max(0, balance) / divisor,
    excess: Math.max(0, -balance) / divisor,
  } as const;
}
