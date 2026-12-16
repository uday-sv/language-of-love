# `.github/workflows/` — Auto-Deploy to GitHub Pages

This folder tells GitHub how to build and publish the website automatically whenever new changes are pushed.

## Files

| File | What It Does |
| :--- | :--- |
| `deploy.yml` | Runs when code is pushed to `main`: installs packages, checks TypeScript types (`npm run lint`), builds the static bundle (`npm run build`), and publishes the `dist/` folder to GitHub Pages. |
