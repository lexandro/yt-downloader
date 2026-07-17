<script lang="ts">
  import { untrack } from "svelte";
  import Icon from "$lib/components/Icon.svelte";
  import { pickFile } from "$lib/ipc";
  import { tokenizeArgs, argsToText } from "$lib/core/args/tokenize";
  import type { ProfileSettings } from "$lib/core/domain/profile";

  // A szülő reaktív ($state) beállítás-proxyja; a mezőket közvetlenül írjuk.
  let { s }: { s: ProfileSettings } = $props();

  const VIDEO_CODECS = [
    { v: "any", l: "Bármelyik (nincs preferencia)" },
    { v: "h264", l: "H.264 (legjobb kompatibilitás)" },
    { v: "h265", l: "H.265 / HEVC" },
    { v: "av1", l: "AV1 (legkisebb méret)" },
    { v: "vp9", l: "VP9" },
  ] as const;
  const CONTAINERS = [
    { v: "auto", l: "Automatikus (a preset dönt)" },
    { v: "mp4", l: "MP4" },
    { v: "mkv", l: "MKV" },
    { v: "webm", l: "WebM" },
  ] as const;
  const COOKIE_SOURCES = [
    { v: "none", l: "Nincs" },
    { v: "browser", l: "Böngészőből" },
    { v: "file", l: "Fájlból (Netscape)" },
  ] as const;
  const BROWSERS = ["chrome", "firefox", "edge", "brave", "opera", "vivaldi", "chromium"] as const;
  const SPONSORBLOCK = [
    { v: "off", l: "Kikapcsolva" },
    { v: "mark", l: "Fejezetként jelöli" },
    { v: "remove", l: "Kivágja a szegmenseket" },
  ] as const;

  // Az egyedi argumentumok nyers szövege ↔ tokenizált tömb (soha nem shell string).
  // A kezdőérték a belépő tömbből jön; utána a szöveg az egyirányú forrás (text → tömb).
  let extraText = $state(untrack(() => argsToText(s.extraArgs)));

  function syncExtra(): void {
    s.extraArgs = tokenizeArgs(extraText);
  }

  async function browseCookie(): Promise<void> {
    const picked = await pickFile([{ name: "Cookie fájl", extensions: ["txt"] }]);
    if (picked) s.cookieFile = picked;
  }
</script>

<div class="set-sec">Formátum (haladó)</div>
<div class="setrow">
  <div>
    <div class="lbl">Pontos formátumválasztó</div>
    <div class="hint">yt-dlp <span class="mono">-f</span> kifejezés. Ha kitöltöd, felülírja a fenti minőségi presetet.</div>
  </div>
  <input class="input mono" bind:value={s.formatSelector} placeholder="pl. bv*[height<=1080]+ba/b" />
</div>
{#if s.contentType === "video"}
  <div class="setrow">
    <div><div class="lbl">Kodekpreferencia</div><div class="hint">Lágy sorrend, nem kemény szűrő.</div></div>
    <select class="input" bind:value={s.videoCodec}>
      {#each VIDEO_CODECS as o (o.v)}<option value={o.v}>{o.l}</option>{/each}
    </select>
  </div>
  <div class="setrow">
    <div><div class="lbl">Konténer (egyesítés)</div></div>
    <select class="input" bind:value={s.container}>
      {#each CONTAINERS as o (o.v)}<option value={o.v}>{o.l}</option>{/each}
    </select>
  </div>
{:else}
  <div class="setrow">
    <div><div class="lbl">Egyedi hang-bitráta</div><div class="hint">Ha megadod, felülírja a minőségi presetet. Pl. <span class="mono">192K</span>.</div></div>
    <input class="input mono" bind:value={s.customAudioBitrate} placeholder="(preset)" style="max-width:160px" />
  </div>
{/if}

<div class="set-sec">Hálózat és cookie</div>
<div class="setrow">
  <div><div class="lbl">Cookie-forrás</div><div class="hint">Életkor-korlátos vagy privát tartalomhoz.</div></div>
  <select class="input" bind:value={s.cookieSource}>
    {#each COOKIE_SOURCES as o (o.v)}<option value={o.v}>{o.l}</option>{/each}
  </select>
</div>
{#if s.cookieSource === "browser"}
  <div class="setrow">
    <div><div class="lbl">Böngésző</div></div>
    <select class="input" bind:value={s.cookieBrowser}>
      <option value="">(válassz)</option>
      {#each BROWSERS as b (b)}<option value={b}>{b}</option>{/each}
    </select>
  </div>
{:else if s.cookieSource === "file"}
  <div class="setrow">
    <div><div class="lbl">Cookie fájl</div></div>
    <div class="row">
      <input class="input mono" bind:value={s.cookieFile} placeholder="cookies.txt" />
      <button class="btn outline sm" onclick={browseCookie}><Icon name="folder-open" />Tallózás</button>
    </div>
  </div>
{/if}
<div class="setrow">
  <div><div class="lbl">Proxy</div></div>
  <input class="input mono" bind:value={s.proxy} placeholder="pl. socks5://127.0.0.1:1080" />
</div>
<div class="setrow">
  <div><div class="lbl">Sebességkorlát</div><div class="hint">Üres = korlátlan. Pl. <span class="mono">2M</span>, <span class="mono">500K</span>.</div></div>
  <input class="input mono" bind:value={s.rateLimit} placeholder="(korlátlan)" style="max-width:160px" />
</div>
<div class="setrow">
  <div><div class="lbl">Újrapróbálkozások</div><div class="hint">Letöltési és fragment-hiba esetén.</div></div>
  <input class="input" type="number" min="0" bind:value={s.retries} style="max-width:120px" />
</div>

<div class="set-sec">Feldolgozás</div>
<div class="setrow">
  <div><div class="lbl">SponsorBlock</div><div class="hint">Szponzor/intro szegmensek kezelése.</div></div>
  <select class="input" bind:value={s.sponsorBlock}>
    {#each SPONSORBLOCK as o (o.v)}<option value={o.v}>{o.l}</option>{/each}
  </select>
</div>
<div class="setrow">
  <div><div class="lbl">Feliratok letöltése</div><div class="hint">Kézi és automatikus feliratok.</div></div>
  <button class="sw" class:on={s.writeSubtitles} aria-pressed={s.writeSubtitles} aria-label="Feliratok letöltése" onclick={() => (s.writeSubtitles = !s.writeSubtitles)}></button>
</div>
{#if s.writeSubtitles}
  <div class="setrow">
    <div><div class="lbl">Felirat-nyelvek</div><div class="hint">Vesszővel elválasztva. Pl. <span class="mono">hu,en</span>.</div></div>
    <input class="input mono" bind:value={s.subtitleLangs} placeholder="en" style="max-width:200px" />
  </div>
  <div class="setrow">
    <div><div class="lbl">Feliratok beágyazása</div></div>
    <button class="sw" class:on={s.embedSubtitles} aria-pressed={s.embedSubtitles} aria-label="Feliratok beágyazása" onclick={() => (s.embedSubtitles = !s.embedSubtitles)}></button>
  </div>
{/if}

<div class="set-sec">Egyedi argumentumok</div>
<div class="setrow">
  <div>
    <div class="lbl">Egyedi yt-dlp argumentumok</div>
    <div class="hint">Idézőjelek csoportosítanak; nem fut shell-ként. Csak akkor, ha tudod, mit csinálsz.</div>
  </div>
  <textarea class="input mono" rows="2" bind:value={extraText} oninput={syncExtra} placeholder="--geo-bypass --add-header &quot;Key: Value&quot;" style="resize:vertical"></textarea>
</div>
<div class="setrow">
  <div><div class="lbl">Egyedi FFmpeg argumentumok</div><div class="hint">Az utófeldolgozónak (<span class="mono">--postprocessor-args ffmpeg:</span>).</div></div>
  <input class="input mono" bind:value={s.ffmpegArgs} placeholder="pl. -af loudnorm" />
</div>
