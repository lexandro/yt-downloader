// Tárolási mód — portable (executable melletti data/) vagy telepített (user app-data).
// A pontos elérési utat a Rust path API oldja fel; a frontend csak megjeleníti.

export type StorageMode = "portable" | "installed";

export type StorageInfo = {
  mode: StorageMode;
  /** A feloldott adatkönyvtár abszolút útja. */
  dataDir: string;
  /** Írható-e az adatkönyvtár (portable módban Program Files alatt kritikus). */
  writable: boolean;
};
