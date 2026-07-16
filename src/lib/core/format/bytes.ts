// Bájt → emberi olvasható méret, magyar tizedesvesszővel (pl. 13421773 → "12,8 MB").

const UNITS = ["B", "KB", "MB", "GB", "TB"] as const;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  // egy tizedesjegy, magyar tizedesvessző
  const rounded = Math.round(value * 10) / 10;
  return `${rounded.toString().replace(".", ",")} ${UNITS[unit]}`;
}
