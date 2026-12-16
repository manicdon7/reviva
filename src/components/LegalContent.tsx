import { View } from 'react-native';
import { Section } from './Screen';
import { T } from './Text';
import { SUPPORT_EMAIL } from '@/lib/config';
import { space } from '@/theme';

const PRIVACY = [
  [
    'What we collect',
    'Your mobile number (to sign you in), your name, the photos, captions and comments you post, the activities and goals you choose, your messages, and your area (rounded to about 1 km) if you allow location.',
  ],
  [
    'What others see',
    'Your name, photo, bio, activities, goal, streak and public posts. Your number and exact location are never shown. Private posts are visible only to you.',
  ],
  [
    'How we use it',
    'To run the app: show quests, the feed, nearby posts and meetups, chats, and reminders. We do not sell your data or show ads.',
  ],
  [
    'Who helps us',
    'Your number is sent to an SMS provider (Twilio) to deliver sign-in codes. Photos and data are stored in a managed database. Push notifications go through Expo.',
  ],
  [
    'Your choices',
    'Edit your profile, hide a post, block or report anyone, and turn off location in your phone settings. You can delete your account in Settings; it removes your profile, posts, photos, comments, messages and meetups for good.',
  ],
  ['Children', 'Reviva is for people 16 and over.'],
] as const;

const TERMS = [
  'Post only photos from your own real activity. No stock photos, nudity, hate, harassment or spam.',
  'Meet only in public places, and tell someone where you are going. We cannot check who people are, so use judgement.',
  'Reports are reviewed, and accounts that break these rules can be removed.',
  'Reviva is provided as it is during the beta. Features can change.',
] as const;

/** Privacy policy, terms and contact. Shown on the sign-in screen and in Settings. */
export function LegalContent() {
  return (
    <>
      <Section title="Privacy">
        <View style={{ gap: space[3] }}>
          {PRIVACY.map(([title, body]) => (
            <View key={title} style={{ gap: 2 }}>
              <T v="name">{title}</T>
              <T v="body-sm">{body}</T>
            </View>
          ))}
        </View>
      </Section>
      <Section title="Terms of use">
        <View style={{ gap: space[2] }}>
          {TERMS.map((line) => (
            <T key={line} v="body-sm">{`· ${line}`}</T>
          ))}
        </View>
      </Section>
      <Section title="Contact">
        <T v="body-sm">
          {SUPPORT_EMAIL
            ? `Questions or requests about your data: ${SUPPORT_EMAIL}.`
            : 'Questions or requests about your data: use Report on any profile, post or chat in the app.'}
        </T>
      </Section>
    </>
  );
}
