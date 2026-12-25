# NiNiExamBuddy

> Padhai, but make it a roast.

NiNiExamBuddy is a free, local-first Hinglish AI study buddy. NiNi turns doubts into desi analogies, step-by-step explanations and one quick check question, then turns the same chat into quizzes, flashcards, mini games, cheat sheets and one-page revision visuals.

Canonical site: https://niniexambuddy.vercel.app/

## What makes it different

- **Hinglish first:** explanations mix Roman-script Hindi and English the way students actually talk. A plain Seedha tone removes the jokes on demand.
- **NiNi Ladder:** each answer starts with a direct explanation, adds a desi analogy from your interests, a step-by-step breakdown, a memory hook and a check question.
- **Photo and PDF doubts:** send a question photo, PDF, DOCX or text notes. Stash files are parsed in the browser and cited in answers.
- **A complete study kit:** exam-centre quizzes, flip-card decks, playable mini games, cheat sheets and one-page visuals.
- **Six teachers plus your own:** NiNi, Sharma Ji Ka Beta, Kota Wale Bhaiya, Dadi Maa, Jugaadu Senior and Filmy Director, plus a custom character studio.
- **Awaaz and mic:** character voices read replies aloud. On-device mic dictation writes doubts locally after a one-time model download.
- **Self-learning:** occasional one-tap questions save notes for this chat, a folder or everywhere.
- **Local-first:** chats, documents, learner profile, memories and progress live in your browser's IndexedDB, scoped to your account.
- **Six Rough Copy themes:** Rough Copy, Raat 2 Baje, Chalk & Duster, Bubblegum Backbencher, Mango Lassi and Diwali Dhamaka.

## Who it is for

Class 6 to 12 students, college students, JEE, NEET, CAT, GATE and government-exam aspirants, working professionals and anyone learning in Hinglish.

## How it works

1. Sign in once with Google or email on Auth0's hosted page. The app never sees your password.
2. Complete a 60-second, 9-step intro so NiNi learns your level, interests, shaky subjects, strong subjects and preferred teaching style.
3. Ask by typing, speaking, attaching a photo or adding notes. NiNi explains and offers tools to test, play and revise.
4. Everything you create stays in your browser for that account. There is no server database.

## Privacy

Auth0 handles login. Chats, files, memories, quizzes and settings stay in your browser's IndexedDB per signed-in account. When you send a question, the context needed for that reply goes through the API to the AI provider. Optional LangSmith tracing is off by default and hides message content when enabled. Vercel Web Analytics counts cookieless page views only.

## Pricing

Free to use. No paywall, trial timer or card.

## Start

Open the live app at https://niniexambuddy.vercel.app/ and choose **Intro shuru karo** or **Chat kholo**. You will sign in at `/login`, finish the intro at `/welcome` if needed, and land in your first chat.

More detail: [full product guide](https://niniexambuddy.vercel.app/llms-full.txt) and [README](https://github.com/GautamVhavle/NiNiExamBuddy/blob/main/README.md).
