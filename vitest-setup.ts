import { afterEach } from "vitest";
import { cleanup } from "@testing-library/svelte";

// A @testing-library/svelte által mountolt komponensek leszerelése tesztek között.
afterEach(() => cleanup());
