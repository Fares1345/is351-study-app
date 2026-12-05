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

## Prompts to recreate the theme

Use these example prompts in order in the same HTML, CSS, and JavaScript project.

### 1. Build the Arabic exam chooser

> Build a responsive, Arabic-first exam chooser for **IS351 Project Management**. Set the page to RTL and keep the English wordmark and chapter codes LTR. Use an ivory background (`#f6f0e7`), warm white cards (`#fffaf3`), and a muted brown accent (`#806346`). Add a dark palette with an espresso background (`#211b16`) and a warm tan accent (`#d8bb94`). Follow the system theme by default and provide a theme toggle. Place the headline and the exam chooser side by side on wide screens and stack them on phones. Use two rows for Midterm and Final, with bars on an 11-chapter scale showing CH01–CH04 and CH05–CH11. Below the chooser, show four compact labels for lecture summaries, practice, mock exam, and mistake review. Give them sage, brown, ochre, and terracotta accents. Use section labels and chapter ranges as the preview content.

### 2. Add drifting sand

> Add a soft amber glow near the lower-left corner and drifting sand behind the exam chooser. Draw small grains on a fixed canvas with pointer events disabled. Concentrate them in the lower third of the viewport and let them drift slowly from right to left, with slight variation in speed, size, opacity, and vertical movement. Use fewer grains on phones and cap the canvas pixel ratio. Change the sand color with the theme, pause animation in background tabs, and render a still frame when reduced motion is enabled.

### 3. Create the IS351 Signature intro

> Create a full-screen opening animation called **IS351 Signature**. Center the small IS icon above the wordmark and put the Project Management subtitle underneath. Reveal `IS` first and `351` a beat later. In light mode use dark brown (`#35281d`) for `IS` and warm brown (`#75583d`) for `351`. In dark mode use cream (`#f2e6d4`) and sand (`#d9bc99`). Follow with a short, thin underline under the wordmark. Hold the intro for about 1.5 seconds, then fade into the chooser over 200 ms. Add a replay button and let Escape dismiss the intro. Skip automatic playback when reduced motion is enabled and show a still version on request.

## Run the preview locally

Requires Node.js 22 or newer and no dependencies.

```sh
npm run preview
```

Open the preview in your browser to switch between light and dark mode or replay the intro. [Open the local preview](http://127.0.0.1:3510/)

Run `npm run check` to verify the JavaScript syntax.

### Theme applied to a content page

![The same palette and card styles on the live IS351 summary library](docs/summaries.jpg)

Built by **Fares Albukairi**
