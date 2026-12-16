import { View } from 'react-native';
import { Section } from './Screen';
import { T } from './Text';
import { SUPPORT_EMAIL } from '@/lib/config';
import { PRIVACY, TERMS } from '@shared/legal';
import { space } from '@/theme';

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
