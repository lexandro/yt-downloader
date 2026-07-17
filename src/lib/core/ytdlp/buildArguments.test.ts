import { describe, expect, it } from "vitest";
import { buildArguments, PROGRESS_TEMPLATE, type BuildArgsInput } from "./buildArguments";
import { DEFAULT_PROFILE_SETTINGS } from "../config/defaults";
import type { ProfileSettings } from "../domain/profile";

function input(patch: Partial<ProfileSettings>, extra: Partial<BuildArgsInput> = {}): BuildArgsInput {
  return {
    settings: { ...DEFAULT_PROFILE_SETTINGS, ...patch },
    sourceType: "url-list",
    targetFolder: "D:\\Zene\\Jazz",
    index: 3,
    url: "https://youtube.com/watch?v=abc",
    ...extra,
  };
}

describe("buildArguments", () => {
  it("MP3 tétel: formátum, output, kihagyás, számozás, progress, URL", () => {
    const args = buildArguments(input({ filenameStyle: "index-title" }));
    expect(args).toContain("--audio-format");
    expect(args).toContain("mp3");
    // output template a célmappával
    const oIdx = args.indexOf("-o");
    expect(args[oIdx + 1]).toBe("D:\\Zene\\Jazz\\%(autonumber)03d - %(title)s.%(ext)s");
    // számozás a tétel sorszámával
    const anIdx = args.indexOf("--autonumber-start");
    expect(args[anIdx + 1]).toBe("3");
    // fájl-létezés alapú kihagyás (nincs archívum)
    expect(args).toContain("--no-overwrites");
    expect(args).not.toContain("--download-archive");
    // progress-sablon + URL a végén
    expect(args).toContain(PROGRESS_TEMPLATE);
    expect(args[args.length - 1]).toBe("https://youtube.com/watch?v=abc");
  });

  it("skipExisting kikapcsolva → nincs --no-overwrites", () => {
    const args = buildArguments(input({ skipExisting: false }));
    expect(args).not.toContain("--no-overwrites");
  });

  it("force → --force-overwrites, nincs --no-overwrites", () => {
    const args = buildArguments(input({}, { force: true }));
    expect(args).toContain("--force-overwrites");
    expect(args).not.toContain("--no-overwrites");
  });

  it("playlist-album beágyazása", () => {
    const args = buildArguments(input({ usePlaylistAsAlbum: true }));
    const i = args.indexOf("--parse-metadata");
    expect(args[i + 1]).toBe("%(playlist_title)s:%(meta_album)s");
  });

  it("egyedi album értéket alapértelmezett-sablonnal ír", () => {
    const args = buildArguments(input({ album: "Café del Mar" }));
    const i = args.indexOf("--parse-metadata");
    expect(args[i + 1]).toBe("%(album|Café del Mar)s:%(meta_album)s");
  });

  it("alkönyvtár-sablon beépül az útvonalba", () => {
    const args = buildArguments(input({ subfolderTemplate: "%(uploader)s" }));
    const oIdx = args.indexOf("-o");
    expect(args[oIdx + 1]).toContain("D:\\Zene\\Jazz\\%(uploader)s\\");
  });

  it("egyedi argumentumok a --no-playlist után, az URL előtt", () => {
    const args = buildArguments(input({ extraArgs: ["--yes-playlist", "--geo-bypass"] }));
    const noPl = args.indexOf("--no-playlist");
    const yes = args.indexOf("--yes-playlist");
    const urlIdx = args.indexOf("https://youtube.com/watch?v=abc");
    expect(noPl).toBeGreaterThan(-1);
    expect(yes).toBeGreaterThan(noPl);
    expect(urlIdx).toBe(args.length - 1);
    expect(yes).toBeLessThan(urlIdx);
  });

  it("haladó opciók bekerülnek (cookie-fájl)", () => {
    const args = buildArguments(input({ cookieSource: "file", cookieFile: "C:\\c.txt" }));
    expect(args[args.indexOf("--cookies") + 1]).toBe("C:\\c.txt");
  });

  it("windowsSafeName: tiltott karakterek _-ra cserélve a metaadatban (nem lookalike)", () => {
    const args = buildArguments(input({ windowsSafeName: true }));
    const i = args.indexOf("--replace-in-metadata");
    expect(i).toBeGreaterThan(-1);
    expect(args[i + 1]).toContain("title");
    expect(args[i + 2]).toBe('[<>:"/\\\\|?*]');
    expect(args[i + 3]).toBe("_");
    expect(args).toContain("--windows-filenames");
  });

  it("windowsSafeName kikapcsolva → nincs csere és nincs --windows-filenames", () => {
    const args = buildArguments(input({ windowsSafeName: false }));
    expect(args).not.toContain("--replace-in-metadata");
    expect(args).not.toContain("--windows-filenames");
  });
});
