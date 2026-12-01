# DataryIQ

A mobile-first learning app for data analytics: short swipeable lessons plus spaced-repetition flashcards.

**Try it:** https://bosola-oj.github.io/DataryIQ/

## Features
- **Quick Learn**: lessons that teach a topic from scratch: why it matters, plain-English explanations, worked examples, common mistakes, quizzes with feedback on every answer, and interview-style questions.
- **Flashcards**: tap to flip, swipe right if you knew it and left if you didn't. Cards come back on a spaced-repetition schedule (1, 3, 7, 16, 35, 90 days).
- **Motivation**: XP, levels, a daily goal, streaks, combos and a personal greeting.
- Works offline and installs to your phone's home screen. Progress is saved on your device only.

## Topics
16 topics, 190 lessons, 1,808 cards and 999 flashcards:

| Topic | Lessons | Flashcards |
|---|---|---|
| SQL & Databases | 14 | 82 |
| Excel for Analysis | 14 | 88 |
| Pandas Essentials | 12 | 70 |
| Data Cleaning & Wrangling | 11 | 62 |
| Python Basics | 14 | 80 |
| Data Visualisation in Python | 11 | 60 |
| Tableau & Data Visualisation | 13 | 69 |
| Regression | 12 | 64 |
| Machine Learning: Classification | 12 | 62 |
| Clustering & Segmentation | 10 | 46 |
| Text Analytics & NLP | 12 | 53 |
| R Programming | 12 | 66 |
| APIs & Web Data | 10 | 50 |
| Data Analytics Foundations | 11 | 48 |
| Data Storytelling | 11 | 51 |
| Business Recommendations | 11 | 48 |

## How it's built
- Plain HTML, CSS and JavaScript, with no framework and no build step. The app lives in `docs/`, which GitHub Pages serves.
- Lessons are written in a simple text format (`content/`) and converted to JSON with `build_content.py`.
- Code examples were run and checked before publishing (Python with Pandas 3.0, scikit-learn and statsmodels; R 4.3 with the tidyverse), so the outputs shown in lessons are real.

Built by Bosola as a revision tool after completing the LSE Data Analytics Career Accelerator.
