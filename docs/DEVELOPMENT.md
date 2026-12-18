# Reviva: development guide

How to run, check, build and deploy the app and API. For what Reviva is, see the README.

| Part                       | Stack                                                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| App (`/`)                  | Expo SDK 58, Expo Router, TypeScript, Material Community Icons, design from the "Reviva UI kit" (light and dark) |
| API (`server/`)            | Node 22, Fastify 5, MongoDB 7 driver, Zod, JWT (jose), WebSocket                                                 |
| Contract (`shared/api.ts`) | Request and response types imported by both sides                                                                |
| Database                   | MongoDB Atlas: geo (2dsphere) indexes for Nearby, GridFS for older photos                                        |
| Storage                    | Blomp (S3-compatible) for photos and videos                                                                      |

## Design

The design system (Golden Hour palette, type, logo, stamps, components and the rules for using them) is
described in `CLAUDE.md`. Tokens live in `src/theme/tokens.ts`.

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
cd server && npm run typecheck && npm test                  # API: 97 tests against an in-memory MongoDB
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
node scripts/make-loader-gif.mjs            # the README banner, if the logo changed (also needs gifenc)
# build the APK (see above), then:
gh release create v1.4.0 dist/reviva-1.4.0.apk#reviva.apk --repo manicdon7/reviva-releases --title 1.4.0
# update server/public/release.json (version, date, sizeMb, sha256) and push; Render redeploys the page
```

Set `APK_URL` on Render to point the button somewhere else, and `SUPPORT_EMAIL` to show a contact address.

### iPhone

Apple only lets an app be installed from the App Store, TestFlight, or an ad hoc build for registered devices,
so the page has three modes for iPhone, chosen from `release.json` (`ios`) and the environment:

| Mode             | Set                                                                | The page shows                                                                  |
| ---------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Coming soon      | nothing (the default, `ios.status: "soon"`)                        | "iPhone: coming soon", with Android available                                   |
| App Store/Flight | `IOS_APP_URL` on Render (an App Store or TestFlight link)          | an "Install on iPhone" button to that link                                      |
| Ad hoc IPA       | `ios.status: "adhoc"`, `ios.version`, `ios.ipaUrl` in release.json | an `itms-services` install button (devices must be in the provisioning profile) |

Building needs an Apple Developer account, so it cannot be done on this machine without one:

```bash
npx eas-cli build -p ios --profile preview      # or --profile production, then: eas submit -p ios
```

`eas.json` has the profiles. Set `IOS_TEAM_ID` on Render to your Apple Team ID so the server can serve
`/.well-known/apple-app-site-association` (Universal Links).

## Shared links (deep links)

Every share button (posts, profiles, meetups, tags, bucket lists, group invites, the app) sends a
`https://<api host>/...` link, built by `shared/links.ts` (the app, the server and the tests all use it):

| Link                 | Opens                 |
| -------------------- | --------------------- |
| `/p/:id`             | a post                |
| `/u/:id` or `/@name` | a profile             |
| `/m/:id`             | a meetup              |
| `/t/:tag`            | a hashtag             |
| `/b/:userId`         | someone's bucket list |
| `/g/:code`           | joins a group chat    |

On a phone with the app, the link opens in it: **Android App Links** (intent filters from `app.config.ts`, verified
by `/.well-known/assetlinks.json`; the build's signing certificate fingerprint must be in `ANDROID_SHA256`) and
**iPhone Universal Links** (`associatedDomains` plus the apple-app-site-association file, needs `IOS_TEAM_ID`).
Without the app (or before verification), the link opens a small web page with a preview of the post, profile or
meetup and a button to get the app. `reviva://` is the fallback scheme. `app.config.ts` keeps its own copy of the
path list; a test fails if it drifts from `shared/links.ts`.

## Messages, groups and calls

- **Groups.** Messages -> the people button makes a group (up to 20 people). Admins can rename, add and remove
  people, and share or reset the invite link. Anyone can mute or leave.
- **Typing and Seen** travel over the websocket (`typing`, `read`).
- **Calls.** One-to-one voice and video. The API (`/calls`, `server/src/services/calls.ts`) only introduces the two
  phones, rings the callee (websocket plus a high-priority push on the `calls` channel) and relays WebRTC signalling;
  audio and video go directly between phones (`react-native-webrtc`). A call needs ICE servers: set
  `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` (Network Traversal Service), or your own `TURN_URLS`,
  `TURN_USERNAME` and `TURN_CREDENTIAL`. Without TURN, calls work only when the phones can reach each other
  directly, which fails on many mobile networks. Calls cannot run in Expo Go or on the web; they need the built app.

## Notifications

Push goes through Expo. Channels: messages, calls, quests, activity, friends. Each can be turned off in Settings
-> Notifications (`notificationSettings` on `Me`). A new weekly quest and an evening streak reminder are sent by the
scheduler in `server/src/services/scheduler.ts` (India time). Friends (people who follow each other) are told about
challenges, finished quests and bucket list wins; everyone else only about direct activity (follows, Respect,
comments, replies, mentions). Messages and activity are grouped per chat or post so they do not pile up.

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

**The activity list.** Reviva has a fixed catalog of about 90 activities (`shared/catalog.ts`), each with a
category (fitness, outdoor, culture, chill, food), a risk level and safety notes. People choose from it; the
API rejects anything else ("Pick an activity from the list"), and the app has no "add your own" box. Other
names ("soccer" is Football, "Bharatanatyam" is Classical Dance) and clear misspellings ("swiming") are mapped
onto the catalog by `resolveCatalogActivity`. People follow up to 20 and can change them or their main goal in
Settings. Older accounts that used free-text activities are tidied once at startup by `migrateLegacyActivities`
(renamed when they map onto the catalog, dropped otherwise; someone left with none redoes onboarding).

**Quests.** Every catalog activity has a ladder of real quests: 4 dailies, 5 weeklies and 2 "try something new"
stretches, from easy to hard. Some are hand-written (`seed/data.ts`); the rest are generated from a recipe of
three real drills and two first-time challenges per activity (`seed/recipes.ts`, `seed/generate.ts`). The library
is upserted on every start. Each India week (Monday start, UTC+5:30), `assignWeek` offers 1 daily, 1 weekly and
1 stretch. Daily comes from the main goal; weekly rotates to the interest done least lately when someone
follows several; difficulty follows their level and rises after five finished quests in an activity; a quest
offered in the last four weeks is not offered again; stretch comes from outside their interests, in a different
category when possible. People can swap a quest or write their own.

**Accepting a challenge safely.** Quests carry the activity's `risk` and `safetyTips`. For medium and high risk
(swimming, hiking, climbing, skating...) the app shows the safety notes and needs an explicit yes before the
challenge is accepted; the API enforces it (`safety_ack_required`) on accept, on custom quests and on posting
proof for a challenge not yet accepted, and stores `safetyAckedAt`.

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

**Photos and videos.** Photos are resized to 1080 px and compressed on the device (JPEG, PNG or WebP, 6 MB max).
Videos are up to 30 seconds and 100 MB (MP4 or QuickTime), with a preview still made on the device. Both go to
Blomp S3-compatible object storage: the phone asks `POST /media/uploads` for an address, sends the file there
(streamed from disk), then calls `POST /media/:id/complete`, where the API checks the size and the file signature
before it can be used. Reads stream back through `GET /media/:id` (with Range support for seeking), so block and
private-post rules always apply. Set `BLOMP_BUCKET`, `BLOMP_ACCESS_KEY` and `BLOMP_SECRET_KEY` (endpoint
`https://storage.blomp.com`, region `us-east-1`) and run `cd server && npm run check:storage` to verify the
account. `BLOMP_UPLOAD_MODE=proxy` sends uploads through the API instead of straight to Blomp. Without those
settings photos stay in MongoDB (GridFS) and video is switched off; if a photo upload to storage fails the app
falls back to MongoDB.

## API

All routes are under `/v1`, take and return JSON, and need `Authorization: Bearer <access token>` unless marked
public. Errors look like `{ "error": { "code": "full", "message": "This meetup is full." } }`.

| Area          | Routes                                                                                                                                                                                                                                                                                                          |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth (public) | `POST /auth/otp`, `POST /auth/verify`, `POST /auth/refresh`, `POST /auth/logout`                                                                                                                                                                                                                                |
| Me            | `GET/PATCH /me`, `POST /me/onboarding`, `PUT /me/interests`, `PUT /me/goal`, `PUT /me/location`, `POST /me/push-tokens`                                                                                                                                                                                         |
| Activities    | `GET /activities`                                                                                                                                                                                                                                                                                               |
| Quests        | `GET /quests/week`, `GET /user-quests/:id`, `POST /user-quests/:id/accept`, `POST /user-quests/:id/skip`, `POST /user-quests`                                                                                                                                                                                   |
| Posts         | `GET /media/config`, `POST /media/uploads`, `PUT /media/:id/content`, `POST /media/:id/complete`, `POST /media`, `GET /media/:id`, `POST /posts`, `GET /feed`, `GET/DELETE /posts/:id`, `PUT/DELETE /posts/:id/reactions/:type`, `PUT/DELETE /posts/:id/save`, `GET /me/saved`, `GET/POST /posts/:id/comments`  |
| Discover      | `GET /search?q=`, `GET /activity`                                                                                                                                                                                                                                                                               |
| People        | `GET /users/:id`                                                                                                                                                                                                                                                                                                |
| Chat          | `POST/GET /conversations`, `GET /conversations/:id`, `GET/POST /conversations/:id/messages`, `POST /conversations/:id/read`, `GET /ws`                                                                                                                                                                          |
| Meetups       | `GET/POST /meetups`, `GET /meetups/:id`, `POST /meetups/:id/join`, `/leave`, `/cancel`, `GET /venues`                                                                                                                                                                                                           |
| Social        | `PUT/DELETE /follows/:userId`, `GET /users/:id/followers`, `/following`, `GET /me/friends`, `GET /people/suggested`, `GET /tags/trending`, `POST /challenges`, `/challenges/:id/accept`, `/decline`, `GET /notifications`, `/notifications/unread`, `POST /notifications/read`, `PUT /me/notification-settings` |
| Comments      | `GET/POST /posts/:id/comments` (with `parentId`), `PATCH/DELETE /comments/:id`, `PUT/DELETE /comments/:id/like`                                                                                                                                                                                                 |
| Groups        | `POST /groups`, `PATCH /conversations/:id`, `POST /conversations/:id/members`, `DELETE /conversations/:id/members/:userId`, `PUT/DELETE /conversations/:id/mute`, `POST/DELETE /conversations/:id/invite`, `GET /invites/:code`, `POST /invites/:code/join`                                                     |
| Bucket list   | `GET/POST /bucket`, `PATCH/DELETE /bucket/:id`, `GET /users/:id/bucket`                                                                                                                                                                                                                                         |
| Calls         | `POST /calls`, `GET /calls/ice`, `GET /calls/pending`, `POST /calls/:id/accept`, `/decline`, `/end`, `/signal` (offers, answers and ICE are relayed to the other phone over the websocket)                                                                                                                      |
| Safety        | `POST /reports`, `GET /blocks`, `PUT/DELETE /blocks/:userId`                                                                                                                                                                                                                                                    |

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
