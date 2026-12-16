<div align="center">

# 🌹 Language of Love

### *22,186 ways to say "I love you" — plus five living 3D worlds inside one dark studio canvas.*

<p>
  <a href="https://uday-sv.github.io/language-of-love/">
    <img src="https://img.shields.io/badge/LIVE_DEMO-uday--sv.github.io%2Flanguage--of--love-ff5fa8?style=for-the-badge&logo=sparkles&logoColor=white" alt="Live Demo" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/Themes-5_3D_Worlds-ff5fa8?style=flat-square&labelColor=0b0a14" alt="5 Themes" />
  <img src="https://img.shields.io/badge/Languages-117-4dffa6?style=flat-square&labelColor=0b0a14" alt="117 Languages" />
  <img src="https://img.shields.io/badge/Text_Sprites-22%2C186-ff9cc4?style=flat-square&labelColor=0b0a14" alt="22,186 Sprites" />
  <img src="https://img.shields.io/badge/Three.js-WebGL-2fd18a?style=flat-square&labelColor=0b0a14" alt="Three.js" />
  <img src="https://img.shields.io/badge/React_19-TypeScript-61dafb?style=flat-square&labelColor=0b0a14" alt="React + TypeScript" />
</p>

<br />

> **Live Experience:** [**https://uday-sv.github.io/language-of-love/**](https://uday-sv.github.io/language-of-love/)

</div>

---

## ✨ What Is This?

**Language of Love** is a full-screen 3D web experience built with **Three.js**, **React**, and **TypeScript**.

When the page opens, thousands of *"I love you"* phrases written in **117 languages** stream across a starry night sky and weave themselves into a glowing 3D rose. From the top-right pill button, you can also switch smoothly between **five different 3D scenes** — each with its own choreography, interactive camera, and live-typing code panel.

---

## 🎨 Five Interactive 3D Themes

| Theme | Duration | What Unfolds | Closing Quote |
| :--- | :---: | :--- | :--- |
| 🌹 **Language of Love** | `25s` | 22,186 phrases in 117 languages stream into a crimson-pink rose, green stem, leaves & sepals, then fly through the bloom. | *"Love has no language, yet every language knows how to express it."* |
| 🪷 **Lily Bouquet** | `8s` | 8 sculpted Oriental lilies unfurl on 11 curved stems alongside 20 leaves and 4,800 glowing code glyphs. | *"Who needs flowers when you can code them?"* |
| 🌸 **Sakura Moon** | `10s` | A gnarled bonsai cherry bough arcs across a luminous full moon with 120 notched blossoms and 1,500 drifting wind petals. | *"Even the briefest bloom leaves spring in the air."* |
| 🌌 **Spiral Cosmos** | `12s` | 18,000 stars and 1,600 nebula clouds ignite from a golden core into 5 spinning logarithmic spiral arms. | *"Every atom in you was forged inside a star."* |
| ✨ **Firefly Lotus** | `10s` | Concentric ripples wake a glowing 24-petal pond lotus while 420 warm amber and mint fireflies rise into the night. | *"Still water holds the quietest light."* |

---

## 🌟 Highlights

- **117 Languages, Native Scripts** — From English, Hindi, Bengali, Arabic, Japanese, and Korean to Quechua, Māori, Georgian, Amharic, and Scottish Gaelic.
- **Smooth Scene Switching** — Switching themes disperses the active 3D scene into a soft radial veil while the code terminal decodes smoothly into the new theme's source tabs.
- **One-Draw-Call Performance** — Uses `THREE.InstancedMesh` and custom GLSL shaders so every scene runs silky-smooth on both phones and desktops.
- **Interactive Touch & Orbit** — Once a sequence finishes, drag, pinch, or tilt to explore the scene in 3D, or hit **Replay** to watch it unfold again.
- **Live Code Terminal** — A collapsible editor panel at the bottom types along with the active scene and lets you peek at its geometry and shader code.

---

## 🎬 The 25-Second Rose Story

| Time | Phase | What Happens |
| :--- | :--- | :--- |
| `00:00 – 00:01` | **Bud** | Glowing pink phrases streak in from both sides to form a closed rosebud. |
| `00:01 – 00:05` | **Stem** | A mint-green stem rises from below, growing 3 veined leaves and 5 curling sepals. |
| `00:05 – 00:10` | **Bloom** | Five golden-angle layers of petals unfurl outward as the camera sweeps overhead. |
| `00:10 – 00:17` | **Fly-Through** | The camera glides through the rose heart past oversized serif words drifting in rows. |
| `00:17 – 00:25` | **Quote** | Wide orbit revealing the full rose and stem as the closing quote fades in. |
| `00:25+` | **Explore** | Free touch/mouse orbit unlocks, and a **Replay** button lets you watch again anytime. |

---

## 🚀 Run It Locally

Make sure you have **Node.js 18+** installed, then run:

```bash
# 1. Install dependencies
npm install

# 2. Start the local dev server (http://localhost:3000)
npm run dev
```

### Useful Scripts

```bash
npm run build   # Build for production
npm run preview # Preview the production build
npm run lint    # Run TypeScript type checks
```

---

## 📁 Clean Project Map

Every folder in this repository includes a short, plain-English `README.md` explaining what lives inside:

```text
├── .github/workflows/    # Auto-deploys the app to GitHub Pages
├── index.html            # Page title, dark backdrop & global script fonts
├── src/
│   ├── App.tsx           # Main studio frame & canvas setup
│   ├── data/             # 117 "I love you" translations (22,186 sprites)
│   ├── components/       # HUD counters, theme picker & live code terminal
│   └── scene/            # Scene switcher + 5 tidy theme folders
│       ├── shared/       # Shared math, WebGL & stem helpers
│       ├── rose/         # Theme 1 — Language of Love (3D word rose)
│       ├── lily/         # Theme 2 — Lily Bouquet
│       ├── sakura/       # Theme 3 — Sakura Moon
│       ├── galaxy/       # Theme 4 — Spiral Cosmos
│       └── fireflies/    # Theme 5 — Firefly Lotus
```

| Folder | What's Inside | Guide |
| :--- | :--- | :--- |
| `.github/workflows/` | Automatic build and GitHub Pages deploy setup | [.github/workflows/README.md](./.github/workflows/README.md) |
| `src/` | App shell, layout, and global styles | [src/README.md](./src/README.md) |
| `src/data/` | 117 languages expanded into 22,186 phrases | [src/data/README.md](./src/data/README.md) |
| `src/components/` | HUD overlay, theme dropdown & live code terminal | [src/components/README.md](./src/components/README.md) |
| `src/scene/` | Scene manager, theme registry & all five 3D worlds | [src/scene/README.md](./src/scene/README.md) |

---

## 🛠️ Tech Stack

- **Three.js** — WebGL rendering, custom GLSL shaders, `InstancedMesh`, `UnrealBloomPass`, `OrbitControls`
- **React 19 + TypeScript** — Clean UI shell and type-safe scene engine
- **Vite** — Fast dev server and production bundler
- **Tailwind CSS v4** — Minimal dark glass styling

---

<div align="center">

*"Love has no language,*
*yet every language knows how to express it."*

<br />

[**✨ Open Language of Love →**](https://uday-sv.github.io/language-of-love/)

</div>
