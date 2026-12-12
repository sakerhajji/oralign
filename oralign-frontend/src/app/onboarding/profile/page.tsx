'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { OnboardingShell } from '@/components/onboarding/onboarding-shell';
import { ProfileForm } from '@/components/account/profile-form';
import {
  nextOnboardingPath,
  useAccountData,
  useOnboardingStatus,
} from '@/lib/hooks';
import { useT } from '@/lib/i18n/lang-context';
import { onboardingStepRedirect } from '@/lib/onboarding/step-redirect';

export default function OnboardingProfilePage() {
  const { t } = useT();
  const router = useRouter();
  const { user, dentistProfile, workingHours, isLoading } = useAccountData();
  const status = useOnboardingStatus(user, dentistProfile, workingHours);

  useEffect(() => {
    if (isLoading || !user) return;
    // Stays open after e-mail verification even though sign-up already
    // filled this step: the doctor adds a photo here (shown on the map).
    const redirect = onboardingStepRedirect('/onboarding/profile', nextOnboardingPath(status));
    if (redirect) router.replace(redirect);
  }, [isLoading, user, status, router]);

  const handleSaved = () => {
    if (status.isDentist) {
      router.push('/onboarding/clinic');
    } else {
      router.push('/onboarding/pending');
    }
  };

  return (
    <OnboardingShell
      current="profile"
      title={t('onboardingPages.profile.title')}
      description={t('onboardingPages.profile.description')}
    >
      {isLoading || !user ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <ProfileForm user={user} onboarding onSaved={handleSaved} />
      )}
    </OnboardingShell>
  );
}
