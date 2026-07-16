<script lang="ts">
  import { greeting } from "$lib/core/greeting";

  const message = greeting("yt-downloader");
</script>

<main>
  <h1>{message}</h1>
  <p class="hint">Üres váz — a letöltő funkciók a design megérkezése után kerülnek ide.</p>
</main>

<style>
  main {
    font-family: system-ui, sans-serif;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    height: 100vh;
    text-align: center;
  }
  .hint {
    color: #888;
    font-size: 0.9rem;
    max-width: 32rem;
  }
</style>
