<p align="center"><img src="docs/logo.png" width="128" alt="Pista logo: a green chameleon on a pistachio"></p>

<h1 align="center">Pista</h1>

**Other apps track what you eat. Pista understands why.**

Pista is a food and mood companion for phones: a paper-cut chameleon that looks at your plate, works out what's in it, and talks with you about how your day is going. It logs meals from a photo or a sentence, notices how your mood and your eating connect, and helps you find food nearby that fits the rest of your day.

It's built for the Indian plate first, so it knows an idli from a dosa and two rotis from one. It's built to be kind: no streaks to break, no red numbers, no guilt.

[**Try the live app**](https://pista-food.expo.app) · [**Download for Android**](../../releases/latest) · [How it works](#how-it-works) · [Run it yourself](#run-it-yourself)

<p align="center">
  <img src="docs/screens/home.jpg" width="200" alt="Home: Pista the chameleon on a vine, with the line 'A messy day still grows something.'">
  <img src="docs/screens/chat.jpg" width="200" alt="Chat: 'had a masala dosa and a filter coffee for dinner' turned into a 450 calorie meal card">
  <img src="docs/screens/food.jpg" width="200" alt="Food: calories left, protein, carbs and fat bars, and the day's meals with scores">
  <img src="docs/screens/eat-out.jpg" width="200" alt="Eat out: a Google map in the app's colours with numbered places nearby">
</p>

---

## The problem

Most calorie apps are good at counting and bad at people. They make logging a chore, they stumble over home-cooked Indian food, and they treat a late-night snack as a mistake to fix rather than a moment to understand. Many people quit within weeks, and the ones who stay often end up anxious about food.

Pista starts from a different question: *why* did you eat that? Stress, boredom, a skipped lunch and a long day show up in what we eat. An app that notices those links, and talks to you like a friend rather than a scale, can help more than another number.

## What it does

| | |
|---|---|
| **Snap your plate** | Take a photo and Pista lists each food with its portion, calories, protein, carbs and fat. If it isn't sure (how many samosas? was that fried?), it asks one or two quick questions instead of guessing, and the answers update the numbers instantly. |
| **Just tell it** | "Two dosas. Well, one and a half." Pista turns plain sentences, typed or spoken, in English or Hinglish, into a meal card you can log with one tap. You can fix or remove meals the same way. |
| **A companion, not a tracker** | Pista is a character. It walks between tabs, peeks over the edge of the screen, changes colour with your food, and follows your finger with its eyes. Chat replies stream word by word, and common replies (hello, thanks, "yes, log it") are instant. |
| **Mood and cravings** | Tap how you feel, or vent. Pista listens, saves your mood, and offers a one-minute guided breathing exercise when you're tense. Over time it finds patterns, such as cravings that tend to hit on stressful evenings, and gently points them out. |
| **Eat out** | Pista finds places within walking distance on Google Maps, closest first, with ratings and whether they're open now. For each one it suggests a dish that fits the calories and protein you have left, and it can read a real menu from the restaurant's website or a photo you take at the counter. |
| **Your week** | Every day becomes a small paper-cut picture that grows with what you ate, alongside a calorie chart, your weight and what Pista noticed. |
| **Safe by design** | If a message suggests someone may be in crisis, helplines appear straight away. This check runs on the phone, works offline, and those messages are never sent to the AI. |

## How it works

```mermaid
flowchart LR
  subgraph Phone["Phone (Android app or browser)"]
    UI["Screens and the Pista character<br/>React Native + Expo Router"]
    Local["On the phone<br/>meal scores, patterns, instant replies,<br/>crisis check, saved data"]
  end
  subgraph Server["Server (Expo Router API routes)"]
    Chat["/api/chat"]
    Analyze["/api/analyze"]
    Places["/api/places · /api/where"]
    Menu["/api/menu"]
  end
  Gemini["Google Gemini"]
  Maps["Google Maps Places<br/>(OpenStreetMap as backup)"]
  Photon["Photon<br/>(place name search)"]

  UI --> Local
  UI --> Chat & Analyze & Places & Menu
  Chat & Analyze & Menu --> Gemini
  Places --> Maps & Photon
```

- **The phone does as much as it can.** Meal scores, mood patterns, daily targets, quick replies and the crisis check all run on the phone, with no network and no AI. That keeps the app fast, private and predictable: the same food always gets the same score.
- **The server holds the keys.** Every call to Gemini and Google Maps goes through API routes on the server, so no secret ships inside the app. The same code runs locally and on [EAS Hosting](https://docs.expo.dev/eas/hosting/introduction/).
- **AI answers come back as typed data.** Each Gemini request asks for JSON matching a [Zod](https://zod.dev) schema, and the server checks the answer before using it. The server also sanity-checks the AI: if a food's calories don't match its protein, carbs and fat, or the spoken total doesn't match the card, the numbers are corrected.
- **Speed comes from racing.** Free AI models are sometimes overloaded. Pista sends the request to more than one model a few seconds apart and takes whichever answers first, so a slow model never leaves you waiting. Chat replies stream as they're written.
- **Daily targets** use the Mifflin-St Jeor equation for resting energy, adjusted for activity and goal, with protein set per kilogram. Pista won't suggest eating less to someone for whom that would be unwise.

## Built with

- [Expo](https://expo.dev) SDK 58 and React Native 0.88, one codebase for Android, iOS and the web
- [Expo Router](https://docs.expo.dev/router/introduction/) for screens and server API routes
- [React Native Reanimated](https://docs.swmansion.com/react-native-reanimated/) and [react-native-svg](https://github.com/software-mansion/react-native-svg) for the hand-made paper-cut art and animation
- [Google Gemini](https://ai.google.dev) for food photos, chat and menu reading
- [Google Maps Platform](https://developers.google.com/maps) (Places API and Maps JavaScript API), with [OpenStreetMap](https://www.openstreetmap.org) and [Photon](https://photon.komoot.io) as free fallbacks
- [Zod](https://zod.dev) for checking every request and AI answer
- [EAS Build](https://docs.expo.dev/build/introduction/) for the Android app and [EAS Hosting](https://docs.expo.dev/eas/hosting/introduction/) for the website and server
- TypeScript throughout

## Run it yourself

You need Node.js 20 or newer and a free [Gemini API key](https://aistudio.google.com/api-keys).

```bash
git clone https://github.com/jaswanthkumarbolla/pista.git
cd pista
npm install
cp .env.example .env    # then paste your keys into .env
npx expo start
```

Open the address it prints in a browser, or scan the QR code with [Expo Go](https://expo.dev/go) on your phone.

| Setting in `.env` | Needed? | What it does |
|---|---|---|
| `GEMINI_API_KEY` | Yes | Food photos, chat and menu reading. Without it, only the sample plate works. |
| `GOOGLE_MAPS_KEY` | Optional | Google places, ratings and the live map in Eat out. The free [Maps Demo Key](https://developers.google.com/maps/demo-key) is enough. Without it, Eat out uses OpenStreetMap. |

Phone browsers only share your location and the live camera on an `https` page. To test those on a phone, run `npx expo start --tunnel` (this needs a free Expo account and `npx expo login`).

### Deploy

```bash
# Website and server, on EAS Hosting
npx expo export --platform web
npx eas-cli@latest deploy --prod --environment production

# Android app (an installable APK)
npx eas-cli@latest build -p android --profile preview
```

Store the keys in your Expo project first, for example `npx eas-cli@latest env:create --name GEMINI_API_KEY --value <key> --environment production --visibility sensitive`. The Android app talks to the hosted server set as `origin` for `expo-router` in `app.json`.

## Project structure

```
src/
├── app/                  Screens (Expo Router): every file is a route
│   ├── (tabs)/           Home, Food and Eat out, plus the tab bar
│   ├── api/              Server routes: chat, analyze, meal, places, where, menu, map-key
│   ├── hello.tsx         First run: meet Pista and set your daily target
│   ├── scan.tsx          Camera, follow-up questions and the result
│   ├── meal.tsx          One meal, food by food
│   ├── me.tsx            Your profile, plan and week
│   └── breathe.tsx       One guided minute of breathing
├── components/           The Pista character, chat, maps, charts and paper-cut UI
└── lib/                  App logic: Gemini client, scoring, patterns, targets, storage
```

## What I learned

- **Free AI is slow in a way averages hide.** Most Gemini replies took one to three seconds, but sometimes a model was overloaded or hung for over 40 seconds. Racing two models, streaming the reply, and answering simple messages on the phone made the app feel quick even when one model wasn't.
- **The model should explain, not count.** Early versions let the AI say one calorie total and show a different one on the card, or price a side dish at 0 calories. Moving the maths to code (totals, macro checks, scores) and leaving the language to the model made it both faster and more trustworthy.
- **Ask, don't guess.** A photo can't tell you whether that was one samosa or two. Asking a single quick question, then applying the answer on the phone, gave better numbers than any amount of prompt tuning.
- **Data you expect isn't always there.** I assumed Google Maps would hand over restaurant menus. Its API has none, and the free Demo Key has no photos either. Designing the app to stay useful with missing data, with suggested dishes and a "photograph the menu" fallback, mattered more than any single integration.
- **The web has rules phones don't.** Location and the live camera silently fail on plain `http` pages on phones. Learning why, and adding clear fallbacks, fixed bugs that looked like broken code.
- **Tone is a feature.** For something as personal as food, small word choices matter: "past your plan" instead of "over budget", no scolding, helplines that appear without waiting for the AI. I treated wording and safety as part of the product, not polish.

## Limitations and privacy

- **This is a prototype.** Calorie and nutrition numbers are estimates and are not medical advice.
- **Suggested dishes in Eat out are typical for that kind of restaurant**, not read from its actual menu, unless the place lists a website or you photograph the menu.
- **Your data stays on your phone.** Meals, moods and your profile are stored on the device. What you send to the chat or as a photo goes to Gemini to be answered. On Gemini's free tier Google may use that data to improve its products, so turn on billing for a real launch.
- **The server has no login or rate limiting yet**, and the free API tiers have small daily limits.

## Roadmap

- Read restaurant menus automatically from published menu photos
- Accounts and sync across devices
- Reminders around the times your patterns show are hardest
- An iOS build

## License

[MIT](LICENSE)
