import { type ReactNode } from "react";

export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
        active
          ? "bg-slate-900 text-white shadow"
          : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
      }`}
    >
      {children}
    </button>
  );
}

export function SpeakBtn({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm transition active:scale-95 ${
        active
          ? "bg-violet-600 text-white shadow-md shadow-violet-300"
          : "bg-violet-100 text-violet-700 hover:bg-violet-200"
      }`}
    >
      {active ? "🔈" : "🔊"}
    </button>
  );
}

export function LearnBtn({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      title={on ? "Снять отметку" : "Отметить как выученное"}
      className={`grid h-8 w-8 place-items-center rounded-full border-2 text-xs font-bold transition ${
        on
          ? "border-emerald-500 bg-emerald-500 text-white"
          : "border-slate-300 text-transparent hover:border-emerald-400"
      }`}
    >
      ✓
    </button>
  );
}

/** Перевод, который можно скрыть (режим проверки) и открыть кликом */
export function Ru({
  children,
  hidden,
  onToggle,
  className = "",
}: {
  children: ReactNode;
  hidden: boolean;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <span
      role="button"
      tabIndex={0}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle();
        }
      }}
      title={hidden ? "Нажмите, чтобы показать перевод" : undefined}
      className={`rounded transition duration-150 ${
        hidden ? "cursor-pointer select-none blur-[5px] hover:blur-[2px]" : ""
      } ${className}`}
    >
      {children}
    </span>
  );
}

function cleanTarget(word: string): string {
  return word.trim().replace(/^[«"“”'\s]+|[«»"“”'.,!?…\s]+$/g, "").trim();
}

/** Подсвечивает в примере один или несколько фрагментов (целые слова/фразы, регистронезависимо) */
export function Highlight({
  text,
  words,
  className,
}: {
  text: string;
  words: string[];
  className: string;
}) {
  const cleaned = Array.from(
    new Set(words.map(cleanTarget).filter((w) => w.length > 0))
  ).sort((a, b) => b.length - a.length);
  if (!cleaned.length) return <>{text}</>;
  const body = cleaned
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"))
    .join("|");
  const re = new RegExp(`\\b(?:${body})\\b`, "gi");
  const out: ReactNode[] = [];
  let last = 0;
  let keyIdx = 0;
  let m: RegExpExecArray | null = re.exec(text);
  while (m !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(
      <span key={keyIdx++} className={className}>
        {m[0]}
      </span>
    );
    last = m.index + m[0].length;
    m = re.exec(text);
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

/** Общая оболочка секции (тема/категория) без горизонтального скролла */
export function SectionShell({
  title,
  subtitle,
  badge,
  badgeCls = "bg-slate-700",
  tint,
  done,
  total,
  extra,
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  badgeCls?: string;
  tint: string;
  done: number;
  total: number;
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-3.5 py-3 sm:px-4 ${tint}`}>
        {badge && (
          <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-extrabold text-white ${badgeCls}`}>
            {badge}
          </span>
        )}
        <h2 className="text-sm font-bold text-slate-800 sm:text-base">{title}</h2>
        {subtitle && <p className="w-full text-xs text-slate-500">{subtitle}</p>}
        <div className="ml-auto flex items-center gap-2">
          <span className="whitespace-nowrap text-xs font-semibold text-slate-500">
            {done}/{total} выучено
          </span>
          {extra}
        </div>
      </div>
      <div className="divide-y divide-slate-100">{children}</div>
    </section>
  );
}

/** Текст для синтеза речи без многоточий «...», скобок и символов «/» */
export function cleanSpoken(text: string): string {
  return text
    .replace(/\s*\.\.\.\s*/g, ", ")
    .replace(/[()]/g, " ")
    .replace(/\s*\/\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}
