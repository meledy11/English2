import type { StudyGroup, StudyItem } from "../data/types";
import { studyItemKey } from "../data/types";
import { LEVEL_STYLE, PALETTES } from "../palette";
import { Highlight, LearnBtn, Ru, SectionShell, SpeakBtn, cleanSpoken } from "./ui";

export interface VisibleStudyGroup {
  group: StudyGroup;
  items: StudyItem[];
}

export interface PlayItem {
  id: string;
  text: string;
}

/** Как озвучивать английскую часть карточки одним нажатием 🔊 */
export function mainSpeech(item: StudyItem): string {
  if (item.forms) {
    return item.forms.map((f) => f.replace(/\s*\/\s*/g, ", ")).join(", ");
  }
  return cleanSpoken(item.title);
}

/** Какие шаги добавляются в очередь «Озвучить видимое» для видимого элемента */
export function studyQueueFor(group: StudyGroup, item: StudyItem): PlayItem[] {
  const key = studyItemKey(group, item);
  return [
    { id: `${key}:t`, text: mainSpeech(item) },
    { id: `${key}:e`, text: item.ex },
  ];
}

export function groupPlaylist(vg: VisibleStudyGroup): PlayItem[] {
  return vg.items.flatMap((it) => studyQueueFor(vg.group, it));
}

export default function StudyGroupView({
  visibleGroups,
  playingId,
  learned,
  isHidden,
  onToggleReveal,
  onToggleLearned,
  onPlayOne,
  onPlayMany,
  isPlaying,
}: {
  visibleGroups: VisibleStudyGroup[];
  playingId: string | null;
  learned: Set<string>;
  isHidden: (key: string) => boolean;
  onToggleReveal: (key: string) => void;
  onToggleLearned: (key: string) => void;
  onPlayOne: (id: string, text: string) => void;
  onPlayMany: (items: PlayItem[]) => void;
  isPlaying: boolean;
}) {
  return (
    <div className="space-y-5">
      {visibleGroups.map((vg) => {
        const { group, items } = vg;
        const pal = PALETTES[group.accent];
        const doneAll = group.items.filter((it) => learned.has(studyItemKey(group, it))).length;
        const qItems = groupPlaylist(vg);
        return (
          <SectionShell
            key={group.id}
            title={group.title}
            subtitle={group.subtitle}
            badge={group.badge ?? String(group.items.length)}
            badgeCls={pal.chip}
            tint={pal.tint}
            done={doneAll}
            total={group.items.length}
            extra={
              qItems.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onPlayMany(qItems)}
                  className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-slate-700 ring-1 ring-slate-200 transition hover:bg-violet-50 hover:text-violet-700"
                  title="Озвучить видимые карточки этой группы по порядку"
                >
                  {isPlaying ? "🔊 Слушаем…" : "▶ Слушать"}
                </button>
              ) : undefined
            }
          >
            {items.map((it) => {
              const key = studyItemKey(group, it);
              const done = learned.has(key);
              const hid = isHidden(key);
              const tId = `${key}:t`;
              const eId = `${key}:e`;
              return (
                <article
                  key={key}
                  className={`border-l-4 ${pal.border} px-3.5 py-3.5 transition hover:bg-slate-50/70 sm:px-4 ${
                    done ? "bg-emerald-50/40" : ""
                  }`}
                >
                  {it.forms ? (
                    <div>
                      <div className="flex items-start gap-2">
                        <div className="grid min-w-0 flex-1 grid-cols-3 gap-2 rounded-xl bg-slate-50 px-2.5 py-2 ring-1 ring-slate-100">
                          {(["V1", "V2", "V3"] as const).map((label, idx) => (
                            <div key={label} className="min-w-0">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                {label}
                              </div>
                              <div
                                className={`mt-0.5 break-words text-sm font-extrabold leading-tight sm:text-base ${
                                  idx === 0 ? pal.text : "text-slate-900"
                                } ${done && idx === 0 ? "opacity-75" : ""}`}
                              >
                                {it.forms![idx]}
                              </div>
                            </div>
                          ))}
                        </div>
                        <SpeakBtn
                          active={playingId === tId}
                          label="Озвучить три формы глагола"
                          onClick={() => onPlayOne(tId, mainSpeech(it))}
                        />
                        <LearnBtn on={done} onClick={() => onToggleLearned(key)} />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Ru
                          hidden={hid}
                          onToggle={() => onToggleReveal(key)}
                          className="text-sm font-semibold text-slate-800 sm:text-base"
                        >
                          {it.ru}
                        </Ru>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${LEVEL_STYLE[it.level]}`}
                        >
                          {it.level}
                        </span>
                        {it.sub && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-500">
                            тип {it.sub}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-base font-bold leading-snug sm:text-lg ${
                              done ? "text-slate-500" : "text-slate-900"
                            }`}
                          >
                            {it.title}
                          </span>
                          <SpeakBtn
                            active={playingId === tId}
                            label="Озвучить английское"
                            onClick={() => onPlayOne(tId, mainSpeech(it))}
                          />
                          {it.sub && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                              {it.sub}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5">
                          <Ru
                            hidden={hid}
                            onToggle={() => onToggleReveal(key)}
                            className="text-sm font-medium text-slate-700 sm:text-base"
                          >
                            {it.ru}
                          </Ru>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${LEVEL_STYLE[it.level]}`}>
                          {it.level}
                        </span>
                        <LearnBtn on={done} onClick={() => onToggleLearned(key)} />
                      </div>
                    </div>
                  )}

                  <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-slate-50 px-2.5 py-2">
                    <SpeakBtn
                      active={playingId === eId}
                      label="Озвучить пример"
                      onClick={() => onPlayOne(eId, it.ex)}
                    />
                    <div className="min-w-0 flex-1 pt-0.5">
                      <div className="text-sm leading-snug text-slate-800">
                        <Highlight
                          text={it.ex}
                          words={it.targets ?? [it.title]}
                          className={`font-bold underline decoration-2 underline-offset-2 ${pal.text}`}
                        />
                      </div>
                      <Ru
                        hidden={hid}
                        onToggle={() => onToggleReveal(key)}
                        className="mt-1 block text-xs leading-snug text-slate-500 sm:text-sm"
                      >
                        {it.exr}
                      </Ru>
                    </div>
                  </div>

                  {it.note && (
                    <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50/80 px-2.5 py-1.5 text-xs leading-relaxed text-slate-600">
                      <span className="shrink-0">💡</span>
                      <Ru
                        hidden={hid}
                        onToggle={() => onToggleReveal(key)}
                      >
                        {it.note}
                      </Ru>
                    </div>
                  )}
                </article>
              );
            })}
          </SectionShell>
        );
      })}
    </div>
  );
}
