# IS351 Study App

A bilingual study web app for a project management course. It gives students a place to review the material, practice with feedback, check their readiness in a mock exam, and challenge classmates in a shared room.

[Open the live app](https://is351-vercel.vercel.app/)

An Arabic study app for Project Management with summaries, practice, mock exams, and friend challenges. The course questions are in English.

## What the app does

- Provides separate study areas for the midterm and final, with a chapter index and study roadmap
- Uses separate question pools for training and mock exams so students can check their readiness after practice
- Saves bookmarks, attempts, and progress in the browser and supports reviewing missed questions
- Supports shareable challenge rooms with server-side scoring and Redis-backed room state
- Includes an Arabic RTL interface, accessible keyboard navigation, and reduced-motion support

## Screenshots

| Exam selection | Summary library |
| --- | --- |
| ![Arabic exam chooser showing the midterm and final ranges and colored study feature labels](docs/chooser.jpg) | ![Midterm summary library with chapter cards and links to open or download summaries](docs/summaries.jpg) |

## Preview locally

Requires Node.js 22 or newer. The local preview renders the exam chooser and opens the hosted study sections when selected. Use the live app for quizzes, course materials, and challenge rooms.

```sh
npm run preview
```

Open [localhost:3510](http://127.0.0.1:3510/). Run `npm run check` to check the frontend and server modules.

## Code map

| Source | Purpose |
| --- | --- |
| `app.js`, `final-app.js` | Arabic UI, navigation, and exam workflows |
| `core.js`, `final-core.js`, `exam-review.js` | Question selection, scoring, progress, and correction views |
| `course-roadmap.js`, `study-motion.js` | Study map interactions, focus, and scroll behavior |
| `challenge.js`, `challenge-view.js` | Challenge lobby, room screens, and results |
| `api/`, `server/` | Vercel entry points, challenge state, and answer statistics |

The production site runs on Vercel with JavaScript modules in the browser, Node.js API handlers, and Redis-backed shared state. This public portfolio repository includes the interface and application code. Course PDFs, assessment banks, slide-derived topic mappings, and private configuration are managed separately.

Built by **Fares Albukairi**
