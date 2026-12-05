# IS351 Theme

A theme showcase for an Arabic-first study interface. The preview includes the warm color palette, the RTL exam chooser, drifting sand, and the **IS351 Signature** opening animation.

[See the original website](https://is351-vercel.vercel.app/)

![IS351 exam chooser with warm colors and color-coded study features](docs/chooser.jpg)

## How it was made

- **Color and layout.** CSS custom properties hold the sand, ivory, and brown palette and its dark-mode counterparts. Logical CSS properties keep the layout aligned in RTL. The four feature labels use separate accent colors so they are easy to scan. [Theme styles](styles.css)
- **Opening animation.** CSS keyframes reveal `IS` and `351` in two stages, followed by a thin underline. JavaScript controls the 1.5-second intro and the replay button. [Preview controls](theme-preview.js)
- **Sand.** A canvas animation drifts small grains along the lower part of the screen. It pauses when the tab is hidden and stays still when the system requests reduced motion. [Canvas animation](sand-background.js)
- **Accessibility.** Native buttons and links retain keyboard focus states. The intro can be dismissed with Escape, and reduced motion skips the automatic intro.

The repository contains the theme preview and screenshots. Course questions, answer keys, slides, and student data are kept outside it.

## Design choices

The comparison produced three opening concepts. The final choice was the **IS351 Signature**, with a different color for the numerals and a longer intro. The feature list became colored labels on the exam chooser.

## Try the preview

Requires Node.js 22 or newer and no dependencies.

```sh
npm run preview
```

Open [localhost:3510](http://127.0.0.1:3510/) to switch between light and dark mode or replay the intro. Run `npm run check` to check the JavaScript modules.

### Theme applied to a content page

![The same palette and card styles on the live IS351 summary library](docs/summaries.jpg)

Built by **Fares Albukairi**
