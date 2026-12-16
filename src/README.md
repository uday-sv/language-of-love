# `src/` — Application Source Code

This folder holds everything that makes the app look, feel, and animate the way it does.

It is divided into 3 clean parts so the **words**, the **UI**, and the **3D scenes** stay easy to read and tidy.

## Files Here

| File | What It Does |
| :--- | :--- |
| `main.tsx` | Starts the app and mounts React into `index.html`. |
| `App.tsx` | The main studio frame. Creates the 3D stage, connects the HUD and bottom code terminal, and supports `?scene=rose\|lily\|sakura\|galaxy\|fireflies&t=<sec>&pause=1` URL shortcuts. |
| `index.css` | Global dark `#04030a` styling, fonts, theme pill shimmer, and smooth terminal reveal animations. |

## Subfolders

| Folder | What's Inside | Guide |
| :--- | :--- | :--- |
| `data/` | All 117 "I love you" translations expanded into 22,186 phrases. | [data/README.md](./data/README.md) |
| `components/` | The floating HUD counters, theme picker button, and collapsible code terminal. | [components/README.md](./components/README.md) |
| `scene/` | The scene switcher and the five self-contained 3D animation folders. | [scene/README.md](./scene/README.md) |
