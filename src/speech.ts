// Озвучка английского через Web Speech API.
// Главное: явно выбираем АНГЛИЙСКИЙ голос (а не системный по умолчанию),
// предпочитаем «натуральные» / облачные голоса и дожидаемся загрузки списка голосов.

export type Accent = "en-GB" | "en-US" | "en-AU";

export const ACCENTS: { code: Accent; label: string; flag: string }[] = [
  { code: "en-GB", label: "Британский", flag: "🇬🇧" },
  { code: "en-US", label: "Американский", flag: "🇺🇸" },
  { code: "en-AU", label: "Австралийский", flag: "🇦🇺" },
];

export const isSpeechSupported = (): boolean =>
  typeof window !== "undefined" &&
  "speechSynthesis" in window &&
  "SpeechSynthesisUtterance" in window;

/** Все английские голоса, установленные в системе/браузере */
export function getEnglishVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith("en"));
}

/** Чем выше оценка, тем естественнее звучит голос */
function scoreVoice(v: SpeechSynthesisVoice, accent: Accent): number {
  const lang = v.lang.toLowerCase().replace("_", "-");
  const name = v.name.toLowerCase();
  let s = 0;
  if (lang === accent.toLowerCase()) s += 100; // совпадение акцента
  else s += 40; // любой другой английский лучше, чем русский/системный
  if (/natural|neural/.test(name)) s += 60; // Microsoft "Natural" голоса
  if (/premium|enhanced/.test(name)) s += 30;
  if (/google/.test(name)) s += 30; // облачные голоса Chrome
  if (/online/.test(name)) s += 25;
  if (/microsoft/.test(name)) s += 20;
  if (!v.localService) s += 15; // сетевые голоса обычно качественнее
  return s;
}

/** Подбор лучшего голоса для акцента (или выбранного вручную) */
export function pickVoice(accent: Accent, voiceURI?: string): SpeechSynthesisVoice | null {
  const voices = getEnglishVoices();
  if (voiceURI) {
    const manual = voices.find((v) => v.voiceURI === voiceURI);
    if (manual) return manual;
  }
  if (!voices.length) return null;
  return voices.reduce((best, v) => (scoreVoice(v, accent) > scoreVoice(best, accent) ? v : best));
}

export interface SpeakOptions {
  accent: Accent;
  rate: number;
  voiceURI?: string;
  onend?: () => void;
  onerror?: () => void;
}

let activeUtterance: SpeechSynthesisUtterance | null = null;

export function speak(text: string, opts: SpeakOptions): void {
  if (!isSpeechSupported()) {
    opts.onerror?.();
    return;
  }
  const synth = window.speechSynthesis;
  synth.cancel();

  const u = new SpeechSynthesisUtterance(text);
  const voice = pickVoice(opts.accent, opts.voiceURI);
  u.lang = voice?.lang ?? opts.accent;
  if (voice) u.voice = voice;
  u.rate = opts.rate;
  u.pitch = 1;
  u.volume = 1;

  // Держим ссылку, чтобы браузер не удалил объект до окончания речи
  activeUtterance = u;
  u.onend = () => {
    if (activeUtterance === u) activeUtterance = null;
    opts.onend?.();
  };
  u.onerror = (e) => {
    if (activeUtterance === u) activeUtterance = null;
    // «interrupted»/«canceled» — это нормальная остановка, не ошибка
    if (e.error === "interrupted" || e.error === "canceled") return;
    opts.onerror?.();
  };
  synth.speak(u);
}

export function stopSpeech(): void {
  activeUtterance = null;
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}
