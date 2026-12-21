export type Level = "A1" | "A2" | "B1" | "B2" | "C1";

export type PaletteId =
  | "violet"
  | "sky"
  | "emerald"
  | "amber"
  | "rose"
  | "fuchsia"
  | "blue"
  | "teal"
  | "indigo"
  | "orange"
  | "cyan"
  | "slate"
  | "pink"
  | "lime";

/** Универсальная учебная карточка: выражение/слово + перевод + пример с переводом. */
export interface StudyItem {
  title: string;
  ru: string;
  ex: string;
  exr: string;
  level: Level;
  /** Короткий бейдж: часть речи, формула или регистр («сущ.», «must have + V3», «неформ.»). */
  sub?: string;
  /** Пояснение: оттенок смысла, ловушка, разница между синонимами. */
  note?: string;
  /** Что подсветить в ex, если title — конструкция с многоточием или сокращением. */
  targets?: string[];
  /** Для неправильных глаголов: три основные формы [V1, V2, V3]. */
  forms?: [string, string, string];
}

/** Тематическая группа (урок/тема/блок значений). */
export interface StudyGroup {
  id: string;
  title: string;
  /** Короткая подпись для кнопок-фильтров. */
  shortTitle?: string;
  subtitle?: string;
  badge?: string;
  accent: PaletteId;
  items: StudyItem[];
}

/** Ключ прогресса «Знаю» для карточки внутри тематической группы (уникален по всему набору). */
export function studyItemKey(group: StudyGroup, item: StudyItem): string {
  return `${group.id}:${item.title}`;
}
