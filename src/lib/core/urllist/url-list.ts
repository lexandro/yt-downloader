// URL-listás könyvtár forrásfájlja (sources/<id>.txt). Formátum: 1 URL/sor,
// üres sorok kihagyhatók, `#` kezdetű sor komment. A fájl sorrendje a letöltési
// sorrend. A parse/serialize roundtrip megőrzi a kommenteket és üres sorokat.

export type UrlLine =
  | { type: "url"; url: string }
  | { type: "comment"; text: string }
  | { type: "blank" };

export function parseUrlList(text: string): UrlLine[] {
  return text.split(/\r?\n/).map((raw): UrlLine => {
    const trimmed = raw.trim();
    if (trimmed === "") return { type: "blank" };
    if (trimmed.startsWith("#")) return { type: "comment", text: trimmed };
    return { type: "url", url: trimmed };
  });
}

export function serializeUrlList(lines: UrlLine[]): string {
  return lines
    .map((line) => (line.type === "url" ? line.url : line.type === "comment" ? line.text : ""))
    .join("\n");
}

/** A letöltési sorrendet adó URL-ek, a kommentek és üres sorok nélkül. */
export function extractUrls(lines: UrlLine[]): string[] {
  return lines.filter((l): l is { type: "url"; url: string } => l.type === "url").map((l) => l.url);
}

/** Tömeges beillesztés normalizálása: sortörések egységesítése, üres sorok elhagyása. */
export function normalizePaste(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"));
}

/** A többször előforduló URL-ek listája (egyszer szerepel a duplikált érték). */
export function findDuplicateUrls(urls: string[]): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const url of urls) {
    if (seen.has(url)) dupes.add(url);
    else seen.add(url);
  }
  return [...dupes];
}

/** URL-lista építése tiszta URL-tömbből (új könyvtár vagy import). */
export function urlsToLines(urls: string[]): UrlLine[] {
  return urls.map((url) => ({ type: "url", url }));
}
