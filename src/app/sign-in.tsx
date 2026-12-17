import { useEffect, useState } from 'react';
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
import { useKeyboardHeight } from '@/lib/keyboard';
import { space } from '@/theme';

export default function SignIn() {
  const { setMe } = useAuth();
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [showLegal, setShowLegal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  // With the keyboard up the picture only gets in the way, so the form moves up and the art steps aside.
  const typing = useKeyboardHeight() > 0;

  // A new code can be asked for after 30 seconds, matching the server's limit.
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const send = async () => {
    const normalised = normalisePhone(phone);
    if (!normalised) return setError('Enter a 10-digit Indian mobile number.');
    setBusy(true);
    setError(null);
    try {
      await sendOtp(normalised);
      setSentTo(normalised);
      setResendIn(30);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value = code) => {
    if (busy) return;
    if (!sentTo || value.length < 6) return setError('Enter the 6-digit code from the SMS.');
    setBusy(true);
    setError(null);
    try {
      setMe(await verifyOtp(sentTo, value)); // the root layout moves on to onboarding or Today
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
        {typing ? null : (
          <FadeIn index={1} style={styles.art}>
            <Illustration scene="trail" size={220} />
          </FadeIn>
        )}
        <FadeIn index={2} style={styles.copy}>
          <T v={typing ? 'display-lg' : 'display-xl'}>Go do the thing.</T>
          {typing ? null : (
            <T v="body" color="inkMuted">
              Set a goal. Finish it. Meet the people doing the same.
            </T>
          )}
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
            returnKeyType="send"
            onSubmitEditing={send}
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
            autoFocus
            value={code}
            onChangeText={(t) => {
              const digits = t.replace(/\D/g, '');
              setCode(digits);
              if (digits.length === 6) void verify(digits); // no need to press a button
            }}
            returnKeyType="done"
            onSubmitEditing={() => void verify()}
            error={error}
          />
          <Button block onPress={() => void verify()} loading={busy}>
            Sign in
          </Button>
          <Button
            block
            variant="secondary"
            disabled={resendIn > 0 || busy}
            onPress={async () => {
              setError(null);
              setBusy(true);
              try {
                await sendOtp(sentTo);
                setResendIn(30);
              } catch (e) {
                setError(errorText(e));
              }
              setBusy(false);
            }}
          >
            {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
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
        {'By continuing you confirm you are 16 or older and agree to the '}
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
