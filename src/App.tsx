import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { PREP_ORDER, conjunctions, phrasalVerbs, prepGroupOf, prepositions, type PrepGroup } from "./data";
import {
  ACCENTS,
  getEnglishVoices,
  isSpeechSupported,
  pickVoice,
  speak,
  stopSpeech,
  type Accent,
} from "./speech";

/* ---------- типы и константы ---------- */

type Page = "prep" | "pv" | "cj";
interface PlayItem {
  id: string;
  text: string;
}

const PAGES: { id: Page; label: string }[] = [
  { id: "prep", label: "Предлоги · 100" },
  { id: "pv", label: "Фразовые глаголы · 100" },
  { id: "cj", label: "Союзы" },
];

const GROUP_STYLE: Record<
  PrepGroup,
  { title: string; badge: string; chip: string; border: string; text: string; tint: string }
> = {
  of: {
    title: "OF — чувства и состояния",
    badge: "OF",
    chip: "bg-red-500",
    border: "border-red-500",
    text: "text-red-600",
    tint: "bg-red-50",
  },
  on: {
    title: "ON — фокус, опора, темы",
    badge: "ON",
    chip: "bg-amber-500",
    border: "border-amber-500",
    text: "text-amber-600",
    tint: "bg-amber-50",
  },
  in: {
    title: "IN — участие, вера, успех",
    badge: "IN",
    chip: "bg-emerald-500",
    border: "border-emerald-500",
    text: "text-emerald-600",
    tint: "bg-emerald-50",
  },
  to: {
    title: "TO — направление, отношение",
    badge: "TO",
    chip: "bg-blue-500",
    border: "border-blue-500",
    text: "text-blue-600",
    tint: "bg-blue-50",
  },
  for: {
    title: "FOR — цель, причина, ожидание",
    badge: "FOR",
    chip: "bg-violet-500",
    border: "border-violet-500",
    text: "text-violet-600",
    tint: "bg-violet-50",
  },
  other: {
    title: "FROM · WITH · ABOUT · AT — прочие",
    badge: "ЕЩЁ",
    chip: "bg-pink-500",
    border: "border-pink-500",
    text: "text-pink-600",
    tint: "bg-pink-50",
  },
};

const PREP_FILTERS: { id: string; label: string }[] = [
  { id: "all", label: "Все" },
  ...PREP_ORDER.map((g) => ({ id: g, label: GROUP_STYLE[g].badge === "ЕЩЁ" ? "Другие" : GROUP_STYLE[g].badge })),
];

const PV_FILTERS = [
  { id: "all", label: "Все 100" },
  { id: "1-50", label: "1–50" },
  { id: "51-100", label: "51–100" },
];

const SPEEDS = [
  { v: 0.7, label: "🐢 Медленно" },
  { v: 0.9, label: "Обычно" },
  { v: 1, label: "⚡ Быстро" },
];

/** Ключи прогресса «Знаю» для каждого раздела */
const PROGRESS_KEYS: Record<Page, string[]> = {
  prep: prepositions.map((d) => `prep:${d.n}`),
  pv: phrasalVerbs.map((d) => `pv:${d.n}`),
  cj: [...new Set(conjunctions.flatMap((c) => c.items.map((i) => `cj:${i.w}`)))],
};

const matches = (q: string, fields: string[]) =>
  !q || fields.some((f) => f.toLowerCase().includes(q));

/* ---------- хелперы ---------- */

function usePersistent<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* хранилище недоступно — ничего страшного */
    }
  }, [key, value]);
  return [value, setValue];
}

/* ---------- маленькие компоненты ---------- */

function Chip({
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

function SpeakBtn({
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

function LearnBtn({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      title={on ? "Снять отметку" : "Отметить как выученное"}
      className={`grid h-7 w-7 place-items-center rounded-full border-2 text-xs font-bold transition ${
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
function Ru({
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
        if (e.key === "Enter" || e.key === " ") onToggle();
      }}
      title={hidden ? "Нажмите, чтобы показать" : undefined}
      className={`rounded transition duration-150 ${hidden ? "cursor-pointer select-none blur-[5px] hover:blur-[2px]" : ""} ${className}`}
    >
      {children}
    </span>
  );
}

/** Подсвечивает предлог в примере */
function Highlight({ text, word, className }: { text: string; word: string; className: string }) {
  const re = new RegExp(`\\b(${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})\\b`, "i");
  const m = re.exec(text);
  if (!m) return <>{text}</>;
  return (
    <>
      {text.slice(0, m.index)}
      <span className={className}>{m[1]}</span>
      {text.slice(m.index + m[0].length)}
    </>
  );
}

function Section({
  title,
  badge,
  badgeCls = "bg-slate-700",
  tint,
  done,
  total,
  children,
}: {
  title: string;
  badge?: string;
  badgeCls?: string;
  tint: string;
  done: number;
  total: number;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className={`flex flex-wrap items-center gap-2 px-4 py-3 ${tint}`}>
        {badge && (
          <span className={`rounded-md px-2 py-0.5 text-xs font-extrabold text-white ${badgeCls}`}>{badge}</span>
        )}
        <h2 className="text-sm font-bold text-slate-800">{title}</h2>
        <span className="ml-auto text-xs font-semibold text-slate-500">
          {done}/{total} выучено
        </span>
      </div>
      <div className="overflow-x-auto">{children}</div>
    </section>
  );
}

function TH({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return (
    <th className={`px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 ${className}`}>
      {children}
    </th>
  );
}

/* ---------- приложение ---------- */

export default function App() {
  const [page, setPage] = useState<Page>("prep");
  const [accent, setAccent] = usePersistent<Accent>("et-accent", "en-GB");
  const [rate, setRate] = usePersistent<number>("et-rate", 0.9);
  const [voiceURI, setVoiceURI] = usePersistent<string>("et-voice", "");
  const [learnedArr, setLearnedArr] = usePersistent<string[]>("et-learned", []);

  const [hideRu, setHideRu] = useState(false);
  const [hideLearned, setHideLearned] = useState(false);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const [playingId, setPlayingId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const tokenRef = useRef(0); // увеличивается при каждом новом запуске озвучки → старые цепочки отменяются

  const learned = useMemo(() => new Set(learnedArr), [learnedArr]);
  const supported = isSpeechSupported();
  const q = query.trim().toLowerCase();

  /* загрузка голосов (в Chrome/Edge они приходят асинхронно) */
  useEffect(() => {
    if (!isSpeechSupported()) return;
    const synth = window.speechSynthesis;
    const update = () => setVoices(getEnglishVoices());
    update();
    synth.addEventListener("voiceschanged", update);
    return () => synth.removeEventListener("voiceschanged", update);
  }, []);

  useEffect(() => {
    return () => {
      tokenRef.current++;
      stopSpeech();
    };
  }, []);

  const autoVoice = useMemo(() => pickVoice(accent), [accent, voices]);
  const activeVoiceURI = voices.some((v) => v.voiceURI === voiceURI) ? voiceURI : "";

  /* ----- озвучка ----- */

  const stopAll = () => {
    tokenRef.current++;
    stopSpeech();
    setIsPlaying(false);
    setPlayingId(null);
  };

  const playOne = (id: string, text: string) => {
    const token = ++tokenRef.current;
    setIsPlaying(false);
    setPlayingId(id);
    speak(text, {
      accent,
      rate,
      voiceURI: activeVoiceURI,
      onend: () => {
        if (token === tokenRef.current) setPlayingId(null);
      },
      onerror: () => {
        if (token === tokenRef.current) setPlayingId(null);
      },
    });
  };

  const playQueue = (items: PlayItem[]) => {
    if (!items.length) return;
    const token = ++tokenRef.current;
    stopSpeech();
    setIsPlaying(true);
    let i = 0;
    const next = () => {
      if (token !== tokenRef.current) return;
      if (i >= items.length) {
        setIsPlaying(false);
        setPlayingId(null);
        return;
      }
      const item = items[i++];
      setPlayingId(item.id);
      speak(item.text, {
        accent,
        rate,
        voiceURI: activeVoiceURI,
        onend: () => setTimeout(next, 400),
        onerror: () => setTimeout(next, 150),
      });
    };
    next();
  };

  const testVoice = () =>
    playOne("test", page === "prep" ? "Hello! Let's learn English prepositions together." : "Hello! Let's learn English together.");

  /* ----- переключатели ----- */

  const changePage = (p: Page) => {
    stopAll();
    setPage(p);
    setFilter("all");
    setRevealed(new Set());
  };

  const changeAccent = (code: Accent) => {
    setAccent(code);
    // если вручную выбран голос другого акцента — возвращаемся к автоподбору
    const cur = voices.find((v) => v.voiceURI === activeVoiceURI);
    if (cur && cur.lang.toLowerCase() !== code.toLowerCase()) setVoiceURI("");
  };

  const toggleHide = () => {
    setHideRu((v) => !v);
    setRevealed(new Set());
  };

  const toggleReveal = (key: string) => {
    if (!hideRu) return;
    setRevealed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleLearned = (key: string) => {
    setLearnedArr((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const isHidden = (key: string) => hideRu && !revealed.has(key);

  /* ----- данные с учётом фильтров и поиска ----- */

  const prepGroups = PREP_ORDER.filter((g) => filter === "all" || filter === g)
    .map((g) => ({
      g,
      rows: prepositions.filter(
        (d) =>
          prepGroupOf(d.p) === g &&
          matches(q, [d.w, d.p, d.r, d.ex, d.exr]) &&
          !(hideLearned && learned.has(`prep:${d.n}`))
      ),
    }))
    .filter((x) => x.rows.length > 0);

  const pvRows = phrasalVerbs.filter(
    (d) =>
      (filter === "all" || (filter === "1-50" ? d.n <= 50 : d.n > 50)) &&
      matches(q, [d.w, d.r]) &&
      !(hideLearned && learned.has(`pv:${d.n}`))
  );

  const cjGroups = conjunctions
    .map((c, ci) => ({
      ci,
      cat: c.cat,
      items: c.items.map((it, ii) => ({ ...it, rowKey: `cj-${ci}-${ii}`, key: `cj:${it.w}` })),
    }))
    .filter((x) => filter === "all" || filter === String(x.ci))
    .map((x) => ({
      ...x,
      items: x.items.filter((it) => matches(q, [it.w, it.r]) && !(hideLearned && learned.has(it.key))),
    }))
    .filter((x) => x.items.length > 0);

  /* очередь озвучки = всё, что видно на экране */
  const playlist: PlayItem[] =
    page === "prep"
      ? prepGroups.flatMap(({ rows }) =>
          rows.flatMap((d) => [
            { id: `prep:${d.n}:p`, text: `${d.w} ${d.p}` },
            { id: `prep:${d.n}:e`, text: d.ex },
          ])
        )
      : page === "pv"
        ? pvRows.map((d) => ({ id: `pv:${d.n}`, text: d.w }))
        : cjGroups.flatMap(({ items }) => items.map((it) => ({ id: it.rowKey, text: it.w })));

  const progressKeys = PROGRESS_KEYS[page];
  const doneCount = progressKeys.filter((k) => learned.has(k)).length;
  const pct = Math.round((doneCount / progressKeys.length) * 100);

  const filters =
    page === "prep"
      ? PREP_FILTERS
      : page === "pv"
        ? PV_FILTERS
        : [{ id: "all", label: "Все" }, ...conjunctions.map((c, i) => ({ id: String(i), label: c.cat }))];

  const visibleCount =
    page === "prep"
      ? prepGroups.reduce((s, g) => s + g.rows.length, 0)
      : page === "pv"
        ? pvRows.length
        : cjGroups.reduce((s, g) => s + g.items.length, 0);

  /* ----- разметка ----- */

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-50 via-sky-50 to-amber-50 px-3 py-6 text-slate-800 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* шапка */}
        <header className="text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-violet-700 shadow-sm ring-1 ring-violet-100">
            🎧 Тренажёр английского
          </div>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">English Trainer</h1>
          <p className="mt-1 text-sm text-slate-500">
            Нажмите 🔊 — озвучка английского. Включите «режим проверки», чтобы сначала вспомнить перевод.
          </p>
        </header>

        {/* вкладки */}
        <nav className="flex flex-wrap justify-center gap-2">
          {PAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => changePage(p.id)}
              className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${
                page === p.id
                  ? "bg-violet-600 text-white shadow-lg shadow-violet-200"
                  : "bg-white text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-violet-50"
              }`}
            >
              {p.label}
            </button>
          ))}
        </nav>

        {/* панель управления */}
        <section className="space-y-3 rounded-2xl bg-white/90 p-4 shadow-md ring-1 ring-slate-200 backdrop-blur">
          {!supported && (
            <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              Ваш браузер не поддерживает озвучку. Откройте страницу в Chrome, Edge или Safari.
            </div>
          )}

          {/* акцент, скорость */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-16 text-xs font-bold uppercase text-slate-400">Акцент</span>
            {ACCENTS.map((a) => (
              <Chip key={a.code} active={accent === a.code} onClick={() => changeAccent(a.code)}>
                {a.flag} {a.label}
              </Chip>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-16 text-xs font-bold uppercase text-slate-400">Темп</span>
            {SPEEDS.map((s) => (
              <Chip key={s.v} active={rate === s.v} onClick={() => setRate(s.v)}>
                {s.label}
              </Chip>
            ))}
          </div>

          {/* голос */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-16 text-xs font-bold uppercase text-slate-400">Голос</span>
            <select
              value={activeVoiceURI}
              onChange={(e) => setVoiceURI(e.target.value)}
              className="max-w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 sm:max-w-md"
            >
              <option value="">Авто — {autoVoice ? `${autoVoice.name}` : "системный"}</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={testVoice}
              disabled={!supported}
              className="rounded-lg bg-violet-100 px-3 py-1.5 text-xs font-bold text-violet-700 hover:bg-violet-200 disabled:opacity-50"
            >
              ▶ Проверить голос
            </button>
            {supported && voices.length === 0 && (
              <span className="text-xs text-amber-600">Голоса загружаются… Если их нет, попробуйте Chrome или Edge.</span>
            )}
            {supported && voices.length > 0 && !autoVoice && (
              <span className="text-xs text-amber-600">Английских голосов не найдено.</span>
            )}
          </div>

          {/* поиск и переключатели */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск: слово или перевод…"
              className="min-w-[200px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none ring-violet-300 focus:ring-2"
            />
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-200">
              <input
                type="checkbox"
                checked={hideRu}
                onChange={toggleHide}
                className="h-4 w-4 accent-violet-600"
              />
              Режим проверки
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-200">
              <input
                type="checkbox"
                checked={hideLearned}
                onChange={(e) => setHideLearned(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              Скрыть «Знаю»
            </label>
          </div>

          {/* фильтры раздела */}
          <div className="flex flex-wrap gap-1.5">
            {filters.map((f) => (
              <Chip key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)}>
                {f.label}
              </Chip>
            ))}
          </div>

          {/* озвучка и прогресс */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={isPlaying ? stopAll : () => playQueue(playlist)}
              disabled={!supported || (!isPlaying && playlist.length === 0)}
              className={`rounded-full px-4 py-2 text-sm font-bold text-white shadow transition disabled:opacity-50 ${
                isPlaying ? "bg-rose-500 hover:bg-rose-600" : "bg-emerald-500 hover:bg-emerald-600"
              }`}
            >
              {isPlaying ? "⏹ Стоп" : `▶ Озвучить видимое (${playlist.length})`}
            </button>
            <div className="flex min-w-[200px] flex-1 items-center gap-2 text-xs text-slate-600">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
              </div>
              <span className="whitespace-nowrap font-semibold">
                Выучено {doneCount} / {progressKeys.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Сбросить отметки «Знаю» во всех разделах?")) setLearnedArr([]);
              }}
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100"
            >
              Сбросить
            </button>
          </div>
          <p className="text-xs text-slate-400">
            Показано: {visibleCount}. Отметьте ✓ выученные фразы. В режиме проверки нажмите на перевод, чтобы открыть его.
          </p>
        </section>

        {/* ===== ПРЕДЛОГИ ===== */}
        {page === "prep" && (
          <div className="space-y-5">
            {prepGroups.map(({ g, rows }) => {
              const s = GROUP_STYLE[g];
              const groupDone = rows.filter((d) => learned.has(`prep:${d.n}`)).length;
              return (
                <Section
                  key={g}
                  title={s.title}
                  badge={s.badge}
                  badgeCls={s.chip}
                  tint={s.tint}
                  done={groupDone}
                  total={rows.length}
                >
                  <table className="w-full min-w-[640px] text-sm">
                    <thead className="bg-slate-50/60">
                      <tr>
                        <TH className="w-12">№</TH>
                        <TH className="w-[22%]">English</TH>
                        <TH className="w-[22%]">Перевод</TH>
                        <TH>Пример</TH>
                        <TH className="w-16 text-center">Знаю</TH>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((d) => {
                        const key = `prep:${d.n}`;
                        const done = learned.has(key);
                        const hid = isHidden(key);
                        return (
                          <tr
                            key={key}
                            className={`border-t border-slate-100 align-top transition hover:bg-slate-50 ${
                              done ? "bg-emerald-50/50" : ""
                            }`}
                          >
                            <td className={`border-l-4 ${s.border} px-3 py-3 font-mono text-xs text-slate-400`}>
                              {d.n}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`font-semibold ${done ? "text-slate-400" : "text-slate-900"}`}>
                                  {d.w}
                                </span>
                                <span
                                  className={`rounded-md px-1.5 py-0.5 text-xs font-extrabold uppercase text-white ${s.chip}`}
                                >
                                  {d.p}
                                </span>
                                <SpeakBtn
                                  active={playingId === `${key}:p`}
                                  label="Озвучить фразу"
                                  onClick={() => playOne(`${key}:p`, `${d.w} ${d.p}`)}
                                />
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <Ru hidden={hid} onToggle={() => toggleReveal(key)} className="font-medium text-slate-700">
                                {d.r}
                              </Ru>
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-start gap-2">
                                <SpeakBtn
                                  active={playingId === `${key}:e`}
                                  label="Озвучить пример"
                                  onClick={() => playOne(`${key}:e`, d.ex)}
                                />
                                <div className="min-w-0">
                                  <div className="text-slate-800">
                                    <Highlight
                                      text={d.ex}
                                      word={d.p}
                                      className={`font-bold underline decoration-2 underline-offset-2 ${s.text}`}
                                    />
                                  </div>
                                  <Ru hidden={hid} onToggle={() => toggleReveal(key)} className="mt-0.5 block text-xs text-slate-500">
                                    {d.exr}
                                  </Ru>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3 text-center">
                              <LearnBtn on={done} onClick={() => toggleLearned(key)} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </Section>
              );
            })}
          </div>
        )}

        {/* ===== ФРАЗОВЫЕ ГЛАГОЛЫ ===== */}
        {page === "pv" && (
          <Section
            title="100 Most Important Phrasal Verbs"
            badge="PV"
            badgeCls="bg-fuchsia-500"
            tint="bg-fuchsia-50"
            done={pvRows.filter((d) => learned.has(`pv:${d.n}`)).length}
            total={pvRows.length}
          >
            <table className="w-full min-w-[480px] text-sm">
              <thead className="bg-slate-50/60">
                <tr>
                  <TH className="w-12">№</TH>
                  <TH className="w-[40%]">Phrasal verb</TH>
                  <TH>Перевод</TH>
                  <TH className="w-16 text-center">Знаю</TH>
                </tr>
              </thead>
              <tbody>
                {pvRows.map((d) => {
                  const key = `pv:${d.n}`;
                  const done = learned.has(key);
                  return (
                    <tr
                      key={key}
                      className={`border-t border-slate-100 align-middle transition hover:bg-slate-50 ${
                        done ? "bg-emerald-50/50" : ""
                      }`}
                    >
                      <td className="border-l-4 border-fuchsia-500 px-3 py-2.5 font-mono text-xs text-slate-400">
                        {d.n}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className={`font-semibold ${done ? "text-slate-400" : "text-slate-900"}`}>{d.w}</span>
                          <SpeakBtn
                            active={playingId === key}
                            label="Озвучить"
                            onClick={() => playOne(key, d.w)}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <Ru hidden={isHidden(key)} onToggle={() => toggleReveal(key)} className="text-slate-700">
                          {d.r}
                        </Ru>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <LearnBtn on={done} onClick={() => toggleLearned(key)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Section>
        )}

        {/* ===== СОЮЗЫ ===== */}
        {page === "cj" && (
          <div className="space-y-5">
            {cjGroups.map(({ ci, cat, items }) => (
              <Section
                key={ci}
                title={cat}
                badge="CJ"
                badgeCls="bg-amber-600"
                tint="bg-amber-50"
                done={items.filter((it) => learned.has(it.key)).length}
                total={items.length}
              >
                <table className="w-full min-w-[480px] text-sm">
                  <thead className="bg-slate-50/60">
                    <tr>
                      <TH className="w-[40%]">English</TH>
                      <TH>Перевод</TH>
                      <TH className="w-16 text-center">Знаю</TH>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it) => {
                      const done = learned.has(it.key);
                      return (
                        <tr
                          key={it.rowKey}
                          className={`border-t border-slate-100 align-middle transition hover:bg-slate-50 ${
                            done ? "bg-emerald-50/50" : ""
                          }`}
                        >
                          <td className="border-l-4 border-amber-600 px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className={`font-semibold ${done ? "text-slate-400" : "text-slate-900"}`}>
                                {it.w}
                              </span>
                              <SpeakBtn
                                active={playingId === it.rowKey}
                                label="Озвучить"
                                onClick={() => playOne(it.rowKey, it.w)}
                              />
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <Ru hidden={isHidden(it.key)} onToggle={() => toggleReveal(it.key)} className="text-slate-700">
                              {it.r}
                            </Ru>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <LearnBtn on={done} onClick={() => toggleLearned(it.key)} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Section>
            ))}
          </div>
        )}

        {visibleCount === 0 && (
          <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500 shadow-sm ring-1 ring-slate-200">
            Ничего не найдено. Попробуйте другой запрос или сбросьте фильтры.
          </div>
        )}

        <footer className="pb-8 pt-2 text-center text-xs text-slate-500">
          Совет: учите блоками по 10 и отмечайте ✓. Через 3 дня вернитесь и проверьте себя в «режиме проверки».
        </footer>
      </div>
    </div>
  );
}
