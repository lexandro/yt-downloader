// Vágólap-figyelés (kényelmi funkció, alapból KI): bekapcsolva 2 mp-enként
// megnézi a vágólap szövegét; új http(s) URL-nél nem tolakodó ajánlót mutat
// (AppShell banner). A hozzáadás explicit felhasználói művelet — a listába
// csendben semmi nem kerül. Induláskor a meglévő vágólap-tartalom nem ajánlódik.

import { extractHttpUrls } from "../core/urllist/detect";
import { readClipboardText } from "../ipc";

const POLL_MS = 2000;

class ClipboardStore {
  /** A felajánlott URL-ek (a bannerhez), vagy null, ha nincs ajánlat. */
  suggestion = $state<string[] | null>(null);
  #timer: ReturnType<typeof setInterval> | null = null;
  #lastSeen = "";

  start(): void {
    if (this.#timer) return;
    // A már vágólapon lévő tartalmat nem ajánljuk fel — csak az ezutáni másolást.
    void readClipboardText().then((t) => (this.#lastSeen = t));
    this.#timer = setInterval(() => void this.#poll(), POLL_MS);
  }

  stop(): void {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
    this.suggestion = null;
  }

  dismiss(): void {
    this.suggestion = null;
  }

  async #poll(): Promise<void> {
    const text = await readClipboardText();
    if (text === this.#lastSeen) return;
    this.#lastSeen = text;
    const urls = extractHttpUrls(text);
    if (urls.length > 0) this.suggestion = urls;
  }
}

export const clipboard = new ClipboardStore();
