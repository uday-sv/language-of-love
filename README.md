<div align="center">

# 🌹 Language of Love

### *22,186 ways to say "I love you" — sculpted into one living 3D rose.*

<p>
  <a href="https://language-of-love-3d.ai.studio">
    <img src="https://img.shields.io/badge/LIVE_DEMO-language--of--love--3d.ai.studio-ff5fa8?style=for-the-badge&logo=sparkles&logoColor=white" alt="Live Demo" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/Languages-117-4dffa6?style=flat-square&labelColor=0b0a14" alt="117 Languages" />
  <img src="https://img.shields.io/badge/Text_Sprites-22%2C186-ff5fa8?style=flat-square&labelColor=0b0a14" alt="22,186 Sprites" />
  <img src="https://img.shields.io/badge/Draw_Calls-1_InstancedMesh-ff9cc4?style=flat-square&labelColor=0b0a14" alt="Single Draw Call" />
  <img src="https://img.shields.io/badge/Three.js-WebGL-2fd18a?style=flat-square&labelColor=0b0a14" alt="Three.js" />
  <img src="https://img.shields.io/badge/React_19-TypeScript-61dafb?style=flat-square&labelColor=0b0a14" alt="React + TypeScript" />
</p>

<br />

> **Live Experience:** [**https://language-of-love-3d.ai.studio**](https://language-of-love-3d.ai.studio)

</div>

---

## ✨ What Is This?

**Language of Love** is a full-screen 3D web experience built with **Three.js**, **React**, and **TypeScript**.

When the page opens, thousands of *"I love you"* phrases written in **117 languages** stream across a starry night sky and weave themselves into a glowing 3D rose. It plays a smooth **25-second cinematic animation**, and once the rose finishes blooming, you can drag, pinch, and spin it around in 3D.

---

## 🌟 Highlights

- **117 Languages, Native Scripts** — From English, Hindi, Bengali, Arabic, Japanese, and Korean to Quechua, Māori, Georgian, Amharic, and Scottish Gaelic.
- **22,186 Words in One Draw Call** — Every single phrase is rendered inside one `THREE.InstancedMesh` with custom GLSL shaders for silky-smooth performance on mobile and desktop.
- **Cinematic 25-Second Sequence** — Automated camera choreography with smooth damping, soft bloom, and a live phase progress bar.
- **Interactive Touch & Orbit** — After the 25-second show finishes, drag to orbit, pinch to zoom, and feel the petals sway gently with your touch.
- **Live Code Terminal** — A collapsible editor panel at the bottom types through all 117 languages in real time and lets you inspect the petal coordinates and shader logic.

---

## 🎬 The 25-Second Story

| Time | Phase | What Happens |
| :--- | :--- | :--- |
| `00:00 – 00:01` | **Bud** | Glowing pink phrases streak in from both sides to form a closed rosebud. |
| `00:01 – 00:05` | **Stem** | A mint-green stem rises from below, growing 3 veined leaves and 5 curling sepals. |
| `00:05 – 00:10` | **Bloom** | Five golden-angle layers of petals unfurl outward as the camera sweeps overhead. |
| `00:10 – 00:17` | **Fly-Through** | The camera glides through the rose heart past oversized serif words drifting in rows. |
| `00:17 – 00:25` | **Quote** | Wide orbit revealing the full rose and stem as the closing quote fades in. |
| `00:25+` | **Explore** | Free touch/mouse orbit unlocks, and a **Replay** button lets you watch again anytime. |

---

## 🌸 How the Rose Is Built

Every sprite has an exact home on the procedural 3D flower:

| Part | Sprites | Share | Color Palette |
| :--- | :---: | :---: | :--- |
| **Petals & Heart** (33 petals across 5 golden-angle layers) | `16,640` | `75%` | Deep crimson → hot pink `#ff5fa8` → blush rim |
| **Curved Stem** (Catmull-Rom tube) | `2,662` | `12%` | Glowing mint `#2fd18a` → `#4dffa6` |
| **3 Veined Leaves** (margins, midrib & pinnate veins) | `1,775` | `8%` | Glowing mint `#4dffa6` |
| **5 Calyx Sepals** | `1,109` | `5%` | Soft emerald mint |
| **Total** | **`22,186`** | **`100%`** | |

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

## 📁 Project Structure & Folder Guides

Each folder inside `src/` has its own simple `README.md` explaining every file inside it:

| Folder | What's Inside | Guide |
| :--- | :--- | :--- |
| `src/` | App entry point, main layout shell & global styles | [src/README.md](./src/README.md) |
| `src/data/` | 117 languages expanded into 22,186 phrases + tests | [src/data/README.md](./src/data/README.md) |
| `src/components/` | HUD counters, closing quote, progress bar & live code terminal | [src/components/README.md](./src/components/README.md) |
| `src/scene/` | Three.js engine, rose math, texture atlas, GLSL shaders & 25s timeline | [src/scene/README.md](./src/scene/README.md) |

```text
├── index.html                  # Fonts & page metadata
├── src/
│   ├── App.tsx                 # Main layout & canvas wiring
│   ├── components/
│   │   ├── HudOverlay.tsx      # Counters, progress bar, quote & replay
│   │   └── TerminalPanel.tsx   # Collapsible live-typing code panel
│   ├── data/
│   │   └── languageData.ts     # 117 languages expanded to 22,186 phrases
│   └── scene/
│       ├── flowerGeometry.ts   # Procedural rose bud, petals, stem & leaves
│       ├── textAtlas.ts        # Dynamic canvas texture atlases
│       ├── shaders.ts          # Custom GLSL vertex & fragment shaders
│       ├── timeline.ts         # 25-second camera & bloom choreography
│       └── RoseExperience.ts   # Three.js engine, bloom & touch controls
```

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

[**✨ Open Language of Love →**](https://language-of-love-3d.ai.studio)

</div>
