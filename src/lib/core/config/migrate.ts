// Explicit, lépésenkénti konfigurációmigráció. A runner tiszta és tesztelhető;
// a valódi migrációk a MIGRATIONS listába kerülnek, ha a schemaVersion emelkedik.

export type ConfigObject = Record<string, unknown>;

export type Migration = {
  from: number;
  to: number;
  migrate: (obj: ConfigObject) => ConfigObject;
};

/** Egy nyers config-objektum verziója (hiányzó/érvénytelen esetén 0-nak vesszük). */
export function readVersion(obj: ConfigObject): number {
  const v = obj.schemaVersion;
  return typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : 0;
}

/**
 * Migrációk láncolt alkalmazása a nyers objektumon a cél-verzióig. A lépéseket
 * `from` szerint keresi; ha egy verzióhoz nincs lépés, ott megáll (a normalizálás
 * majd kitölti a hiányzókat). Nem mutálja a bemenetet.
 */
export function runMigrations(
  input: ConfigObject,
  target: number,
  migrations: Migration[],
): { obj: ConfigObject; migrated: boolean } {
  let obj: ConfigObject = { ...input };
  let version = readVersion(obj);
  let migrated = false;

  while (version < target) {
    const step = migrations.find((m) => m.from === version);
    if (!step) break;
    obj = step.migrate({ ...obj });
    obj.schemaVersion = step.to;
    version = step.to;
    migrated = true;
  }

  return { obj, migrated };
}

/** A tényleges migrációk. A 1-es séma az első; még nincs korábbi verzió. */
export const MIGRATIONS: Migration[] = [];
