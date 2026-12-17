# Reviva

Reviva is a social network for side quests: weekly quests, photo proof, passport stamps and local
meetups. Expo app in `src/`, API in `server/`, shared contract in `shared/api.ts`.

@AGENTS.md

How to run, test, build and deploy: `docs/DEVELOPMENT.md`.

## Use the design system for every UI change

Every screen is built from the Reviva design system, "Quest Passport / Golden Hour". Do not invent new
colours, fonts, radii, shadows or one-off components. If something is missing, add it to the design
system first (tokens or a shared component), then use it.

### Tokens: `src/theme/tokens.ts`

- **Colours.** Read them with `const { c } = useTheme()` and use keys such as `c.surface`, `c.ink`,
  `c.inkMuted`, `c.brand`, `c.lilac`, `c.peach`. Never write a hex value in a screen or component.
  Every key has a light and a dark value.
  - Golden Hour palette: Lilac Dusk `#CDBEFF`, Dawn Peach `#FFC9B5`, Sun `#FF9F7A`, Butter `#FFE7A3`,
    Sky Mist `#BFE3F5`, Matcha `#CFE8C3`, Plum Ink `#2A2238` (text and primary buttons), Paper `#FBF7F2`
    (the screen background).
  - Pastels are fills, never text colours. Text is `ink`, `inkMuted` or `accentText`.
  - Activity categories map to pastels through `categoryColor`.
- **Type.** Use `<T v="...">` from `src/components/Text.tsx` with a variant from `type`. Don't set a
  `fontFamily` by hand.
  - Bricolage Grotesque is for headings (`display-*`, `title`).
  - Inter is for all other text.
  - Doto (dot-matrix) is only for numbers: XP, streaks, stats (`xp-numeral`, `dots`, `fonts.dots`).
- **Spacing and shape.** Use `space[n]` (a 4-point scale) and `radius.*`. Use `shadow.card` and
  `shadow.sheet` from `useTheme()`. Don't add any other shadows.
- **Contrast.** If you change any colour, run `npm run check:contrast` (WCAG AA in both themes; CI runs
  it too).

### Keyboard and forms

- Every screen is a `Screen`, which keeps the keyboard off whatever is being typed into (Android does not
  resize the window for the keyboard, so `Screen`, `Sheet` and the chat thread use `KeyboardAvoid`). Never
  wrap a screen in a bare `KeyboardAvoidingView`.
- Use `Field` for every text box. It scrolls itself into view above the keyboard, and takes `inputRef`,
  `returnKeyType` and `onSubmitEditing` so the keyboard's Next and Send keys move focus or submit.
- Read the keyboard with `useKeyboardHeight()` (`src/lib/keyboard.tsx`) if a layout needs to react to it.

### Light and dark

- `ThemeProvider` (`src/theme/index.tsx`) follows the system setting unless the person picks Light or
  Dark in Settings → Appearance (`AppearancePicker`). The choice is saved on the device.
- Always read `scheme` and `c` from `useTheme()`. Never read `useColorScheme()` directly.
- Check every new screen in both themes.

### Brand

- **Logo** (`src/components/Logo.tsx`): a perforated postage stamp with a rising sun, tilted -6°, on a
  lilac squircle.
  - Use `Wordmark` in headers (Today and Passport show it through `<Header brand />`), `AppIcon` for the
    icon alone, and `Mark` for the stamp alone.
  - Never straighten it, recolour it or add effects to it.
- **Loading** (`src/components/Loader.tsx`): use `StampLoader` (the animated logo) or `<Loading />`
  for anything that is loading. `BootScreen` is the launch screen after the native splash. Don't use a
  plain `ActivityIndicator`.
- **Stamps** (`src/components/Stamp.tsx`): every finished quest is a perforated pastel stamp with a
  small, stable tilt (`tiltFor`).
  - Use `Stamp` and `CaptionedStamp`. An empty slot is `<Stamp empty />`.
- **Icons and GIF.** If you change the logo, re-run `node scripts/make-icons.mjs` (app icons, splash,
  web assets) and `node scripts/make-loader-gif.mjs` (the README GIF).
  - Both need `npm i --no-save @resvg/resvg-js gifenc`.
  - The splash background in `app.json` is Lilac Dusk.

### Layout and components

- Build screens from `Screen`, `Header`, `Section` and `Card` (`src/components/Screen.tsx`), with
  `Button`, `Chip`, `Field`, `EmptyState`, `ActionSheet` and `Sheet`.
  - Press feedback is `Squish`.
  - Entrance motion is `FadeIn` and `Pop` (`src/components/motion.tsx`). They respect Reduce Motion, so
    any new animation must too.
- **Tabs** (`src/components/TabBar.tsx`): a floating rounded bar with Today · Explore · **+** ·
  Meetups · Passport.
  - The plum **+** opens the Create sheet (post proof, start a quest, host a meetup).
  - New destinations go in that sheet or inside a tab. Don't add a sixth tab.
- **Feel.** Calm, premium and iOS-like: paper backgrounds, white cards with hairline borders, generous
  spacing, one primary action per screen, pastel accents. Make it playful through stamps and motion, not
  through more colour.

### Before you finish

Run `npx tsc --noEmit`, `npx expo lint` and `npm run check:contrast`.
