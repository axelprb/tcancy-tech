// Colours for shadcn's Badge (used with variant="secondary"): one per meaning, so a status looks the same everywhere.
export const badgeTone = {
  neutral: "text-muted-foreground",
  brand: "bg-accent text-accent-foreground",
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-red-50 text-red-700",
} as const;
export type Tone = keyof typeof badgeTone;
