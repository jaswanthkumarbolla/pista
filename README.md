# Pista

Other apps track what you eat. Pista understands why.

A paper-cutout chameleon that sees your food, asks how you are, and learns what your cravings are really about, so it can turn up before the hard moment.

## Try it

- **Website:** https://pista-food.expo.app (works on any phone browser; allow location and camera)
- **Android app:** download the APK from this repository's [Releases](../../releases/latest) and open it on your phone. Android asks you to allow installing apps from your browser the first time.

## Run it yourself

1. Copy `.env.example` to `.env` and paste a free Gemini API key from https://aistudio.google.com/api-keys. Without one, only the sample plate works. A Google Maps key (the free Maps Demo Key works) adds Google places and the live map to Eat out.
2. `npx expo start`
3. Install **Expo Go**, join the same Wi-Fi as this computer, and scan the QR code.

If the Wi-Fi blocks phone-to-computer traffic, use `npx expo start --tunnel` (needs `npx expo login`). Phone browsers only share location and the camera on an `https` link.

To publish: `npx expo export --platform web` then `npx eas-cli@latest deploy --prod --environment production` for the website and server, and `npx eas-cli@latest build -p android --profile preview` for the Android APK. The keys live in the Expo project as sensitive environment variables.

## Where things are

- `src/app/hello.tsx`: the pet meets you and sets your daily target
- `src/app/scan.tsx`: camera, questions, result
- `src/app/(tabs)/`: Home, Food and Eat out, with the menu bar and the profile button (top right) in `_layout.tsx`
- `src/app/me.tsx`: your profile and plan, then the week as a gallery, with calories, mood and weight
- `src/components/Chat.tsx`: the companion, opened from any tab. It logs, fixes and removes meals, saves moods and talks through cravings
- `src/app/api/chat+api.ts`, `src/lib/chat.ts`: Pista's side of the chat, through Gemini. Replies stream word by word
- `src/lib/instant.ts`: replies the phone gives on its own (hello, thanks, mood buttons, "yes, log it"), with no wait
- `src/app/meal.tsx`: one meal, food by food. `src/lib/rating.ts` scores each food on the phone, `src/app/api/meal+api.ts` adds the notes
- `src/lib/patterns.ts`: finds hard times and links between mood and meals. Runs on the phone, and needs at least three repeats
- `src/components/Trail.tsx`, `Runner.tsx`, `Hideout.tsx`: Pista walking the vine on Home, crossing between tabs, and hiding
- `src/components/Gaze.tsx`: eyes that follow the cursor or finger
- `src/lib/ear.ts` listens, `src/lib/help.ts` shows helplines
- `src/app/breathe.tsx`: one guided minute, with vibration
- `src/components/EatOut.tsx`: the Eat out tab. Places within walking distance, with photos, ratings, open now, dishes that fit the day, and Google Maps directions
- `src/lib/dishes.ts`: typical dish values and how places are ranked
- `src/app/api/places+api.ts`: nearby places from Google Maps when `GOOGLE_MAPS_KEY` is set (free Demo Key: 100 requests a day, about 7 per search; user-posted photos are not included), otherwise from OpenStreetMap, no key needed
- `src/app/api/where+api.ts` and `src/lib/lookup.ts`: suggestions while you type an area, town or district (Photon, OpenStreetMap data)
- `src/components/LiveMap.web.tsx`: the live Google map on Eat out, in the app's colours. Drag the eye or tap to move where you are. Needs `GOOGLE_MAPS_KEY`; the phone app keeps the paper map
- Location and the live camera need an `https` link on a phone browser. Plain `http://<your-mac>:8081` can only type an area
- `src/app/api/menu+api.ts`: reads a restaurant's real menu, from its website or a photo of the menu taken at the counter. Google's map data has no menus, so Eat out never guesses dishes
- `src/app/api/analyze+api.ts`: server route that asks Gemini about the plate. The key stays here.
- `src/lib/gemini.ts`: the one place that talks to Gemini, and where the model is chosen
- `src/components/Pet.tsx`, `Jungle.tsx`: the art

## Before a live demo

Gemini's free limits are small: the best photo model allows 5 requests a minute and 20 a day (checked December 2026). The app moves to the next free model when one runs out; the list is in `src/lib/gemini.ts`. Avoid heavy testing on demo day.

The free map server can be slow or down. Open **Eat out** at the venue beforehand: results are saved on the phone for a week and used if the server fails.

## Before real people use it

On Gemini's free tier, Google may use what is sent to improve its products, and people may read it. Its terms say not to send personal or sensitive information, and to use it only in apps for adults. Turn on billing for the Gemini project before real users share meals and moods.

## Before putting the server online

The `/api` routes have no login or rate limit. That is fine on your own Wi-Fi, but anyone who finds a public URL could spend your API credit.
