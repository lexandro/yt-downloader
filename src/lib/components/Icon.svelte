<script lang="ts" module>
  // Centralizált ikon-wrapper: a rendszer többi része a `name` stringgel hivatkozik,
  // a konkrét Lucide-komponensek csak itt vannak bekötve (tree-shaken, per-ikon import).
  // Új ikon: importáld és vedd fel a REGISTRY-be.
  import type { Component } from "svelte";
  import Minus from "@lucide/svelte/icons/minus";
  import Square from "@lucide/svelte/icons/square";
  import X from "@lucide/svelte/icons/x";
  import RefreshCw from "@lucide/svelte/icons/refresh-cw";
  import FolderPlus from "@lucide/svelte/icons/folder-plus";
  import Link from "@lucide/svelte/icons/link";
  import Link2 from "@lucide/svelte/icons/link-2";
  import Search from "@lucide/svelte/icons/search";
  import SearchCheck from "@lucide/svelte/icons/search-check";
  import Download from "@lucide/svelte/icons/download";
  import DownloadCloud from "@lucide/svelte/icons/download-cloud";
  import Pause from "@lucide/svelte/icons/pause";
  import FolderOpen from "@lucide/svelte/icons/folder-open";
  import Folder from "@lucide/svelte/icons/folder";
  import Settings from "@lucide/svelte/icons/settings";
  import Music from "@lucide/svelte/icons/music";
  import Baby from "@lucide/svelte/icons/baby";
  import BookHeadphones from "@lucide/svelte/icons/book-headphones";
  import Radio from "@lucide/svelte/icons/radio";
  import GraduationCap from "@lucide/svelte/icons/graduation-cap";
  import Mic from "@lucide/svelte/icons/mic";
  import ListMusic from "@lucide/svelte/icons/list-music";
  import ListVideo from "@lucide/svelte/icons/list-video";
  import List from "@lucide/svelte/icons/list";
  import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
  import Loader from "@lucide/svelte/icons/loader";
  import History from "@lucide/svelte/icons/history";
  import Layers from "@lucide/svelte/icons/layers";
  import ScrollText from "@lucide/svelte/icons/scroll-text";
  import Check from "@lucide/svelte/icons/check";
  import CheckCheck from "@lucide/svelte/icons/check-check";
  import Clock from "@lucide/svelte/icons/clock";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import User from "@lucide/svelte/icons/user";
  import Film from "@lucide/svelte/icons/film";
  import ArrowUpDown from "@lucide/svelte/icons/arrow-up-down";
  import Filter from "@lucide/svelte/icons/filter";
  import Columns3 from "@lucide/svelte/icons/columns-3";
  import EyeOff from "@lucide/svelte/icons/eye-off";
  import ShieldCheck from "@lucide/svelte/icons/shield-check";
  import Gauge from "@lucide/svelte/icons/gauge";
  import HardDrive from "@lucide/svelte/icons/hard-drive";
  import PanelRightClose from "@lucide/svelte/icons/panel-right-close";
  import Play from "@lucide/svelte/icons/play";
  import ExternalLink from "@lucide/svelte/icons/external-link";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";

  const REGISTRY: Record<string, Component> = {
    minus: Minus,
    square: Square,
    x: X,
    "refresh-cw": RefreshCw,
    "folder-plus": FolderPlus,
    link: Link,
    "link-2": Link2,
    search: Search,
    "search-check": SearchCheck,
    download: Download,
    "download-cloud": DownloadCloud,
    pause: Pause,
    "folder-open": FolderOpen,
    folder: Folder,
    settings: Settings,
    music: Music,
    baby: Baby,
    "book-headphones": BookHeadphones,
    radio: Radio,
    "graduation-cap": GraduationCap,
    mic: Mic,
    "list-music": ListMusic,
    "list-video": ListVideo,
    list: List,
    "triangle-alert": TriangleAlert,
    loader: Loader,
    history: History,
    layers: Layers,
    "scroll-text": ScrollText,
    check: Check,
    "check-check": CheckCheck,
    clock: Clock,
    sparkles: Sparkles,
    user: User,
    film: Film,
    "arrow-up-down": ArrowUpDown,
    filter: Filter,
    "columns-3": Columns3,
    "eye-off": EyeOff,
    "shield-check": ShieldCheck,
    gauge: Gauge,
    "hard-drive": HardDrive,
    "panel-right-close": PanelRightClose,
    play: Play,
    "external-link": ExternalLink,
    "chevron-down": ChevronDown,
    "chevron-right": ChevronRight,
  };
</script>

<script lang="ts">
  let {
    name,
    size = 18,
    spin = false,
    class: cls = "",
  }: { name: string; size?: number; spin?: boolean; class?: string } = $props();

  const Cmp = $derived(REGISTRY[name]);
</script>

{#if Cmp}
  <Cmp {size} strokeWidth={2} class={`${spin ? "spin" : ""} ${cls}`.trim()} />
{/if}
