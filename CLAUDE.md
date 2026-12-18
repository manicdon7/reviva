# Reviva

Reviva is a social network for side quests: weekly quests, photo proof, passport stamps and local
meetups. Expo app in `src/`, API in `server/`, shared contract in `shared/api.ts`.

@AGENTS.md

How to run, test, build and deploy: `docs/DEVELOPMENT.md`.

## Use the design system for every UI change

Every screen is built from the Reviva design system, "Ink & Marigold", which comes from the logo: warm
paper and deep ink, solid ink buttons, golden-hour marigold as the one accent, the logo's lilac as a soft
highlight, and passport stamps. Do not invent new colours, fonts, radii, shadows or one-off components. If something
is missing, add it to the design system first (tokens or a shared component), then use it.

### Tokens: `src/theme/tokens.ts`

- **Colours.** Read them with `const { c } = useTheme()` and use keys such as `c.surface`, `c.ink`,
  `c.inkMuted`, `c.brand`, `c.coral`. Never write a hex value in a screen or component.
  Every key has a light and a dark value.
  - Base: paper `#FBFAF7` screens and white cards in light, `#0F0E11` in dark, with hairline borders.
  - `brand` is solid ink: the primary button (black in light, off-white in dark). One per screen.
  - `coral` is Marigold `#FFB51F`, the one accent, used as a fill: progress rings and bars, the
    "Quest done" badge, story rings, unread dots and the **+** button. Anything on it is ink (`onCoral`).
    It is too light for text or thin icons on paper: use `accentText` (deep amber) for links and selected
    labels, and `respect` (icon-safe amber) for streak flames. Soft selected fills use `brandTint`.
  - Respect is a fist bump (`respect` / `respect-filled`), never a heart: we don't "like" posts. Given
    Respect is a marigold fist with an ink outline.
  - The dusk gradient (`gradA` → `gradC`, lilac to marigold, drawn with `<Gradient>`) is only for the level
    badge, the profile banner and the celebration badge. Text on it uses `onGradient`.
  - Activity categories map to a stamp tint (`categoryColor`) and a matching icon colour (`categoryInk`).
    Tints are fills, never text. Confetti uses the stamp colours. A category chip on a photo is a solid
    paper chip with ink text (`CategoryChip onPhoto`), never a dark see-through one.
- **Type.** Use `<T v="...">` from `src/components/Text.tsx` with a variant from `type`. Don't set a
  `fontFamily` by hand.
  - Instrument Sans for everything: headings (`display-*`, `title`) in bold with tight tracking, text in
    regular to semibold, numbers (`dots`, `xp-numeral`) tabular.
  - Instrument Serif italic (`display-serif`) only for brand moments: the greeting on Today, "Go do the
    thing." on sign-in, onboarding titles and the celebration line.
- **Icons.** Use `<Icon name="..." />` (`src/components/Icon.tsx`, Phosphor). Outline by default, filled for
  selected states (`house` / `house-filled`), `duotone` on category tiles. Add new names to its map; never
  import an icon set directly.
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

- **Logo** (`src/components/Logo.tsx`): a paper postage stamp with big perforations and a marigold
  sunrise (three short rays, an ink horizon) on an ink tile. Upright, and the same in light and dark.
  - Use `Wordmark` in headers (Today and Passport show it through `<Header brand />`), `AppIcon` for the
    icon alone, and `Mark` for the stamp alone. Its colours are `LOGO` in that file.
  - It is the same in light and dark. Never tilt it, recolour it or add effects to it.
- **Loading** (`src/components/Loader.tsx`): use `StampLoader` (the animated logo) or `<Loading />`
  for anything that is loading. `BootScreen` is the launch screen after the native splash. Don't use a
  plain `ActivityIndicator`.
- **Stamps** (`src/components/Stamp.tsx`): every finished quest is a perforated pastel stamp with a
  small, stable tilt (`tiltFor`).
  - Use `Stamp` and `CaptionedStamp`. An empty slot is `<Stamp empty />`.
- **Icons and GIF.** If you change the logo, re-run `node scripts/make-icons.mjs` (app icons, splash,
  web assets) and `node scripts/make-loader-gif.mjs` (the README GIF).
  - Both need `npm i --no-save @resvg/resvg-js gifenc`.
  - The splash and Android icon background in `app.json` is the logo's ink (`#141217`).

### Layout and components

- Build screens from `Screen`, `Header`, `Section` and `Card` (`src/components/Screen.tsx`), with
  `Button`, `Chip`, `Field`, `EmptyState`, `ActionSheet` and `Sheet`.
  - Press feedback is `Squish`.
  - Entrance motion is `FadeIn` and `Pop` (`src/components/motion.tsx`). They respect Reduce Motion, so
    any new animation must too.
- **Tabs** (`src/components/TabBar.tsx`): a full-width bar with a hairline on top: Today · Explore · **+** ·
  Meetups · Passport (your avatar). Icons fill when selected.
  - The marigold **+** opens the Create sheet (post proof, start a quest, host a meetup).
  - New destinations go in that sheet or inside a tab. Don't add a sixth tab.
- **Post proof** (`src/app/post/new.tsx`) offers this week's open quests plus **Something else**: the
  person says what they did and picks an activity, and posting makes it a one-time quest of their own.
- **Feel.** Clean and social, like X and Threads: paper screens, hairline separators, posts edge to edge,
  counts beside their icons, ink buttons and one marigold accent. Make it playful through stamps, the serif
  voice and motion, not through more colour.

### Before you finish

Run `npx tsc --noEmit`, `npx expo lint` and `npm run check:contrast`.
