<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";

  let {
    title,
    subtitle,
    icon,
    onClose,
    size = "md",
    children,
    footer,
  }: {
    title: string;
    subtitle?: string;
    icon?: string;
    onClose: () => void;
    size?: "md" | "lg";
    children: Snippet;
    footer?: Snippet;
  } = $props();

  function onKeydown(e: KeyboardEvent): void {
    if (e.key === "Escape") onClose();
  }
</script>

<svelte:window on:keydown={onKeydown} />

<div
  class="scrim"
  role="button"
  tabindex="-1"
  onclick={(e) => {
    if (e.target === e.currentTarget) onClose();
  }}
  onkeydown={() => {}}
>
  <div class="shell {size}" role="dialog" aria-modal="true" aria-label={title}>
    <div class="hd">
      {#if icon}<span class="hd-ic"><Icon name={icon} size={18} /></span>{/if}
      <div class="hd-tx">
        <div class="hd-ttl">{title}</div>
        {#if subtitle}<div class="hd-sub">{subtitle}</div>{/if}
      </div>
      <button class="hd-close" aria-label="Bezárás" onclick={onClose}><Icon name="x" size={18} /></button>
    </div>
    <div class="body">{@render children()}</div>
    {#if footer}<div class="ft">{@render footer()}</div>{/if}
  </div>
</div>

<style>
  .scrim {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--color-neutral-900) 46%, transparent);
    display: grid;
    place-items: center;
    padding: 22px;
    z-index: 40;
  }
  .shell {
    display: flex;
    flex-direction: column;
    background: var(--color-bg);
    border: 1px solid var(--color-neutral-500);
    box-shadow: 0 24px 70px rgba(0, 0, 0, 0.4);
    max-width: 100%;
    max-height: 100%;
  }
  .shell.md {
    width: 620px;
  }
  .shell.lg {
    width: 1280px;
    height: 780px;
  }
  .hd {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 16px 20px;
    border-bottom: 2px solid var(--color-divider);
  }
  .hd-ic {
    width: 34px;
    height: 34px;
    flex: none;
    background: var(--color-accent);
    color: #fff;
    display: grid;
    place-items: center;
  }
  .hd-tx {
    flex: 1;
    min-width: 0;
  }
  .hd-ttl {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 20px;
    line-height: 1.1;
  }
  .hd-sub {
    font-size: 12.5px;
    color: var(--color-neutral-600);
  }
  .hd-close {
    border: 0;
    background: transparent;
    color: var(--color-neutral-700);
    cursor: pointer;
    display: grid;
    place-items: center;
    padding: 4px;
  }
  .hd-close:hover {
    color: var(--color-accent);
  }
  .body {
    flex: 1;
    overflow: auto;
    padding: 20px;
    min-height: 0;
  }
  .ft {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    padding: 14px 20px;
    border-top: 2px solid var(--color-divider);
  }
</style>
