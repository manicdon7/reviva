import { LegalContent } from '@/components/LegalContent';
import { Header, Screen } from '@/components/Screen';

export default function Privacy() {
  return (
    <Screen header={<Header title="Privacy and terms" back />}>
      <LegalContent />
    </Screen>
  );
}
