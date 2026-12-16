# Reviva

Set a goal. Finish it. Meet the people doing the same.

A mobile app for personal-growth quests across sports, creative and learning activities, with proof posts
and local meetups. Closed beta in Chennai.

| Part                       | Stack                                                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| App (`/`)                  | Expo SDK 58, Expo Router, TypeScript, Material Community Icons, design from the "Reviva UI kit" (light and dark) |
| API (`server/`)            | Node 22, Fastify 5, MongoDB 7 driver, Zod, JWT (jose), WebSocket                                                 |
| Contract (`shared/api.ts`) | Request and response types imported by both sides                                                                |
| Database                   | MongoDB Atlas: geo (2dsphere) indexes for Nearby, GridFS for photos                                              |

## Design

The UI follows the "Reviva UI kit" design canvas: white screens, ink text, one calm green
(`#17705D`), hairlines instead of shadows, Archivo for headings and Public Sans for text. Tokens live in
`src/theme/tokens.ts`. Five tabs, icons only: Home (feed and quest stories), Explore (search and
browse), Post proof (this week's quests), Meetups, Profile. The kit's muted grey is darkened slightly
(`#666D7A`) so it passes 4.5:1 on the grey fill, and the dark theme mirrors the kit.

## Run it locally

You need Node 22+, a MongoDB Atlas cluster, and a phone with Expo Go (or the APK below) on the same Wi-Fi.

```bash
# 1. API
cd server
cp .env.example .env        # set MONGODB_URI; leave Twilio empty for local work
npm install
npm run seed                # 60 quests and 14 Chennai venues (safe to run again)
npm run dev                 # http://localhost:4000, sign-in codes are printed in this log

# 2. App (new terminal, repository root)
cp .env.example .env        # EXPO_PUBLIC_API_URL=http://<your Mac's Wi-Fi IP>:4000
npm install
npx expo start
```

Without Twilio configured, the API runs in development mode: each sign-in code is printed in the server log
(or fixed to `DEV_OTP_CODE` if you set it). The server refuses to start in production without Twilio.

## Try it without Atlas or Twilio

```bash
cd server && npm run dev:memory     # API on :4000 with a throwaway in-memory MongoDB, quests seeded
# sign in with any Indian mobile number and the code 123456
```

## Checks

```bash
npx tsc --noEmit && npx expo lint && npm run format:check   # app
npm run check:contrast                                      # theme colours meet WCAG contrast in both themes
cd server && npm run typecheck && npm test                  # API: 78 tests against an in-memory MongoDB
```

CI runs all of these on every push (`.github/workflows/ci.yml`).

## Deploy the API

`render.yaml` is a Render blueprint (Docker, Singapore region, health check on `/health`). Connect the
repository at dashboard.render.com/blueprints, then set `MONGODB_URI` and the Twilio values. `JWT_SECRET` is
generated for you. In Atlas, allow Render's outbound IPs under Network Access.

The image is built from `server/Dockerfile` with the repository root as context. Any Docker host works.

## Build the Android APK

```bash
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export EXPO_PUBLIC_API_URL=https://your-api.onrender.com     # baked into the build
npx expo prebuild -p android --clean
cd android && ./gradlew assembleRelease
# -> android/app/build/outputs/apk/release/app-release.apk
```

Plain `http://` URLs are allowed only when `EXPO_PUBLIC_API_URL` itself is http (a local test build); see
`app.config.ts`. The release build is signed with the debug key, which is fine for sideloading. Use EAS Build
or your own keystore before publishing to the Play Store.

## Download page

The API also serves a public site: `/` is the download page, `/download` redirects to the current APK and
`/privacy` is the privacy policy (a public URL the Play Store asks for). Files live in `server/public`.
`release.json` there holds the version, size and checksum shown on the page. The APK itself is hosted as a
GitHub release in the public repo `manicdon7/reviva-releases` (this repository is private). To ship an update:

```bash
node scripts/make-icons.mjs                 # only if the logo changed (npm i --no-save @resvg/resvg-js first)
# build the APK (see above), then:
gh release create v1.4.0 dist/reviva-1.4.0.apk#reviva.apk --repo manicdon7/reviva-releases --title 1.4.0
# update server/public/release.json (version, date, sizeMb, sha256) and push; Render redeploys the page
```

Set `APK_URL` on Render to point the button somewhere else, and `SUPPORT_EMAIL` to show a contact address.

## How it works

**Auth.** Phone number and a 6-digit SMS code (Twilio Verify). The API issues a 15-minute access token and a
60-day refresh token. Refresh tokens are stored hashed, rotate on every use, and are revoked on sign-out. The
app keeps them in the Keychain or Keystore (`expo-secure-store`) and refreshes a minute before expiry.

**Usernames.** Everyone picks a unique @username when they sign up (3 to 20 letters, numbers, dots or
underscores). Search finds people by username first, then name, with typo tolerance. Accounts made before
usernames existed are asked to choose one on their next launch.

**Editing and undoing.** Nothing is locked in. Edit a post's caption, feeling or visibility; edit or delete your
comments (and any comment on your own posts); edit or unsend chat messages (press and hold); edit a meetup you
host; rename or remove quests you made. Deleting a post takes back the quest progress and the streak day it added:
the streak is rebuilt from the posts that remain.

**Spelling and other names.** 42 activities are suggested, and anything else can be typed. "Soccer" and
"jogging" are understood as Football and Running. A likely misspelling in the app asks "Did you mean
Swimming?" first. On the server a name one letter away from a known activity (5+ letters) is merged into it, so
communities never split into "swimming" and "swiming". Names that differ by a number are never merged. Search
is typo-tolerant for activities and people too. Logic: `shared/api.ts` and `server/src/services/activities.ts`.

**Any activity.** People are not limited to a fixed list. They pick from the popular activities or type their
own ("rock climbing", "kite flying", Tamil names work too), follow up to 20, and change them or their main goal
any time in Settings. Names are normalised (`normaliseActivity` in `shared/api.ts`). Activities with no
hand-written quests get a generated daily and weekly quest, and the popular list (`GET /activities`) is built
from what people actually follow, so new activities show up in filters and pickers by themselves.

**Quests.** Each India week (Monday start, UTC+5:30), `assignWeek` offers 1 daily, 1 weekly and 1 stretch
quest. Daily and weekly come from the main goal, then other interests, at a difficulty that suits the person's
level. Stretch comes from an activity they have not picked. People can swap a quest or add their own.

**Proof and streaks.** Posting a photo logs a session. `logProgress` moves progress in one atomic update,
completes the quest at its target, and extends the streak once per India day.

**Nearby.** Locations are rounded to about 1 km on the device and again on the server. Queries use `$geoNear`
and return only distances, never coordinates.

**Meetups.** Joining checks capacity and adds the person in one conditional update, so a meetup never
overfills, even with simultaneous joins (tested). Hosts get a push when someone joins.

**Chat.** 1:1 conversations, one per pair. Live delivery goes over `/v1/ws`, with an Expo push when the other
person is offline.

**Safety.** Report and block are available on every profile, post, comment, chat and meetup. A block hides
content in both directions and stops chat. Photos are served only to signed-in people; photos of private posts
and of blocked people are hidden. Reports wait in the `reports` collection with status `open`.

**Photos.** Resized to 1080 px and compressed on the device, uploaded to GridFS (JPEG, PNG or WebP, 6 MB max).

## API

All routes are under `/v1`, take and return JSON, and need `Authorization: Bearer <access token>` unless marked
public. Errors look like `{ "error": { "code": "full", "message": "This meetup is full." } }`.

| Area          | Routes                                                                                                                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Auth (public) | `POST /auth/otp`, `POST /auth/verify`, `POST /auth/refresh`, `POST /auth/logout`                                                                                                                             |
| Me            | `GET/PATCH /me`, `POST /me/onboarding`, `PUT /me/interests`, `PUT /me/goal`, `PUT /me/location`, `POST /me/push-tokens`                                                                                      |
| Activities    | `GET /activities`                                                                                                                                                                                            |
| Quests        | `GET /quests/week`, `GET /user-quests/:id`, `POST /user-quests/:id/accept`, `POST /user-quests/:id/skip`, `POST /user-quests`                                                                                |
| Posts         | `POST /media`, `GET /media/:id`, `POST /posts`, `GET /feed`, `GET/DELETE /posts/:id`, `PUT/DELETE /posts/:id/reactions/:type`, `PUT/DELETE /posts/:id/save`, `GET /me/saved`, `GET/POST /posts/:id/comments` |
| Discover      | `GET /search?q=`, `GET /activity`                                                                                                                                                                            |
| People        | `GET /users/:id`                                                                                                                                                                                             |
| Chat          | `POST/GET /conversations`, `GET /conversations/:id`, `GET/POST /conversations/:id/messages`, `POST /conversations/:id/read`, `GET /ws`                                                                       |
| Meetups       | `GET/POST /meetups`, `GET /meetups/:id`, `POST /meetups/:id/join`, `/leave`, `/cancel`, `GET /venues`                                                                                                        |
| Safety        | `POST /reports`, `GET /blocks`, `PUT/DELETE /blocks/:userId`                                                                                                                                                 |

## Layout

```
src/app/          screens (Expo Router)       src/components/  design-system components
src/lib/          API client, auth, realtime   src/theme/       tokens from the Reviva design system
shared/api.ts     the HTTP contract            server/src/      routes, services, db, seed
server/test/      API tests                   app.config.ts    build-time API URL and cleartext rule
```

## Before you launch

- **Hosting plan.** The free Render plan sleeps when idle and takes up to a minute to wake. The app waits
  and retries, but real users should not. Use the Starter plan (`plan: starter` in `render.yaml`).
- **SMS.** Twilio Verify must be configured (the server refuses to start in production without it), and
  India needs its sender registration (DLT) sorted before real users can get codes.
- **Database.** Turn on Atlas backups, and restrict Network Access to your host's IPs once you have a paid
  plan with fixed ones.
- **Privacy.** Set `EXPO_PUBLIC_SUPPORT_EMAIL` when you build, so the privacy screen shows a contact address.
  Have the privacy and terms text in `src/components/LegalContent.tsx` reviewed, and host a public copy: the
  Play Store asks for a privacy policy URL.
- **Store release.** Build with EAS (`eas build`) or your own keystore. The APK in `dist/` is signed with a
  debug key and is for testing only.
- **Account deletion** is built in (Settings), as the stores require.

## Known limits

- Hosting the app on the web needs the site's origin in the API's `CORS_ORIGINS` (comma separated). The phone app does not.
- Realtime fan-out is in-process, so run one API instance (enough for the beta). To scale out, swap
  `services/realtime.ts` for MongoDB change streams or Redis behind the same interface.
- Moderation has no admin screen yet: review `reports` in Atlas.
- "Women only" is a label and filter. Nothing checks who joins.
- Venue coordinates in `server/src/seed/data.ts` are approximate.
