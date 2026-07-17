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

/**
 * Új URL-ek hozzáfűzése a lista végére (drag&drop / vágólap); a már szereplők
 * kimaradnak. A záró üres sorokat elhagyjuk, hogy ne keletkezzen lyukas fájl.
 */
export function appendUrls(
  lines: UrlLine[],
  urls: string[],
): { lines: UrlLine[]; added: number } {
  const existing = new Set(extractUrls(lines));
  const fresh = urls.filter((u) => !existing.has(u));
  if (fresh.length === 0) return { lines, added: 0 };
  const out = [...lines];
  while (out.length > 0 && out[out.length - 1].type === "blank") out.pop();
  for (const url of fresh) out.push({ type: "url", url });
  return { lines: out, added: fresh.length };
}

// Egy URL a fölötte álló komment-/üres sorokkal együtt (azok az URL „fejléce").
type UrlBlock = { lead: UrlLine[]; url: UrlLine };

function toBlocks(lines: UrlLine[]): { blocks: UrlBlock[]; trailing: UrlLine[] } {
  const blocks: UrlBlock[] = [];
  let lead: UrlLine[] = [];
  for (const line of lines) {
    if (line.type === "url") {
      blocks.push({ lead, url: line });
      lead = [];
    } else {
      lead.push(line);
    }
  }
  return { blocks, trailing: lead }; // a maradék az utolsó URL utáni záró sorok
}

/**
 * Egy URL áthelyezése a `from` pozícióról a `to` pozícióra (URL-indexek, a kommentek
 * nélkül számolva). Minden URL a fölötte álló komment-/üres soraival együtt mozog; a
 * záró sorok a végén maradnak. Érvénytelen indexnél a bemenetet adja vissza.
 */
export function reorderUrls(lines: UrlLine[], from: number, to: number): UrlLine[] {
  const { blocks, trailing } = toBlocks(lines);
  if (from === to || from < 0 || to < 0 || from >= blocks.length || to >= blocks.length) {
    return lines;
  }
  const [moved] = blocks.splice(from, 1);
  blocks.splice(to, 0, moved);
  const out: UrlLine[] = [];
  for (const b of blocks) out.push(...b.lead, b.url);
  out.push(...trailing);
  return out;
}
