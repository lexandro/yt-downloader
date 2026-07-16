import { describe, expect, it } from "vitest";
import { buildArguments, PROGRESS_TEMPLATE, type BuildArgsInput } from "./buildArguments";
import { DEFAULT_PROFILE_SETTINGS } from "../config/defaults";
import type { ProfileSettings } from "../domain/profile";

function input(patch: Partial<ProfileSettings>, extra: Partial<BuildArgsInput> = {}): BuildArgsInput {
  return {
    settings: { ...DEFAULT_PROFILE_SETTINGS, ...patch },
    sourceType: "url-list",
    targetFolder: "D:\\Zene\\Jazz",
    archivePath: "D:\\data\\archives\\lib-jazz.txt",
    index: 3,
    url: "https://youtube.com/watch?v=abc",
    ...extra,
  };
}

describe("buildArguments", () => {
  it("MP3 tétel: formátum, output, archívum, számozás, progress, URL", () => {
    const args = buildArguments(input({ filenameStyle: "index-title" }));
    expect(args).toContain("--audio-format");
    expect(args).toContain("mp3");
    // output template a célmappával
    const oIdx = args.indexOf("-o");
    expect(args[oIdx + 1]).toBe("D:\\Zene\\Jazz\\%(autonumber)03d - %(title)s.%(ext)s");
    // számozás a tétel sorszámával
    const anIdx = args.indexOf("--autonumber-start");
    expect(args[anIdx + 1]).toBe("3");
    // archívum
    expect(args).toContain("--download-archive");
    expect(args).toContain("D:\\data\\archives\\lib-jazz.txt");
    // progress-sablon + URL a végén
    expect(args).toContain(PROGRESS_TEMPLATE);
    expect(args[args.length - 1]).toBe("https://youtube.com/watch?v=abc");
  });

  it("skipExisting kikapcsolva → nincs --download-archive", () => {
    const args = buildArguments(input({ skipExisting: false }));
    expect(args).not.toContain("--download-archive");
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
});
