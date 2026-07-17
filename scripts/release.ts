// Lokális release-folyamat (11. szakasz): aláírt MSI build → latest.json →
// GitHub release a publikus release-repóba. Futtatás:
//   bun run scripts/release.ts [--notes "release notes szöveg"]
// Az aláírókulcs a kulcstárból jön (KEY_DIR); CI-ben ugyanez a két env-változó
// (TAURI_SIGNING_PRIVATE_KEY[_PATH] + _PASSWORD) GitLab-variable-ből érkezik.

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const KEY_DIR = "E:\\Mega\\keys\\yt-downloader-updater";
const GH_REPO = "lexandro/yt-downloader";
const MSI_DIR = join(import.meta.dir, "..", "target", "release", "bundle", "msi");

function fail(msg: string): never {
  console.error(`HIBA: ${msg}`);
  process.exit(1);
}

function run(cmd: string[], env?: Record<string, string>): void {
  const res = Bun.spawnSync(cmd, {
    stdout: "inherit",
    stderr: "inherit",
    env: { ...process.env, ...env },
  });
  if (res.exitCode !== 0) fail(`a parancs hibával lépett ki: ${cmd.join(" ")}`);
}

// — verzió és notes —
const conf = JSON.parse(
  readFileSync(join(import.meta.dir, "..", "src-tauri", "tauri.conf.json"), "utf8"),
) as { version: string };
const version = conf.version;
const notesFlag = process.argv.indexOf("--notes");
const notes = notesFlag >= 0 ? (process.argv[notesFlag + 1] ?? "") : `yt-downloader ${version}`;

// — aláírókulcs a kulcstárból —
const keyPath = join(KEY_DIR, "updater.key");
const pwPath = join(KEY_DIR, "updater-key-password.txt");
if (!existsSync(keyPath) || !existsSync(pwPath)) {
  fail(`nem található az aláírókulcs vagy a jelszó (${KEY_DIR})`);
}
const password = readFileSync(pwPath, "utf8").trim();

// — aláírt build —
// A CLI a TAURI_SIGNING_PRIVATE_KEY-t olvassa (a _PATH variánst nem minden verzió
// ismeri), ezért a kulcs TARTALMÁT adjuk át, nem az útvonalát.
console.log(`\n== Build: yt-downloader ${version} (aláírt updater-artifactokkal) ==\n`);
run(["bun", "run", "tauri", "build"], {
  TAURI_SIGNING_PRIVATE_KEY: readFileSync(keyPath, "utf8"),
  TAURI_SIGNING_PRIVATE_KEY_PASSWORD: password,
});

// — artifactok felderítése —
const msi = readdirSync(MSI_DIR).find((f) => f.endsWith(".msi"));
if (!msi) fail(`nincs MSI a build-kimenetben (${MSI_DIR})`);
const sig = `${msi}.sig`;
if (!existsSync(join(MSI_DIR, sig))) {
  fail("nincs .sig az MSI mellett — a createUpdaterArtifacts/aláírás nem futott le");
}

// — latest.json az updater endpointhoz —
const latest = {
  version,
  notes,
  pub_date: new Date().toISOString(),
  platforms: {
    "windows-x86_64": {
      signature: readFileSync(join(MSI_DIR, sig), "utf8"),
      url: `https://github.com/${GH_REPO}/releases/download/v${version}/${msi}`,
    },
  },
};
const latestPath = join(MSI_DIR, "latest.json");
writeFileSync(latestPath, JSON.stringify(latest, null, 2));

// — GitHub release (a gh CLI a lokális auth-ot használja) —
console.log(`\n== GitHub release: v${version} → ${GH_REPO} ==\n`);
run([
  "gh", "release", "create", `v${version}`,
  join(MSI_DIR, msi),
  join(MSI_DIR, sig),
  latestPath,
  "--repo", GH_REPO,
  "--title", `yt-downloader ${version}`,
  "--notes", notes,
]);

console.log(`\nKÉSZ: https://github.com/${GH_REPO}/releases/tag/v${version}`);
