// Téma alkalmazása a dokumentum gyökerén (:root.dark). DOM-érintő, ezért nem core.

import type { Theme } from "./core/domain/settings";

export function applyTheme(theme: Theme): void {
  const dark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}
