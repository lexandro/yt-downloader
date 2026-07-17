// HTTP(S) URL-ek kinyerése tetszőleges beillesztett/ejtett szövegből (vágólap-
// figyelés, drag&drop). Toleráns: soronként és szóközönként is bont, csak
// érvényes http/https URL-t fogad el, sorrendtartó és deduplikál.

const URL_RE = /https?:\/\/[^\s"'<>]+/g;

/** Az összes érvényes http(s) URL a szövegből, sorrendben, ismétlés nélkül. */
export function extractHttpUrls(text: string): string[] {
  const found = text.match(URL_RE) ?? [];
  const urls: string[] = [];
  const seen = new Set<string>();
  for (const raw of found) {
    // A mondatvégi/beillesztési írásjelek levágása (pl. "…watch?v=x)." → ")." le).
    const url = raw.replace(/[)\],.;!?]+$/, "");
    try {
      new URL(url);
    } catch {
      continue;
    }
    if (!seen.has(url)) {
      seen.add(url);
      urls.push(url);
    }
  }
  return urls;
}
