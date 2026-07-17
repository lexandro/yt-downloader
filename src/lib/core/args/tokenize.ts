// Nyers argumentum-string biztonságos tokenizálása string-tömbbé. NINCS shell:
// se változó-behelyettesítés, se glob, se backslash-escape (a Windows-utak `\`-e
// megmaradna). Kizárólag az idézőjelek csoportosítanak. Az eredmény közvetlenül a
// process argv-jébe kerül — így a felhasználói argumentumok sosem futnak shell stringként.

function isSpace(ch: string): boolean {
  return ch === " " || ch === "\t" || ch === "\n" || ch === "\r";
}

/** Raw string → argumentum-tömb. Az idézőjelen belüli szóköz nem választ el. */
export function tokenizeArgs(raw: string): string[] {
  const tokens: string[] = [];
  let cur = "";
  // `started` az üres idézőjel-token (pl. `--foo ""`) helyes kezeléséhez kell.
  let started = false;
  let quote: '"' | "'" | null = null;

  for (const ch of raw) {
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      started = true;
      continue;
    }
    if (isSpace(ch)) {
      if (started) {
        tokens.push(cur);
        cur = "";
        started = false;
      }
      continue;
    }
    cur += ch;
    started = true;
  }
  // Lezáratlan idézőjel: a megkezdett tokent best-effort módon megtartjuk.
  if (started) tokens.push(cur);
  return tokens;
}

/** Egy token idézőjelezése úgy, hogy a tokenizeArgs pontosan visszaadja. */
function quoteToken(a: string): string {
  if (a !== "" && !/[\s"']/.test(a)) return a; // nem kell idézőjel
  if (!a.includes('"')) return `"${a}"`; // nincs benne " → dupla idézőjel
  if (!a.includes("'")) return `'${a}'`; // van ", de nincs ' → szimpla idézőjel megőrzi a "-t
  // Mindkét idézőjelet tartalmazza (ritka): dupla idézőjeles, a belső "-k elhagyva.
  return `"${a.replace(/"/g, "")}"`;
}

/** Argumentum-tömb → megjelenítő string (a szerkesztőbe visszaírható forma). */
export function argsToText(args: string[]): string {
  return args.map(quoteToken).join(" ");
}
