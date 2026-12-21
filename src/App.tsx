import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { PREP_ORDER, conjunctions, phrasalVerbs, prepGroupOf, prepositions, type PrepGroup } from "./data";
import { phrasesData } from "./data/phrases";
import { vocabData } from "./data/vocab";
import { irregularData } from "./data/irregular";
import { modalData } from "./data/modal";
import { magicData } from "./data/magic";
import type { Level, StudyGroup, StudyItem } from "./data/types";
import { studyItemKey } from "./data/types";
import { LEVELS } from "./palette";
import StudyGroupView, { groupPlaylist, type PlayItem, type VisibleStudyGroup } from "./components/StudyGroupView";
import { Chip, Highlight, LearnBtn, Ru, SectionShell, SpeakBtn, cleanSpoken } from "./components/ui";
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

type Page = "prep" | "pv" | "cj" | "phr" | "voc" | "iv" | "mod" | "mag";

const PAGES: { id: Page; label: string }[] = [
  { id: "prep", label: "Предлоги · 100" },
  { id: "pv", label: "Фразовые глаголы · 100" },
  { id: "cj", label: "Союзы" },
  { id: "phr", label: "Фразы · 300" },
  { id: "voc", label: "Слова · 600" },
  { id: "iv", label: "Неправильные · 200" },
  { id: "mod", label: "Модальные · 90" },
  { id: "mag", label: "Магические · 300" },
];

const STUDY_GROUPS_BY_PAGE: Record<Page, StudyGroup[]> = {
  prep: [],
  pv: [],
  cj: [],
  phr: phrasesData,
  voc: vocabData,
  iv: irregularData,
  mod: modalData,
  mag: magicData,
};

const PAGE_INTRO: Partial<Record<Page, string>> = {
  phr:
    "300 живых разговорных фраз в 15 ситуациях — от знакомства и ресторана до телефона и чувств. У каждой фразы есть перевод и пример в контексте.",
  voc:
    "600 частотных слов по 20 темам: дом, еда, работа, путешествия, эмоции, глаголы, прилагательные и наречия. Бейдж рядом со словом показывает часть речи, цветной код — уровень (A1–C1).",
  iv:
    "200 неправильных глаголов, разложенных по типам изменения форм: AAA (не меняются), ABA (вернулась 1-я форма), ABB и ABC. Учите три формы V1–V2–V3 блоками и слушайте их одним нажатием 🔊. Поиск находит и по формам — попробуйте ввести went!",
  mod:
    "90 модальных глаголов и конструкций по смыслам: способность, разрешение, обязанность и запрет, советы, вероятность, будущее и условия. Читайте подсказки «💡» — там объяснены главные ловушки (например, mustn't против don't have to).",
  mag:
    "«Магические» глаголы — 15 базовых глаголов (get, have, make, do, take, go, come, give, keep, put, set, let, look, turn, run), по 20 самых нужных смыслов и сочетаний у каждого. Знание этих 15 глаголов открывает огромную часть разговорной речи!",
};

const GROUP_STYLE: Record<PrepGroup, { title: string; badge: string; chip: string; border: string; text: string; tint: string }> = {
  of: { title: "OF — чувства и состояния", badge: "OF", chip: "bg-red-500", border: "border-red-500", text: "text-red-600", tint: "bg-red-50" },
  on: { title: "ON — фокус, опора, темы", badge: "ON", chip: "bg-amber-500", border: "border-amber-500", text: "text-amber-600", tint: "bg-amber-50" },
  in: { title: "IN — участие, вера, успех", badge: "IN", chip: "bg-emerald-500", border: "border-emerald-500", text: "text-emerald-600", tint: "bg-emerald-50" },
  to: { title: "TO — направление, отношение", badge: "TO", chip: "bg-blue-500", border: "border-blue-500", text: "text-blue-600", tint: "bg-blue-50" },
  for: { title: "FOR — цель, причина, ожидание", badge: "FOR", chip: "bg-violet-500", border: "border-violet-500", text: "text-violet-600", tint: "bg-violet-50" },
  other: { title: "FROM · WITH · ABOUT · AT — прочие", badge: "ЕЩЁ", chip: "bg-pink-500", border: "border-pink-500", text: "text-pink-600", tint: "bg-pink-50" },
};

const PREP_FILTERS: { id: string; label: string }[] = [
  { id: "all", label: "Все" },
  ...PREP_ORDER.map((g) => ({
    id: g,
    label: GROUP_STYLE[g].badge === "ЕЩЁ" ? "Другие" : GROUP_STYLE[g].badge,
  })),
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

/** Ключи прогресса «Знаю» для каждого раздела (старые ключи сохранены один в один). */
const PROGRESS_KEYS: Record<Page, string[]> = {
  prep: prepositions.map((d) => `prep:${d.n}`),
  pv: phrasalVerbs.map((d) => `pv:${d.n}`),
  cj: [...new Set(conjunctions.flatMap((c) => c.items.map((i) => `cj:${i.w}`)))],
  phr: phrasesData.flatMap((g) => g.items.map((it) => studyItemKey(g, it))),
  voc: vocabData.flatMap((g) => g.items.map((it) => studyItemKey(g, it))),
  iv: irregularData.flatMap((g) => g.items.map((it) => studyItemKey(g, it))),
  mod: modalData.flatMap((g) => g.items.map((it) => studyItemKey(g, it))),
  mag: magicData.flatMap((g) => g.items.map((it) => studyItemKey(g, it))),
};

const matches = (q: string, fields: string[]) =>
  !q || fields.some((f) => f.toLowerCase().includes(q));

function studyFields(it: StudyItem): string[] {
  return [it.title, it.ru, it.sub ?? "", it.note ?? "", it.ex, it.exr, (it.forms ?? []).join(" ")];
}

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
  const [levelFilter, setLevelFilter] = useState<"all" | Level>("all");

  const [playingId, setPlayingId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const tokenRef = useRef(0);

  const learned = useMemo(() => new Set(learnedArr), [learnedArr]);
  const supported = isSpeechSupported();
  const q = query.trim().toLowerCase();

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
    setLevelFilter("all");
    setRevealed(new Set());
  };

  const changeAccent = (code: Accent) => {
    setAccent(code);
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
      allRows: prepositions.filter((d) => prepGroupOf(d.p) === g),
      rows: prepositions.filter(
        (d) =>
          prepGroupOf(d.p) === g &&
          matches(q, [d.w, d.p, d.r, d.ex, d.exr]) &&
          !(hideLearned && learned.has(`prep:${d.n}`))
      ),
    }))
    .filter((x) => x.rows.length > 0);

  const pvInRange = (n: number) =>
    filter === "all" || (filter === "1-50" ? n <= 50 : filter === "51-100" ? n > 50 : true);

  const pvRows = phrasalVerbs.filter(
    (d) =>
      pvInRange(d.n) &&
      matches(q, [d.w, d.r, d.ex, d.exr]) &&
      !(hideLearned && learned.has(`pv:${d.n}`))
  );

  const pvHalves = [
    { id: "1-50", title: "Фразовые глаголы · 1–50", allRows: phrasalVerbs.filter((d) => d.n <= 50) },
    { id: "51-100", title: "Фразовые глаголы · 51–100", allRows: phrasalVerbs.filter((d) => d.n > 50) },
  ].filter((h) => filter === "all" || filter === h.id);

  const cjGroups = conjunctions
    .map((c, ci) => ({
      ci,
      cat: c.cat,
      allItems: c.items.map((it) => ({ ...it, key: `cj:${it.w}` })),
      items: c.items
        .map((it, ii) => ({ ...it, rowKey: `cj-${ci}-${ii}`, key: `cj:${it.w}` }))
        .filter(
          (it) =>
            matches(q, [it.w, it.r, it.ex, it.exr]) &&
            !(hideLearned && learned.has(it.key))
        ),
    }))
    .filter((x) => filter === "all" || filter === String(x.ci))
    .filter((x) => x.items.length > 0);

  const studyGroups: StudyGroup[] = STUDY_GROUPS_BY_PAGE[page];
  const hasLevels = studyGroups.length > 0;

  const visibleStudyGroups: VisibleStudyGroup[] = studyGroups
    .filter((g) => filter === "all" || filter === g.id)
    .map((g) => ({
      group: g,
      items: g.items.filter(
        (it) =>
          (levelFilter === "all" || it.level === levelFilter) &&
          matches(q, studyFields(it)) &&
          !(hideLearned && learned.has(studyItemKey(g, it)))
      ),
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
        ? pvRows.flatMap((d) => [
            { id: `pv:${d.n}:w`, text: d.w },
            { id: `pv:${d.n}:e`, text: d.ex },
          ])
        : page === "cj"
          ? cjGroups.flatMap(({ items }) =>
              items.flatMap((it) => [
                { id: `${it.rowKey}:w`, text: cleanSpoken(it.w) },
                { id: `${it.rowKey}:e`, text: it.ex },
              ])
            )
          : visibleStudyGroups.flatMap((vg) => groupPlaylist(vg));

  const progressKeys = PROGRESS_KEYS[page];
  const doneCount = progressKeys.filter((k) => learned.has(k)).length;
  const pct = progressKeys.length ? Math.round((doneCount / progressKeys.length) * 100) : 0;

  const filters =
    page === "prep"
      ? PREP_FILTERS
      : page === "pv"
        ? PV_FILTERS
        : page === "cj"
          ? [
              { id: "all", label: "Все" },
              ...conjunctions.map((c, i) => ({ id: String(i), label: c.cat.split(" (")[0] })),
            ]
          : [
              { id: "all", label: "Все" },
              ...studyGroups.map((g) => ({ id: g.id, label: g.shortTitle || g.title })),
            ];

  const visibleCount =
    page === "prep"
      ? prepGroups.reduce((s, g) => s + g.rows.length, 0)
      : page === "pv"
        ? pvRows.length
        : page === "cj"
          ? cjGroups.reduce((s, g) => s + g.items.length, 0)
          : visibleStudyGroups.reduce((s, g) => s + g.items.length, 0);

  const intro = PAGE_INTRO[page];

  /* ----- разметка ----- */

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-50 via-sky-50 to-amber-50 px-2.5 py-4 text-slate-800 sm:px-6 sm:py-6">
      <div className="mx-auto max-w-5xl space-y-4 sm:space-y-5">
        {/* шапка */}
        <header className="text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1 text-xs font-semibold text-violet-700 shadow-sm ring-1 ring-violet-100">
            🎧 Тренажёр английского
          </div>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            English Trainer
          </h1>
          <p className="mt-1 px-2 text-xs text-slate-500 sm:text-sm">
            Слова, фразы, глаголы, модальные, предлоги и союзы — с переводами, примерами и озвучкой. Нажмите 🔊 или включите «режим проверки».
          </p>
        </header>

        {/* вкладки */}
        <nav className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
          {PAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => changePage(p.id)}
              className={`rounded-full px-3 py-2 text-xs font-bold transition sm:px-4 sm:py-2.5 sm:text-sm ${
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
        <section className="space-y-3 rounded-2xl bg-white/90 p-3.5 shadow-md ring-1 ring-slate-200 backdrop-blur sm:p-4">
          {!supported && (
            <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              Ваш браузер не поддерживает озвучку. Откройте страницу в Chrome, Edge или Safari.
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="w-14 shrink-0 text-xs font-bold uppercase text-slate-400 sm:w-16">Акцент</span>
            {ACCENTS.map((a) => (
              <Chip key={a.code} active={accent === a.code} onClick={() => changeAccent(a.code)}>
                {a.flag} {a.label}
              </Chip>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="w-14 shrink-0 text-xs font-bold uppercase text-slate-400 sm:w-16">Темп</span>
            {SPEEDS.map((s) => (
              <Chip key={s.v} active={rate === s.v} onClick={() => setRate(s.v)}>
                {s.label}
              </Chip>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="w-14 shrink-0 text-xs font-bold uppercase text-slate-400 sm:w-16">Голос</span>
            <select
              value={activeVoiceURI}
              onChange={(e) => setVoiceURI(e.target.value)}
              className="min-w-0 max-w-full flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 sm:max-w-md"
            >
              <option value="">Авто — {autoVoice ? autoVoice.name : "системный"}</option>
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
              className="shrink-0 rounded-lg bg-violet-100 px-3 py-1.5 text-xs font-bold text-violet-700 hover:bg-violet-200 disabled:opacity-50"
            >
              ▶ Проверить голос
            </button>
            {supported && voices.length === 0 && (
              <span className="text-xs text-amber-600">
                Голоса загружаются… Если их нет, попробуйте Chrome или Edge.
              </span>
            )}
            {supported && voices.length > 0 && !autoVoice && (
              <span className="text-xs text-amber-600">Английских голосов не найдено.</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск на русском или английском…"
              className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none ring-violet-300 focus:ring-2 sm:w-auto sm:min-w-[200px] sm:flex-1"
            />
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-2.5 py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-200 sm:px-3">
                <input
                  type="checkbox"
                  checked={hideRu}
                  onChange={toggleHide}
                  className="h-4 w-4 accent-violet-600"
                />
                Режим проверки
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-2.5 py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-200 sm:px-3">
                <input
                  type="checkbox"
                  checked={hideLearned}
                  onChange={(e) => setHideLearned(e.target.checked)}
                  className="h-4 w-4 accent-emerald-600"
                />
                Скрыть «Знаю»
              </label>
            </div>
          </div>

          {/* фильтры групп/категорий */}
          <div className="flex flex-wrap gap-1.5">
            {filters.map((f) => (
              <Chip key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)}>
                {f.label}
              </Chip>
            ))}
          </div>

          {/* фильтр уровней для новых словарей */}
          {hasLevels && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
              <span className="mr-1 text-xs font-bold uppercase text-slate-400">Уровень</span>
              <Chip active={levelFilter === "all"} onClick={() => setLevelFilter("all")}>
                Все
              </Chip>
              {LEVELS.map((lv) => (
                <Chip key={lv} active={levelFilter === lv} onClick={() => setLevelFilter(lv)}>
                  {lv}
                </Chip>
              ))}
            </div>
          )}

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
            <div className="flex min-w-[160px] flex-1 items-center gap-2 text-xs text-slate-600">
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
            Показано карточек: {visibleCount}. Отмечайте ✓ выученное. В «режиме проверки» нажмите на скрытый русский текст, чтобы открыть перевод и подсказки карточки.
          </p>
        </section>

        {intro && (
          <div className="rounded-2xl bg-violet-50/90 px-4 py-3 text-xs leading-relaxed text-violet-950 ring-1 ring-violet-100 sm:text-sm">
            {intro}
          </div>
        )}

        {/* ===== ПРЕДЛОГИ ===== */}
        {page === "prep" && (
          <div className="space-y-5">
            {prepGroups.map(({ g, allRows, rows }) => {
              const s = GROUP_STYLE[g];
              const groupDone = allRows.filter((d) => learned.has(`prep:${d.n}`)).length;
              return (
                <SectionShell
                  key={g}
                  title={s.title}
                  badge={s.badge}
                  badgeCls={s.chip}
                  tint={s.tint}
                  done={groupDone}
                  total={allRows.length}
                >
                  {rows.map((d) => {
                    const key = `prep:${d.n}`;
                    const done = learned.has(key);
                    return (
                      <article
                        key={key}
                        className={`border-l-4 ${s.border} px-3.5 py-3.5 transition hover:bg-slate-50/70 sm:px-4 ${
                          done ? "bg-emerald-50/40" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`text-base font-bold sm:text-lg ${done ? "text-slate-500" : "text-slate-900"}`}>
                                {d.w}
                              </span>
                              <span className={`rounded-md px-2 py-0.5 text-xs font-extrabold uppercase text-white ${s.chip}`}>
                                {d.p}
                              </span>
                              <SpeakBtn
                                active={playingId === `${key}:p`}
                                label="Озвучить слово с предлогом"
                                onClick={() => playOne(`${key}:p`, `${d.w} ${d.p}`)}
                              />
                            </div>
                            <div className="mt-1.5">
                              <Ru
                                hidden={isHidden(key)}
                                onToggle={() => toggleReveal(key)}
                                className="font-medium text-slate-700"
                              >
                                {d.r}
                              </Ru>
                            </div>
                          </div>
                          <LearnBtn on={done} onClick={() => toggleLearned(key)} />
                        </div>
                        <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-slate-50 px-2.5 py-2">
                          <SpeakBtn
                            active={playingId === `${key}:e`}
                            label="Озвучить пример"
                            onClick={() => playOne(`${key}:e`, d.ex)}
                          />
                          <div className="min-w-0 flex-1 pt-0.5">
                            <div className="text-sm leading-snug text-slate-800">
                              <Highlight text={d.ex} words={[d.p]} className={`font-bold underline decoration-2 underline-offset-2 ${s.text}`} />
                            </div>
                            <Ru
                              hidden={isHidden(key)}
                              onToggle={() => toggleReveal(key)}
                              className="mt-1 block text-xs leading-snug text-slate-500 sm:text-sm"
                            >
                              {d.exr}
                            </Ru>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </SectionShell>
              );
            })}
          </div>
        )}

        {/* ===== ФРАЗОВЫЕ ГЛАГОЛЫ ===== */}
        {page === "pv" && (
          <div className="space-y-5">
            {pvHalves.map((h) => {
              const visibleRows = pvRows.filter((d) => h.allRows.some((r) => r.n === d.n));
              if (visibleRows.length === 0) return null;
              const doneAll = h.allRows.filter((d) => learned.has(`pv:${d.n}`)).length;
              return (
                <SectionShell
                  key={h.id}
                  title={h.title}
                  badge="PV"
                  badgeCls="bg-fuchsia-500"
                  tint="bg-fuchsia-50"
                  done={doneAll}
                  total={h.allRows.length}
                >
                  {visibleRows.map((d) => {
                    const key = `pv:${d.n}`;
                    const done = learned.has(key);
                    return (
                      <article
                        key={key}
                        className={`border-l-4 border-fuchsia-500 px-3.5 py-3.5 transition hover:bg-slate-50/70 sm:px-4 ${
                          done ? "bg-emerald-50/40" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs text-slate-400">{d.n}.</span>
                              <span className={`text-base font-bold sm:text-lg ${done ? "text-slate-500" : "text-slate-900"}`}>
                                {d.w}
                              </span>
                              <SpeakBtn
                                active={playingId === `${key}:w`}
                                label="Озвучить фразовый глагол"
                                onClick={() => playOne(`${key}:w`, d.w)}
                              />
                            </div>
                            <div className="mt-1.5">
                              <Ru
                                hidden={isHidden(key)}
                                onToggle={() => toggleReveal(key)}
                                className="font-medium text-slate-700"
                              >
                                {d.r}
                              </Ru>
                            </div>
                          </div>
                          <LearnBtn on={done} onClick={() => toggleLearned(key)} />
                        </div>
                        <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-slate-50 px-2.5 py-2">
                          <SpeakBtn
                            active={playingId === `${key}:e`}
                            label="Озвучить пример"
                            onClick={() => playOne(`${key}:e`, d.ex)}
                          />
                          <div className="min-w-0 flex-1 pt-0.5">
                            <div className="text-sm leading-snug text-slate-800">
                              <Highlight
                                text={d.ex}
                                words={d.targets ?? [d.w]}
                                className="font-bold text-fuchsia-700 underline decoration-2 underline-offset-2"
                              />
                            </div>
                            <Ru
                              hidden={isHidden(key)}
                              onToggle={() => toggleReveal(key)}
                              className="mt-1 block text-xs leading-snug text-slate-500 sm:text-sm"
                            >
                              {d.exr}
                            </Ru>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </SectionShell>
              );
            })}
          </div>
        )}

        {/* ===== СОЮЗЫ ===== */}
        {page === "cj" && (
          <div className="space-y-5">
            {cjGroups.map(({ ci, cat, allItems, items }) => (
              <SectionShell
                key={ci}
                title={cat}
                badge="CJ"
                badgeCls="bg-amber-600"
                tint="bg-amber-50"
                done={allItems.filter((it) => learned.has(it.key)).length}
                total={allItems.length}
              >
                {items.map((it) => {
                  const done = learned.has(it.key);
                  const hid = isHidden(it.key);
                  return (
                    <article
                      key={it.rowKey}
                      className={`border-l-4 border-amber-600 px-3.5 py-3.5 transition hover:bg-slate-50/70 sm:px-4 ${
                        done ? "bg-emerald-50/40" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`text-base font-bold sm:text-lg ${done ? "text-slate-500" : "text-slate-900"}`}>
                              {it.w}
                            </span>
                            <SpeakBtn
                              active={playingId === `${it.rowKey}:w`}
                              label="Озвучить союз"
                              onClick={() => playOne(`${it.rowKey}:w`, cleanSpoken(it.w))}
                            />
                          </div>
                          <div className="mt-1.5">
                            <Ru
                              hidden={hid}
                              onToggle={() => toggleReveal(it.key)}
                              className="font-medium text-slate-700"
                            >
                              {it.r}
                            </Ru>
                          </div>
                        </div>
                        <LearnBtn on={done} onClick={() => toggleLearned(it.key)} />
                      </div>
                      <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-slate-50 px-2.5 py-2">
                        <SpeakBtn
                          active={playingId === `${it.rowKey}:e`}
                          label="Озвучить пример"
                          onClick={() => playOne(`${it.rowKey}:e`, it.ex)}
                        />
                        <div className="min-w-0 flex-1 pt-0.5">
                          <div className="text-sm leading-snug text-slate-800">
                            <Highlight
                              text={it.ex}
                              words={it.targets ?? [it.w]}
                              className="font-bold text-amber-700 underline decoration-2 underline-offset-2"
                            />
                          </div>
                          <Ru
                            hidden={hid}
                            onToggle={() => toggleReveal(it.key)}
                            className="mt-1 block text-xs leading-snug text-slate-500 sm:text-sm"
                          >
                            {it.exr}
                          </Ru>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </SectionShell>
            ))}
          </div>
        )}

        {/* ===== НОВЫЕ РАЗДЕЛЫ (StudyGroup[]) ===== */}
        {hasLevels && (
          <StudyGroupView
            visibleGroups={visibleStudyGroups}
            playingId={playingId}
            learned={learned}
            isHidden={isHidden}
            onToggleReveal={toggleReveal}
            onToggleLearned={toggleLearned}
            onPlayOne={playOne}
            onPlayMany={playQueue}
            isPlaying={isPlaying}
          />
        )}

        {visibleCount === 0 && (
          <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500 shadow-sm ring-1 ring-slate-200">
            Ничего не найдено. Попробуйте другой запрос или сбросьте фильтры (группы и уровни — на кнопке «Все»).
          </div>
        )}

        <footer className="pb-8 pt-2 text-center text-xs text-slate-500">
          Совет: учите блоками по 10–15 слов, слушайте примеры и отмечайте ✓. Через 2–3 дня проверьте себя в «режиме проверки».
        </footer>
      </div>
    </div>
  );
}
