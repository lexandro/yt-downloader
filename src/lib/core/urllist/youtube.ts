// YouTube videó-azonosító kinyerése különféle URL-alakokból (watch?v=, youtu.be/,
// /shorts/, /embed/). A metaadat és a beillesztett URL robusztus párosításához.

const PATTERNS: RegExp[] = [
  /[?&]v=([\w-]{11})/,
  /youtu\.be\/([\w-]{11})/,
  /\/shorts\/([\w-]{11})/,
  /\/embed\/([\w-]{11})/,
  /\/live\/([\w-]{11})/,
];

export function extractYouTubeId(url: string): string | null {
  for (const re of PATTERNS) {
    const m = url.match(re);
    if (m) return m[1];
  }
  return null;
}
