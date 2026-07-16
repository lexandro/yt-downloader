<script lang="ts">
  import Icon from "./Icon.svelte";

  // Őszinte placeholder a még el nem készült nézetekhez (Előzmények, Hibák,
  // Profilok, Napló, Beállítások). Nem tesz úgy, mintha működne — a tényleges
  // tartalom a megfelelő fejlesztési szakaszban kerül be.
  let { icon, title, phase }: { icon: string; title: string; phase: string } = $props();
</script>

<div class="main">
  <div class="ph">
    <Icon name={icon} size={40} />
    <h2>{title}</h2>
    <p class="text-muted">Ez a nézet a(z) {phase} során készül el.</p>
  </div>
</div>

<style>
  .main {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .ph {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    color: var(--color-neutral-500);
    text-align: center;
  }
  h2 {
    font-size: 22px;
  }
</style>
