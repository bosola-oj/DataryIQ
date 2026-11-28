# DataryIQ

A mobile-first learning app for data analytics: short swipeable lessons plus spaced-repetition flashcards.

**Try it:** https://YOUR-USERNAME.github.io/DataryIQ/

## Features
- **Quick Learn**: lessons that teach a topic from scratch: why it matters, plain-English explanations, worked examples, common mistakes, quizzes with feedback on every answer, and interview-style questions.
- **Flashcards**: tap to flip, swipe right if you knew it and left if you didn't. Cards come back on a spaced-repetition schedule (1, 3, 7, 16, 35, 90 days).
- **Motivation**: XP, levels, a daily goal, streaks, combos and a personal greeting.
- Works offline and installs to your phone's home screen. Progress is saved on your device only.

## Topics
Pandas Essentials is live. Coming next: Data Cleaning & Wrangling, SQL, Excel, Python, visualisation, machine learning and more.

## How it's built
- Plain HTML, CSS and JavaScript, with no framework and no build step. The app lives in `docs/`, which GitHub Pages serves.
- Lessons are written in a simple text format (`content/`) and converted to JSON with `build_content.py`.
- All code examples were run against Pandas 3.0.

Built by Bosola as a revision tool after completing the LSE Data Analytics Career Accelerator.
