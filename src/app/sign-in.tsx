import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Field, Notice } from '@/components/Field';
import { LegalContent } from '@/components/LegalContent';
import { Illustration } from '@/components/Illustration';
import { Wordmark } from '@/components/Logo';
import { FadeIn } from '@/components/motion';
import { Header, Screen } from '@/components/Screen';
import { T } from '@/components/Text';
import { sendOtp, verifyOtp } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorText, normalisePhone } from '@/lib/format';
import { space } from '@/theme';

export default function SignIn() {
  const { setMe } = useAuth();
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [showLegal, setShowLegal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    const normalised = normalisePhone(phone);
    if (!normalised) return setError('Enter a 10-digit Indian mobile number.');
    setBusy(true);
    setError(null);
    try {
      await sendOtp(normalised);
      setSentTo(normalised);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (!sentTo || code.length < 6) return setError('Enter the 6-digit code from the SMS.');
    setBusy(true);
    setError(null);
    try {
      setMe(await verifyOtp(sentTo, code)); // the root layout moves on to onboarding or Today
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  if (showLegal) {
    return (
      <Screen
        edges={['top', 'bottom']}
        header={
          <Header
            title="Privacy and terms"
            right={
              <Button variant="ghost" size="sm" onPress={() => setShowLegal(false)}>
                Close
              </Button>
            }
          />
        }
      >
        <LegalContent />
      </Screen>
    );
  }

  return (
    <Screen edges={['top', 'bottom']} contentStyle={styles.content}>
      <View style={styles.hero}>
        <FadeIn>
          <Wordmark size={30} />
        </FadeIn>
        <FadeIn index={1} style={styles.art}>
          <Illustration scene="trail" size={220} />
        </FadeIn>
        <FadeIn index={2} style={styles.copy}>
          <T v="display-xl">Go do the thing.</T>
          <T v="body" color="inkMuted">
            Set a goal. Finish it. Meet the people doing the same.
          </T>
        </FadeIn>
      </View>
      {!sentTo ? (
        <View style={styles.form}>
          <Field
            label="Mobile number"
            placeholder="98765 43210"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            value={phone}
            onChangeText={setPhone}
            error={error}
            hint="We send a 6-digit code by SMS. Your number is never shown to others."
          />
          <Button block onPress={send} loading={busy}>
            Send code
          </Button>
        </View>
      ) : (
        <View style={styles.form}>
          <Notice>{`Code sent to ${sentTo}.`}</Notice>
          <Field
            label="6-digit code"
            placeholder="123456"
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            value={code}
            onChangeText={setCode}
            error={error}
          />
          <Button block onPress={verify} loading={busy}>
            Sign in
          </Button>
          <Button
            block
            variant="ghost"
            onPress={() => {
              setSentTo(null);
              setCode('');
              setError(null);
            }}
          >
            Use a different number
          </Button>
        </View>
      )}
      <T v="caption" color="inkMuted" style={styles.legal}>
        {'By continuing you agree to the '}
        <T
          v="caption"
          color="accentText"
          style={styles.link}
          accessibilityRole="link"
          onPress={() => setShowLegal(true)}
        >
          terms and privacy policy
        </T>
        .
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  legal: { textAlign: 'center', paddingVertical: space[4] },
  link: { textDecorationLine: 'underline' },
  content: { flexGrow: 1, justifyContent: 'center' },
  hero: { gap: space[4], paddingTop: space[6] },
  art: { alignItems: 'center', paddingVertical: space[2] },
  copy: { gap: space[2] },
  form: { gap: space[4] },
});
