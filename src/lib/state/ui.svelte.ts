// Globális UI-állapot: aktív nézet, hatókör, sidebar-szűrő, részletező panel, keresés.
// Explicit és típusos; nincs szétszórt mutable globális state.

export type AppView =
  | "library"
  | "history"
  | "errors"
  | "profiles"
  | "log"
  | "environment"
  | "settings";

export type Scope = "current" | "selected" | "all";

export type SidebarFilter = "all" | "new" | "running" | "error";

/** Könyvtár-kontextusmenü állapota (jobb kattintás egy könyvtársoron). */
export type LibContextMenu = { x: number; y: number; libId: string };

/** Médiatétel-kontextusmenü állapota (jobb kattintás egy tétel során). */
export type MediaContextMenu = { x: number; y: number; order: number };

class UiState {
  view = $state<AppView>("library");
  scope = $state<Scope>("current");
  sidebarFilter = $state<SidebarFilter>("all");
  detailOpen = $state(false);
  /** A részletező panelben mutatott médiatétel sorszáma, vagy null. */
  selectedItemOrder = $state<number | null>(null);
  search = $state("");
  newLibraryOpen = $state(false);
  /** A globális frissítés-összesítő modál nyitva van-e. */
  globalRefreshOpen = $state(false);
  /** Az URL-lista szerkesztő megnyitott könyvtárának id-je, vagy null. */
  urlEditorLib = $state<string | null>(null);
  /** A könyvtár-beállítások modál megnyitott könyvtárának id-je, vagy null. */
  settingsLib = $state<string | null>(null);
  /** A globális beállítások nézet nyitva van-e. */
  globalSettingsOpen = $state(false);
  /** A profil-beállítások modál megnyitott profiljának id-je, vagy null. */
  settingsProfile = $state<string | null>(null);
  /** Igaz, ha a megnyitott profil frissen jött létre (Mégse → törlés, nincs árva profil). */
  settingsProfileNew = $state(false);
  /** Az „újraletöltés más formátumban" dialóg tétele (order), vagy null. */
  redownloadOrder = $state<number | null>(null);
  /** Az Eszközkezelő (managed tools) dialóg nyitva van-e. */
  toolsManagerOpen = $state(false);
  /** A duplikátum-kereső dialóg nyitva van-e. */
  duplicatesOpen = $state(false);
  libMenu = $state<LibContextMenu | null>(null);
  mediaMenu = $state<MediaContextMenu | null>(null);

  setView(view: AppView): void {
    this.view = view;
  }

  setScope(scope: Scope): void {
    this.scope = scope;
  }

  setSidebarFilter(filter: SidebarFilter): void {
    this.sidebarFilter = filter;
  }

  toggleDetail(): void {
    this.detailOpen = !this.detailOpen;
  }
}

export const ui = new UiState();
