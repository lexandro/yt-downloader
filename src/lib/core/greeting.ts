// Pure-core modul: se Tauri-, se Svelte-import — Node alatt tesztelhető.
// Egyelőre csak a köszöntő szövegét adja; a valódi logika a design megérkezése után jön.

/** Az app indító köszöntő üzenete. */
export function greeting(appName: string): string {
  const name = appName.trim();
  return name.length > 0 ? `Hello, ${name}!` : "Hello!";
}
