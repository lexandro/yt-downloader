import { describe, expect, it } from "vitest";
import { runMigrations, readVersion, type Migration } from "./migrate";

describe("readVersion", () => {
  it("kiolvassa az egész schemaVersion-t", () => {
    expect(readVersion({ schemaVersion: 3 })).toBe(3);
  });

  it("hiányzó vagy érvénytelen verziót 0-nak vesz", () => {
    expect(readVersion({})).toBe(0);
    expect(readVersion({ schemaVersion: "x" })).toBe(0);
    expect(readVersion({ schemaVersion: 1.5 })).toBe(0);
  });
});

describe("runMigrations", () => {
  const migrations: Migration[] = [
    { from: 0, to: 1, migrate: (o) => ({ ...o, a: 1 }) },
    { from: 1, to: 2, migrate: (o) => ({ ...o, b: 2 }) },
  ];

  it("láncoltan alkalmazza a lépéseket a cél-verzióig", () => {
    const { obj, migrated } = runMigrations({ schemaVersion: 0 }, 2, migrations);
    expect(obj).toMatchObject({ schemaVersion: 2, a: 1, b: 2 });
    expect(migrated).toBe(true);
  });

  it("nem migrál, ha már a cél-verzión van", () => {
    const { obj, migrated } = runMigrations({ schemaVersion: 2 }, 2, migrations);
    expect(migrated).toBe(false);
    expect(obj.schemaVersion).toBe(2);
  });

  it("megáll, ha hiányzik egy köztes lépés", () => {
    const partial: Migration[] = [{ from: 0, to: 1, migrate: (o) => ({ ...o }) }];
    const { obj } = runMigrations({ schemaVersion: 0 }, 3, partial);
    expect(obj.schemaVersion).toBe(1);
  });

  it("nem mutálja a bemenetet", () => {
    const input = { schemaVersion: 0 };
    runMigrations(input, 2, migrations);
    expect(input).toEqual({ schemaVersion: 0 });
  });
});
