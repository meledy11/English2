import type { Level, PaletteId } from "./data/types";

export interface PaletteClasses {
  chip: string;
  border: string;
  text: string;
  tint: string;
  softBorder: string;
}

export const PALETTES: Record<PaletteId, PaletteClasses> = {
  violet: { chip: "bg-violet-500", border: "border-violet-500", text: "text-violet-700", tint: "bg-violet-50", softBorder: "ring-violet-100" },
  sky: { chip: "bg-sky-500", border: "border-sky-500", text: "text-sky-700", tint: "bg-sky-50", softBorder: "ring-sky-100" },
  emerald: { chip: "bg-emerald-500", border: "border-emerald-500", text: "text-emerald-700", tint: "bg-emerald-50", softBorder: "ring-emerald-100" },
  amber: { chip: "bg-amber-500", border: "border-amber-500", text: "text-amber-700", tint: "bg-amber-50", softBorder: "ring-amber-100" },
  rose: { chip: "bg-rose-500", border: "border-rose-500", text: "text-rose-700", tint: "bg-rose-50", softBorder: "ring-rose-100" },
  fuchsia: { chip: "bg-fuchsia-500", border: "border-fuchsia-500", text: "text-fuchsia-700", tint: "bg-fuchsia-50", softBorder: "ring-fuchsia-100" },
  blue: { chip: "bg-blue-500", border: "border-blue-500", text: "text-blue-700", tint: "bg-blue-50", softBorder: "ring-blue-100" },
  teal: { chip: "bg-teal-500", border: "border-teal-500", text: "text-teal-700", tint: "bg-teal-50", softBorder: "ring-teal-100" },
  indigo: { chip: "bg-indigo-500", border: "border-indigo-500", text: "text-indigo-700", tint: "bg-indigo-50", softBorder: "ring-indigo-100" },
  orange: { chip: "bg-orange-500", border: "border-orange-500", text: "text-orange-700", tint: "bg-orange-50", softBorder: "ring-orange-100" },
  cyan: { chip: "bg-cyan-500", border: "border-cyan-500", text: "text-cyan-700", tint: "bg-cyan-50", softBorder: "ring-cyan-100" },
  slate: { chip: "bg-slate-600", border: "border-slate-600", text: "text-slate-700", tint: "bg-slate-100", softBorder: "ring-slate-200" },
  pink: { chip: "bg-pink-500", border: "border-pink-500", text: "text-pink-700", tint: "bg-pink-50", softBorder: "ring-pink-100" },
  lime: { chip: "bg-lime-600", border: "border-lime-600", text: "text-lime-700", tint: "bg-lime-50", softBorder: "ring-lime-100" },
};

export const LEVEL_STYLE: Record<Level, string> = {
  A1: "bg-emerald-100 text-emerald-700",
  A2: "bg-teal-100 text-teal-700",
  B1: "bg-sky-100 text-sky-700",
  B2: "bg-violet-100 text-violet-700",
  C1: "bg-rose-100 text-rose-700",
};

export const LEVELS: Level[] = ["A1", "A2", "B1", "B2", "C1"];
