import type { ComponentType } from 'react';
import { View } from 'react-native';
import type { IconProps, IconWeight } from 'phosphor-react-native';
import { ArrowCounterClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowCounterClockwise';
import { ArrowRightIcon } from 'phosphor-react-native/src/icons/ArrowRight';
import { AtIcon } from 'phosphor-react-native/src/icons/At';
import { BarbellIcon } from 'phosphor-react-native/src/icons/Barbell';
import { BaseballIcon } from 'phosphor-react-native/src/icons/Baseball';
import { BasketballIcon } from 'phosphor-react-native/src/icons/Basketball';
import { BellIcon } from 'phosphor-react-native/src/icons/Bell';
import { BirdIcon } from 'phosphor-react-native/src/icons/Bird';
import { BoatIcon } from 'phosphor-react-native/src/icons/Boat';
import { BookOpenIcon } from 'phosphor-react-native/src/icons/BookOpen';
import { BookmarkSimpleIcon } from 'phosphor-react-native/src/icons/BookmarkSimple';
import { BoxingGloveIcon } from 'phosphor-react-native/src/icons/BoxingGlove';
import { CakeIcon } from 'phosphor-react-native/src/icons/Cake';
import { CalendarBlankIcon } from 'phosphor-react-native/src/icons/CalendarBlank';
import { CalendarCheckIcon } from 'phosphor-react-native/src/icons/CalendarCheck';
import { CameraIcon } from 'phosphor-react-native/src/icons/Camera';
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { ChatCircleIcon } from 'phosphor-react-native/src/icons/ChatCircle';
import { ChatsCircleIcon } from 'phosphor-react-native/src/icons/ChatsCircle';
import { CheckIcon } from 'phosphor-react-native/src/icons/Check';
import { CheckCircleIcon } from 'phosphor-react-native/src/icons/CheckCircle';
import { ClockIcon } from 'phosphor-react-native/src/icons/Clock';
import { CodeIcon } from 'phosphor-react-native/src/icons/Code';
import { CompassIcon } from 'phosphor-react-native/src/icons/Compass';
import { CookingPotIcon } from 'phosphor-react-native/src/icons/CookingPot';
import { CrownIcon } from 'phosphor-react-native/src/icons/Crown';
import { DotsThreeIcon } from 'phosphor-react-native/src/icons/DotsThree';
import { DownloadSimpleIcon } from 'phosphor-react-native/src/icons/DownloadSimple';
import { EyeIcon } from 'phosphor-react-native/src/icons/Eye';
import { EyeSlashIcon } from 'phosphor-react-native/src/icons/EyeSlash';
import { FireIcon } from 'phosphor-react-native/src/icons/Fire';
import { FlagIcon } from 'phosphor-react-native/src/icons/Flag';
import { FlowerLotusIcon } from 'phosphor-react-native/src/icons/FlowerLotus';
import { ForkKnifeIcon } from 'phosphor-react-native/src/icons/ForkKnife';
import { GearSixIcon } from 'phosphor-react-native/src/icons/GearSix';
import { GlobeHemisphereEastIcon } from 'phosphor-react-native/src/icons/GlobeHemisphereEast';
import { GuitarIcon } from 'phosphor-react-native/src/icons/Guitar';
import { HandFistIcon } from 'phosphor-react-native/src/icons/HandFist';
import { HandHeartIcon } from 'phosphor-react-native/src/icons/HandHeart';
import { HorseIcon } from 'phosphor-react-native/src/icons/Horse';
import { HouseIcon } from 'phosphor-react-native/src/icons/House';
import { IdentificationBadgeIcon } from 'phosphor-react-native/src/icons/IdentificationBadge';
import { ImageSquareIcon } from 'phosphor-react-native/src/icons/ImageSquare';
import { InfoIcon } from 'phosphor-react-native/src/icons/Info';
import { LightningIcon } from 'phosphor-react-native/src/icons/Lightning';
import { LinkSimpleIcon } from 'phosphor-react-native/src/icons/LinkSimple';
import { ListIcon } from 'phosphor-react-native/src/icons/List';
import { LockSimpleIcon } from 'phosphor-react-native/src/icons/LockSimple';
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass';
import { MapPinIcon } from 'phosphor-react-native/src/icons/MapPin';
import { MedalIcon } from 'phosphor-react-native/src/icons/Medal';
import { MoonIcon } from 'phosphor-react-native/src/icons/Moon';
import { MusicNotesIcon } from 'phosphor-react-native/src/icons/MusicNotes';
import { NavigationArrowIcon } from 'phosphor-react-native/src/icons/NavigationArrow';
import { NeedleIcon } from 'phosphor-react-native/src/icons/Needle';
import { NotebookIcon } from 'phosphor-react-native/src/icons/Notebook';
import { PaintBrushIcon } from 'phosphor-react-native/src/icons/PaintBrush';
import { PaletteIcon } from 'phosphor-react-native/src/icons/Palette';
import { PaperPlaneTiltIcon } from 'phosphor-react-native/src/icons/PaperPlaneTilt';
import { PencilLineIcon } from 'phosphor-react-native/src/icons/PencilLine';
import { PencilSimpleIcon } from 'phosphor-react-native/src/icons/PencilSimple';
import { PersonSimpleBikeIcon } from 'phosphor-react-native/src/icons/PersonSimpleBike';
import { PersonSimpleHikeIcon } from 'phosphor-react-native/src/icons/PersonSimpleHike';
import { PersonSimpleRunIcon } from 'phosphor-react-native/src/icons/PersonSimpleRun';
import { PersonSimpleSwimIcon } from 'phosphor-react-native/src/icons/PersonSimpleSwim';
import { PersonSimpleWalkIcon } from 'phosphor-react-native/src/icons/PersonSimpleWalk';
import { PhoneIcon } from 'phosphor-react-native/src/icons/Phone';
import { PianoKeysIcon } from 'phosphor-react-native/src/icons/PianoKeys';
import { PingPongIcon } from 'phosphor-react-native/src/icons/PingPong';
import { PlantIcon } from 'phosphor-react-native/src/icons/Plant';
import { PlayIcon } from 'phosphor-react-native/src/icons/Play';
import { PlusIcon } from 'phosphor-react-native/src/icons/Plus';
import { PlusSquareIcon } from 'phosphor-react-native/src/icons/PlusSquare';
import { ProhibitIcon } from 'phosphor-react-native/src/icons/Prohibit';
import { QuestionIcon } from 'phosphor-react-native/src/icons/Question';
import { RacquetIcon } from 'phosphor-react-native/src/icons/Racquet';
import { RepeatIcon } from 'phosphor-react-native/src/icons/Repeat';
import { RocketLaunchIcon } from 'phosphor-react-native/src/icons/RocketLaunch';
import { SealIcon } from 'phosphor-react-native/src/icons/Seal';
import { SealCheckIcon } from 'phosphor-react-native/src/icons/SealCheck';
import { ShieldCheckIcon } from 'phosphor-react-native/src/icons/ShieldCheck';
import { SignInIcon } from 'phosphor-react-native/src/icons/SignIn';
import { SignOutIcon } from 'phosphor-react-native/src/icons/SignOut';
import { SlidersHorizontalIcon } from 'phosphor-react-native/src/icons/SlidersHorizontal';
import { SneakerMoveIcon } from 'phosphor-react-native/src/icons/SneakerMove';
import { SoccerBallIcon } from 'phosphor-react-native/src/icons/SoccerBall';
import { SparkleIcon } from 'phosphor-react-native/src/icons/Sparkle';
import { SquaresFourIcon } from 'phosphor-react-native/src/icons/SquaresFour';
import { StarIcon } from 'phosphor-react-native/src/icons/Star';
import { SunIcon } from 'phosphor-react-native/src/icons/Sun';
import { SunHorizonIcon } from 'phosphor-react-native/src/icons/SunHorizon';
import { TargetIcon } from 'phosphor-react-native/src/icons/Target';
import { TennisBallIcon } from 'phosphor-react-native/src/icons/TennisBall';
import { TranslateIcon } from 'phosphor-react-native/src/icons/Translate';
import { UserPlusIcon } from 'phosphor-react-native/src/icons/UserPlus';
import { UserCheckIcon } from 'phosphor-react-native/src/icons/UserCheck';
import { PhoneCallIcon } from 'phosphor-react-native/src/icons/PhoneCall';
import { PhoneDisconnectIcon } from 'phosphor-react-native/src/icons/PhoneDisconnect';
import { MicrophoneIcon } from 'phosphor-react-native/src/icons/Microphone';
import { MicrophoneSlashIcon } from 'phosphor-react-native/src/icons/MicrophoneSlash';
import { VideoCameraSlashIcon } from 'phosphor-react-native/src/icons/VideoCameraSlash';
import { CameraRotateIcon } from 'phosphor-react-native/src/icons/CameraRotate';
import { SpeakerHighIcon } from 'phosphor-react-native/src/icons/SpeakerHigh';
import { HashIcon } from 'phosphor-react-native/src/icons/Hash';
import { ListChecksIcon } from 'phosphor-react-native/src/icons/ListChecks';
import { ArrowBendUpLeftIcon } from 'phosphor-react-native/src/icons/ArrowBendUpLeft';
import { BellSlashIcon } from 'phosphor-react-native/src/icons/BellSlash';
import { CopyIcon } from 'phosphor-react-native/src/icons/Copy';
import { ChecksIcon } from 'phosphor-react-native/src/icons/Checks';
import { TagIcon } from 'phosphor-react-native/src/icons/Tag';
import { ConfettiIcon } from 'phosphor-react-native/src/icons/Confetti';
import { TrashIcon } from 'phosphor-react-native/src/icons/Trash';
import { TrophyIcon } from 'phosphor-react-native/src/icons/Trophy';
import { UserIcon } from 'phosphor-react-native/src/icons/User';
import { UsersThreeIcon } from 'phosphor-react-native/src/icons/UsersThree';
import { VideoCameraIcon } from 'phosphor-react-native/src/icons/VideoCamera';
import { VolleyballIcon } from 'phosphor-react-native/src/icons/Volleyball';
import { WarningCircleIcon } from 'phosphor-react-native/src/icons/WarningCircle';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import { useTheme, type Colors } from '@/theme';

// Phosphor icons (MIT): one consistent stroke family, with a filled weight for selected states
// (tabs, Respect, Save), the way social apps pair outline and solid. Names stay semantic so screens
// never use glyph names. Imported one file per icon, so the bundle carries only these.
const GLYPHS = {
  flame: [FireIcon, 'fill'],
  zap: [LightningIcon, 'regular'],
  trophy: [TrophyIcon, 'regular'],
  swimming: [PersonSimpleSwimIcon, 'regular'],
  badminton: [RacquetIcon, 'regular'],
  cycling: [PersonSimpleBikeIcon, 'regular'],
  running: [PersonSimpleRunIcon, 'regular'],
  drawing: [PaletteIcon, 'regular'],
  gym: [BarbellIcon, 'regular'],
  'map-pin': [MapPinIcon, 'regular'],
  calendar: [CalendarBlankIcon, 'regular'],
  users: [UsersThreeIcon, 'regular'],
  'message-circle': [ChatCircleIcon, 'regular'],
  target: [TargetIcon, 'regular'],
  compass: [CompassIcon, 'regular'],
  user: [UserIcon, 'regular'],
  check: [CheckIcon, 'regular'],
  clock: [ClockIcon, 'regular'],
  camera: [CameraIcon, 'regular'],
  respect: [HandFistIcon, 'regular'],
  'shield-check': [ShieldCheckIcon, 'regular'],
  plus: [PlusIcon, 'regular'],
  house: [HouseIcon, 'regular'],
  send: [PaperPlaneTiltIcon, 'regular'],
  flag: [FlagIcon, 'regular'],
  ban: [ProhibitIcon, 'regular'],
  x: [XIcon, 'regular'],
  'chevron-left': [CaretLeftIcon, 'regular'],
  settings: [GearSixIcon, 'regular'],
  'log-out': [SignOutIcon, 'regular'],
  image: [ImageSquareIcon, 'regular'],
  bell: [BellIcon, 'regular'],
  'circle-alert': [WarningCircleIcon, 'regular'],
  yoga: [FlowerLotusIcon, 'regular'],
  football: [SoccerBallIcon, 'regular'],
  cricket: [BaseballIcon, 'regular'],
  basketball: [BasketballIcon, 'regular'],
  hiking: [PersonSimpleHikeIcon, 'regular'],
  dance: [MusicNotesIcon, 'regular'],
  meditation: [FlowerLotusIcon, 'regular'],
  reading: [BookOpenIcon, 'regular'],
  cooking: [CookingPotIcon, 'regular'],
  music: [GuitarIcon, 'regular'],
  writing: [PencilLineIcon, 'regular'],
  tennis: [TennisBallIcon, 'regular'],
  skating: [SneakerMoveIcon, 'regular'],
  'martial-arts': [HandFistIcon, 'regular'],
  walking: [PersonSimpleWalkIcon, 'regular'],
  paddling: [BoatIcon, 'regular'],
  trash: [TrashIcon, 'regular'],
  edit: [PencilSimpleIcon, 'regular'],
  undo: [ArrowCounterClockwiseIcon, 'regular'],
  at: [AtIcon, 'regular'],
  download: [DownloadSimpleIcon, 'regular'],
  search: [MagnifyingGlassIcon, 'regular'],
  comment: [ChatCircleIcon, 'regular'],
  share: [PaperPlaneTiltIcon, 'regular'],
  save: [BookmarkSimpleIcon, 'regular'],
  'save-filled': [BookmarkSimpleIcon, 'fill'],
  more: [DotsThreeIcon, 'regular'],
  menu: [ListIcon, 'regular'],
  'plus-box': [PlusSquareIcon, 'regular'],
  'plus-box-filled': [PlusSquareIcon, 'fill'],
  'house-filled': [HouseIcon, 'fill'],
  'map-pin-filled': [MapPinIcon, 'fill'],
  'user-filled': [UserIcon, 'fill'],
  grid: [SquaresFourIcon, 'regular'],
  'check-circle': [CheckCircleIcon, 'fill'],
  sparkles: [SparkleIcon, 'regular'],
  tune: [SlidersHorizontalIcon, 'regular'],
  chess: [HorseIcon, 'regular'],
  code: [CodeIcon, 'regular'],
  language: [TranslateIcon, 'regular'],
  plant: [PlantIcon, 'regular'],
  volunteer: [HandHeartIcon, 'regular'],
  speaking: [MicrophoneIcon, 'regular'],
  bird: [BirdIcon, 'regular'],
  boxing: [BoxingGloveIcon, 'regular'],
  piano: [PianoKeysIcon, 'regular'],
  'table-tennis': [PingPongIcon, 'regular'],
  volleyball: [VolleyballIcon, 'regular'],
  brush: [PaintBrushIcon, 'regular'],
  journal: [NotebookIcon, 'regular'],
  food: [ForkKnifeIcon, 'regular'],
  cake: [CakeIcon, 'regular'],
  craft: [NeedleIcon, 'regular'],
  sunrise: [SunHorizonIcon, 'regular'],
  passport: [IdentificationBadgeIcon, 'regular'],
  'compass-filled': [CompassIcon, 'fill'],
  'users-filled': [UsersThreeIcon, 'fill'],
  stamp: [SealIcon, 'regular'],
  sun: [SunIcon, 'regular'],
  'sun-filled': [SunIcon, 'fill'],
  'passport-filled': [IdentificationBadgeIcon, 'fill'],
  'chevron-right': [CaretRightIcon, 'regular'],
  'seal-check': [SealCheckIcon, 'regular'],
  medal: [MedalIcon, 'regular'],
  crown: [CrownIcon, 'regular'],
  globe: [GlobeHemisphereEastIcon, 'regular'],
  link: [LinkSimpleIcon, 'regular'],
  'arrow-right': [ArrowRightIcon, 'regular'],
  'bell-filled': [BellIcon, 'fill'],
  chats: [ChatsCircleIcon, 'regular'],
  repeat: [RepeatIcon, 'regular'],
  eye: [EyeIcon, 'regular'],
  'eye-off': [EyeSlashIcon, 'regular'],
  lock: [LockSimpleIcon, 'regular'],
  info: [InfoIcon, 'regular'],
  question: [QuestionIcon, 'regular'],
  moon: [MoonIcon, 'regular'],
  'sign-in': [SignInIcon, 'regular'],
  phone: [PhoneIcon, 'regular'],
  'calendar-check': [CalendarCheckIcon, 'regular'],
  navigation: [NavigationArrowIcon, 'regular'],
  star: [StarIcon, 'regular'],
  rocket: [RocketLaunchIcon, 'regular'],
  play: [PlayIcon, 'fill'],
  video: [VideoCameraIcon, 'regular'],
  'user-plus': [UserPlusIcon, 'regular'],
  'user-check': [UserCheckIcon, 'regular'],
  'phone-call': [PhoneCallIcon, 'regular'],
  'phone-hangup': [PhoneDisconnectIcon, 'fill'],
  mic: [MicrophoneIcon, 'regular'],
  'mic-off': [MicrophoneSlashIcon, 'regular'],
  'video-off': [VideoCameraSlashIcon, 'regular'],
  'camera-flip': [CameraRotateIcon, 'regular'],
  speaker: [SpeakerHighIcon, 'regular'],
  hash: [HashIcon, 'regular'],
  bucket: [ListChecksIcon, 'regular'],
  reply: [ArrowBendUpLeftIcon, 'regular'],
  'bell-off': [BellSlashIcon, 'regular'],
  copy: [CopyIcon, 'regular'],
  seen: [ChecksIcon, 'regular'],
  tag: [TagIcon, 'regular'],
  confetti: [ConfettiIcon, 'regular'],
} satisfies Record<string, [ComponentType<IconProps>, IconWeight]>;

export type IconName = keyof typeof GLYPHS;

export function Icon({
  name,
  size = 20,
  color,
  tint,
  weight,
  fill,
  label,
}: {
  name: IconName;
  size?: number;
  color?: keyof Colors;
  /** A raw colour, for icons on photos or gradients. Prefer `color`. */
  tint?: string;
  /** Overrides the glyph's default weight: "bold" for small icons, "duotone" on category tiles. */
  weight?: IconWeight;
  /** A solid colour inside the outline, like a sticker (the glyph's duotone shape at full strength). */
  fill?: keyof Colors;
  label?: string;
}) {
  const { c } = useTheme();
  const [Glyph, w] = GLYPHS[name];
  const glyph = fill ? (
    <Glyph size={size} color={tint ?? c[color ?? 'ink']} weight="duotone" duotoneColor={c[fill]} duotoneOpacity={1} />
  ) : (
    <Glyph size={size} color={tint ?? c[color ?? 'ink']} weight={weight ?? w} />
  );
  if (label) {
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={label}>
        {glyph}
      </View>
    );
  }
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      {glyph}
    </View>
  );
}
