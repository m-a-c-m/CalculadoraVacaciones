"use client";

import { useId, useState, type FormEvent } from "react";
import { calculateVacationDays, type VacationInput } from "@/lib/vacationDays";

const copy = {
  es: {
    unit: "Unidad del convenio", calendar: "Días naturales", working: "Días laborables",
    year: "Año de devengo", start: "Fecha de alta (opcional)", end: "Fecha de baja (opcional)",
    allowance: "Días de vacaciones al año", used: "Días disfrutados de ese año",
    calculate: "Calcular vacaciones", accrued: "Generados", taken: "Disfrutados", pending: "Pendientes",
    excess: "Disfrutados de más", service: "Días de contrato en el año",
    dates: "La fecha de baja se cuenta como último día de contrato. Deja en blanco el alta o la baja si el contrato cubre ese extremo del año.",
    agreement: "Usa la misma unidad en ambos importes y comprueba la cifra anual de tu convenio. Los festivos, turnos, cambios de jornada, ausencias, arrastres y reglas de redondeo o devengo pueden requerir otro cálculo.",
    precision: "Se muestran hasta dos decimales. El saldo se calcula antes de redondear.",
    empty: "Indica el año y los días de vacaciones de tu convenio para calcular el saldo.",
    noService: "Las fechas del contrato quedan fuera de ese año. Revisa el año y las fechas si esperabas generar vacaciones.",
    formula: "Días anuales × días naturales de contrato en el año ÷ días naturales del año",
    balance: "Los días disfrutados se restan de los generados. Si has disfrutado más de lo generado, la diferencia aparece como días disfrutados de más.",
    summary: "Resumen para copiar",
    selectSummary: "Puedes seleccionar el texto y copiarlo para compartir el cálculo.",
    yearBoundary: "Se usa el límite del año",
    errors: {
      year: "Introduce un año de cuatro cifras entre 0100 y 9999.",
      start: "Introduce una fecha de alta válida.", end: "Introduce una fecha de baja válida.",
      order: "La fecha de baja debe ser igual o posterior a la de alta.",
      allowance: "Introduce los días anuales, entre 0,01 y 366, con hasta dos decimales.",
      used: "Introduce los días disfrutados, entre 0 y 366, con hasta dos decimales.",
    },
  },
  en: {
    unit: "Agreement unit", calendar: "Calendar days", working: "Working days",
    year: "Accrual year", start: "Employment start date (optional)", end: "Last day of employment (optional)",
    allowance: "Annual leave allowance in days", used: "Days taken from that year's allowance",
    calculate: "Calculate annual leave", accrued: "Accrued", taken: "Taken", pending: "Remaining",
    excess: "Taken above allowance", service: "Days employed during the year",
    dates: "The end date counts as the last day of employment. Leave either date blank if employment covers that end of the year.",
    agreement: "Use the same unit for both amounts and check your collective agreement for the annual allowance. Public holidays, shifts, schedule changes, absences, carryover and rounding or accrual rules may require a different calculation.",
    precision: "Results display up to two decimal places. The balance is calculated before rounding.",
    empty: "Enter the year and the annual leave allowance from your agreement to calculate your balance.",
    noService: "Your employment dates fall outside this year. Check the year and dates if you expected to accrue leave.",
    formula: "Annual allowance × calendar days employed in the year ÷ calendar days in the year",
    balance: "Days taken are subtracted from accrued leave. If you have taken more than you accrued, the difference appears as excess leave taken.",
    summary: "Summary to copy",
    selectSummary: "Select and copy the text to share your calculation.",
    yearBoundary: "Uses the year boundary",
    errors: {
      year: "Enter a four-digit year between 0100 and 9999.",
      start: "Enter a valid employment start date.", end: "Enter a valid last day of employment.",
      order: "The last day of employment must be on or after the start date.",
      allowance: "Enter an annual allowance from 0.01 to 366 with up to two decimal places.",
      used: "Enter days taken from 0 to 366 with up to two decimal places.",
    },
  },
};

const field = "block min-h-11 min-w-0 w-full rounded-lg border border-border/40 bg-surface px-3 py-2 text-base text-text focus-visible:outline-2 focus-visible:outline-primary";

export default function VacationCalculator({ locale }: { locale: string }) {
  const lang = locale === "es" ? "es" : "en";
  const t = copy[lang];
  const id = useId();
  const [unit, setUnit] = useState<"calendar" | "working">("calendar");
  const [input, setInput] = useState<VacationInput>({
    year: String(new Date().getFullYear()), start: "", end: "", allowance: "30", used: "0",
  });
  const [calculation, setCalculation] = useState<ReturnType<typeof calculateVacationDays> | null>(null);
  const error = calculation?.error;
  const result = calculation && !calculation.error ? calculation : null;
  const format = new Intl.NumberFormat(lang, { maximumFractionDigits: 2 });
  const days = (n: number) => n > 0 && n < 0.005 ? `< ${format.format(0.01)}` : format.format(n);
  const amounts = result ? [
    ["accrued", result.accrued], ["taken", result.used],
    ["pending", result.pending], ["excess", result.excess],
  ] as const : null;
  const equation = amounts && result
    ? `${days(Number(input.allowance.trim().replace(",", ".")))} × ${result.serviceDays} ÷ ${result.yearDays}`
    : "";
  const summary = amounts && result ? [
    `${t.year} · ${input.year.trim()}`,
    t[unit],
    `${t.start} · ${input.start || t.yearBoundary}`,
    `${t.end} · ${input.end || t.yearBoundary}`,
    ...amounts.map(([label, amount]) => `${t[label]} · ${days(amount)}`),
    t.formula,
    equation,
    result.serviceDays === 0 ? t.noService : "",
    t.precision,
  ].filter(Boolean).join("\n") : "";

  function change(key: keyof VacationInput, value: string) {
    setInput((previous) => ({ ...previous, [key]: value }));
    setCalculation(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const dateIsIncomplete = (key: "start" | "end") =>
      form.querySelector<HTMLInputElement>(`[name="${key}"]`)?.validity.badInput ?? false;
    const checked = calculateVacationDays({
      ...input,
      start: dateIsIncomplete("start") ? "invalid" : input.start,
      end: dateIsIncomplete("end") ? "invalid" : input.end,
    });
    setCalculation(checked);
    if ("error" in checked) {
      document.getElementById(`${id}-${checked.error === "order" ? "end" : checked.error}`)?.focus();
    }
  }

  function renderField(key: keyof VacationInput, type = "text") {
    const invalid = error === key || (key === "end" && error === "order");
    const help = key === "start" || key === "end" ? `${id}-dates` : undefined;
    const describedBy = [help, invalid ? `${id}-error` : undefined].filter(Boolean).join(" ") || undefined;
    return (
      <label className="min-w-0 space-y-1">
        <span className="block text-sm text-text">{t[key]}</span>
        <input
          id={`${id}-${key}`}
          name={key}
          className={field}
          type={type}
          inputMode={type === "date" ? undefined : key === "year" ? "numeric" : "decimal"}
          value={input[key]}
          onChange={(event) => change(key, event.target.value)}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
        />
      </label>
    );
  }

  return (
    <div className="space-y-5">
      <form className="space-y-4" onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          {renderField("year")}
          <label className="min-w-0 space-y-1">
            <span className="block text-sm text-text">{t.unit}</span>
            <select className={field} value={unit} onChange={(event) => {
              const next = event.target.value === "working" ? "working" : "calendar";
              setUnit(next);
              setInput((previous) => ({ ...previous, allowance: next === "calendar" ? "30" : "", used: "0" }));
              setCalculation(null);
            }}>
              <option value="calendar">{t.calendar}</option>
              <option value="working">{t.working}</option>
            </select>
          </label>
          {renderField("start", "date")}
          {renderField("end", "date")}
        </div>
        <p id={`${id}-dates`} className="text-sm text-text-muted">{t.dates}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {renderField("allowance")}
          {renderField("used")}
        </div>
        <p className="text-sm text-text-muted">{t.agreement}</p>
        <button type="submit" className="min-h-11 w-full rounded-lg border border-primary/50 bg-primary/15 px-4 py-2 font-medium text-text hover:bg-primary/25 focus-visible:outline-2 focus-visible:outline-primary sm:w-auto">
          {t.calculate}
        </button>
      </form>

      <div role="status" aria-atomic="true">
        {error && <p id={`${id}-error`} className="text-sm font-medium text-text">{t.errors[error]}</p>}
        {!calculation && <p className="text-sm text-text-muted">{t.empty}</p>}
        {result && <p className="sr-only">{t.pending} · {days(result.pending)} · {t[unit]}. {result.serviceDays === 0 && t.noService}</p>}
      </div>
      {result && amounts && (
        <div className="space-y-3 rounded-xl border border-border/30 bg-surface/40 p-4">
          <p className="text-sm font-medium text-text">{t[unit]}</p>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {amounts.map(([label, amount]) => (
              <div key={label}>
                <dt className="text-sm text-text-muted">{t[label]}</dt>
                <dd className="text-2xl font-semibold tabular-nums text-text">{days(amount)}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-text-muted">{t.service} · {result.serviceDays} / {result.yearDays}</p>
          {result.serviceDays === 0 && <p className="text-sm font-medium text-text">{t.noService}</p>}
          <div className="space-y-1 text-sm text-text-muted">
            <p>{t.formula}</p>
            <p className="font-medium tabular-nums text-text">{equation}</p>
            <p>{t.balance}</p>
          </div>
          <p className="text-sm text-text-muted">{t.precision}</p>
          <details className="space-y-2">
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary">{t.summary}</summary>
            <p id={`${id}-summary-help`} className="text-sm text-text-muted">{t.selectSummary}</p>
            <textarea className={field} rows={6} readOnly value={summary} aria-label={t.summary} aria-describedby={`${id}-summary-help`} />
          </details>
        </div>
      )}
    </div>
  );
}
