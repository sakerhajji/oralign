'use client';

import {
  useMutation,
  UseMutationResult,
  useQuery,
  UseQueryResult,
  useQueryClient,
} from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { toast } from '@/lib/toast';
import { isAxiosError } from 'axios';
import { authService, extractApiErrorMessage } from '@/lib/api';
import { currentErrorLang } from '@/lib/api/error-copy';
import { useAuth } from '@/lib/providers';
import { translate } from '@/lib/i18n/dict';
import { useT } from '@/lib/i18n/lang-context';
import {
  SignUpDto,
  SignInDto,
  VerifyEmailDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  AuthResponseDto,
  ChangePasswordResponseDto,
  MessageResponse,
  User,
  VerifyEmailResponseDto,
  VerificationStatus,
} from '@/lib/types';
import { PASSWORD_CHANGE_PATH } from '@/lib/api/client';
import { userKeys } from './use-users';
import { landingPathFor } from './use-onboarding';
import { safeDashboardReturnTo } from '@/lib/orders/order-navigation';

// Auth codes worded in the dashboard language: the server's sentence is
// English, and the sign-in, e-mail verification and onboarding screens
// follow the user's language.
const AUTH_ERROR_KEYS: ReadonlyMap<string, string> = new Map([
  // One generic code for an unknown email and a wrong password
  // (anti-enumeration, audit L-1); EMAIL_NOT_FOUND is a legacy code.
  ['INVALID_CREDENTIALS', 'authPages.apiErrors.invalidCredentials'],
  ['EMAIL_NOT_FOUND', 'authPages.apiErrors.invalidCredentials'],
  ['ACCOUNT_INACTIVE', 'authPages.apiErrors.accountInactive'],
  ['INVALID_CODE', 'authPages.apiErrors.invalidCode'],
  ['CODE_EXPIRED', 'authPages.apiErrors.codeExpired'],
  ['CODE_INVALIDATED', 'authPages.apiErrors.codeInvalidated'],
  ['NO_VERIFICATION_CODE', 'authPages.apiErrors.noVerificationCode'],
  ['ALREADY_VERIFIED', 'authPages.apiErrors.alreadyVerified'],
]);

function authErrorText(key: string): string {
  return translate(key, currentErrorLang());
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    // No HTTP response at all (offline, timed out, blocked before the API
    // answered), a throttle, or an upstream failure: the shared classifier
    // tells those apart and words each one in the dashboard language.
    // None of them is "the backend is not running" — in production that
    // was almost never the cause, and the sentence sent people chasing it.
    if (!error.response || error.response.status === 429 || error.response.status >= 500) {
      return extractApiErrorMessage(error);
    }

    const apiData = error.response?.data as
      | { message?: string | string[]; errorCode?: string; retryAfterMinutes?: unknown }
      | undefined;
    const apiMessage = apiData?.message;

    const authKey = apiData?.errorCode ? AUTH_ERROR_KEYS.get(apiData.errorCode) : undefined;
    if (authKey) return authErrorText(authKey);
    switch (apiData?.errorCode) {
      // A legacy code: it keeps the server's sentence when there is one.
      case 'INVALID_PASSWORD':
        return typeof apiMessage === 'string'
          ? apiMessage
          : authErrorText('authPages.apiErrors.invalidCredentials');
      // The delay comes as a number next to the server's English sentence.
      case 'ACCOUNT_LOCKED': {
        const minutes = apiData?.retryAfterMinutes;
        return typeof minutes === 'number' && Number.isInteger(minutes) && minutes > 0
          ? translate('authPages.apiErrors.accountLockedFor', currentErrorLang(), { minutes })
          : authErrorText('authPages.apiErrors.accountLocked');
      }
    }

    if (Array.isArray(apiMessage) && apiMessage.length > 0) {
      return apiMessage.join(', ');
    }
    if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
      return apiMessage;
    }
    if (error.message) return error.message;
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}

export function useBackendHealth(): UseQueryResult<
  { status: string; timestamp: string },
  Error
> {
  return useQuery<{ status: string; timestamp: string }, Error>({
    queryKey: ['backend-health'],
    queryFn: authService.checkHealth,
    // One dropped probe on a phone is not an outage. The query only
    // reports an error after three consecutive failures a few seconds
    // apart, and whatever it reports is advisory: the sign-in request
    // itself is the real test (see LoginForm).
    retry: 2,
    retryDelay: (attempt) => 1500 * (attempt + 1),
    refetchInterval: 15000,
  });
}

/**
 * Hook for user sign-up (dentist only — enforced on the backend).
 * On success redirects to email verification step.
 */
export function useSignUp() {
  const router = useRouter();
  const { login } = useAuth();
  const { t } = useT();

  return useMutation<AuthResponseDto, unknown, SignUpDto>({
    mutationFn: authService.signUp,
    onSuccess: (data) => {
      login({
        id: data.id,
        email: data.email,
        fullName: data.fullName,
        role: data.role,
        isEmailVerified: data.isEmailVerified,
        isActive: true,
        // Seed the i18n store right at login — auth-provider applies
        // this to localStorage so a FR user never flashes English.
        preferredLanguage: data.preferredLanguage,
        verificationStatus:
          (data as { verificationStatus?: VerificationStatus })
            .verificationStatus ?? VerificationStatus.PENDING,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      toast.success(t('toasts.auth.accountCreated'));
      router.push('/auth/verify-email');
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, t('toasts.auth.signUpFailed')));
    },
  });
}

/**
 * Hook for sign-in.
 *
 * Post-login routing — every gate is double-checked by OnboardingGuard so
 * the dashboard layout itself stays defensive, but routing the user to the
 * right place from here avoids an extra redirect flash:
 *   0. Temporary password in use           → /onboarding/password (the API
 *                                            refuses everything else)
 *   1. Email not verified                  → /auth/verify-email
 *   2. Dentist profile/clinic missing      → /onboarding/profile (or /clinic)
 *   3. Dentist waiting for admin approval  → /onboarding/pending
 *   4. Everything good                     → /dashboard, or the production
 *                                            queue for a technician
 */
export function useSignIn() {
  const router = useRouter();
  const { login } = useAuth();
  const { t } = useT();

  return useMutation<AuthResponseDto, unknown, SignInDto>({
    mutationFn: authService.signIn,
    onSuccess: (data) => {
      const verificationStatus =
        (data as { verificationStatus?: VerificationStatus })
          .verificationStatus ?? VerificationStatus.PENDING;
      login({
        id: data.id,
        email: data.email,
        fullName: data.fullName,
        role: data.role,
        isEmailVerified: data.isEmailVerified,
        isActive: true,
        // Seed the i18n store right at login — auth-provider applies
        // this to localStorage so a FR user never flashes English.
        preferredLanguage: data.preferredLanguage,
        verificationStatus,
        mustChangePassword: data.mustChangePassword === true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      toast.success(t('toasts.auth.loggedIn'));

      if (data.mustChangePassword) {
        router.push(PASSWORD_CHANGE_PATH);
        return;
      }

      if (!data.isEmailVerified) {
        // Just route them to the verify page — DON'T fire an automatic
        // resend. The original signup email is almost certainly still valid
        // (15 min TTL), and a silent resend overwrites that code with a new
        // one, breaking the user's first attempt. The page has a visible
        // "Resend code" button if they need it.
        router.push('/auth/verify-email');
        return;
      }

      // For dentists, OnboardingGuard inside /dashboard will inspect the
      // freshly-fetched profile + working-hours + approval state and push
      // them deeper into the flow as needed. Sending them to /dashboard
      // first keeps the routing logic in one place. A technician goes
      // straight to her queue: /dashboard has nothing for her. A page the
      // proxy sent to the login (`?from=`, e.g. the order sheet's QR code
      // opened on a phone) comes first; the guard still applies there.
      const from =
        typeof window === 'undefined'
          ? null
          : new URLSearchParams(window.location.search).get('from');
      router.push(safeDashboardReturnTo(from) ?? landingPathFor(data.role));
    },
    // No toast: LoginForm renders the same message as an inline alert next
    // to the fields. One failure, one notice.
  });
}

/**
 * Hook for email verification.
 * On success, stores tokens and updates the auth context so the user is
 * immediately authenticated even if they reached the page via a direct link.
 */
export function useVerifyEmail(): UseMutationResult<VerifyEmailResponseDto, Error, VerifyEmailDto> {
  const { login } = useAuth();
  const { t } = useT();

  return useMutation<VerifyEmailResponseDto, Error, VerifyEmailDto>({
    mutationFn: authService.verifyEmail,
    onSuccess: (data) => {
      // Tokens are already stored by authService.verifyEmail.
      // Sync user into auth context so the profile page can read it immediately.
      if (data.user) {
        login({
          id: data.user.id,
          email: data.user.email,
          fullName: data.user.fullName,
          role: data.user.role,
          isEmailVerified: data.user.isEmailVerified,
          isActive: true,
          verificationStatus: VerificationStatus.PENDING,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
      toast.success(t('toasts.auth.emailVerified'));
    },
    onError: (error: unknown) => {
      // The backend's BadRequestException carries a useful message
      // ("Invalid verification code", "Verification code has expired", …).
      // `error.message` on an Axios error is "Request failed with status
      // code 400", which hides that information from the user. Always go
      // through getApiErrorMessage to unwrap the response body.
      toast.error(getApiErrorMessage(error, t('toasts.auth.verifyEmailFailed')));
    },
  });
}

/**
 * Hook for resending the email verification code.
 */
export function useResendVerification(): UseMutationResult<
  MessageResponse,
  unknown,
  { email: string }
> {
  const { t } = useT();

  return useMutation<MessageResponse, unknown, { email: string }>({
    mutationFn: authService.resendVerification,
    onSuccess: () => {
      toast.success(t('toasts.auth.codeResent'));
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, t('toasts.auth.resendCodeFailed')));
    },
  });
}

/**
 * Hook for forgot password.
 */
export function useForgotPassword(): UseMutationResult<MessageResponse, Error, ForgotPasswordDto> {
  const { t } = useT();

  return useMutation<MessageResponse, Error, ForgotPasswordDto>({
    mutationFn: authService.forgotPassword,
    onSuccess: () => {
      toast.success(t('toasts.auth.resetLinkSent'));
    },
    onError: (error: Error) => {
      toast.error(getApiErrorMessage(error, t('toasts.auth.resetEmailFailed')));
    },
  });
}

/**
 * Hook for password reset.
 */
export function useResetPassword() {
  const router = useRouter();
  const { t } = useT();

  return useMutation<MessageResponse, unknown, ResetPasswordDto & { confirmPassword?: string }>({
    mutationFn: authService.resetPassword,
    onSuccess: () => {
      toast.success(t('toasts.auth.passwordReset'));
      router.push('/login');
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, t('toasts.auth.resetPasswordFailed')));
    },
  });
}

/**
 * Hook for changing password (requires current password).
 * Calls the authenticated POST /auth/change-password endpoint; the service
 * stores the fresh token pair it answers with (the change revokes every
 * older session, this tab's included).
 *
 * `toastErrors: false` leaves the failure to the caller, for a form that
 * shows it next to the field (the /onboarding/password step).
 */
export function useChangePassword(options: { toastErrors?: boolean } = {}) {
  const { t } = useT();
  const queryClient = useQueryClient();
  const toastErrors = options.toastErrors ?? true;

  return useMutation<
    ChangePasswordResponseDto,
    unknown,
    { currentPassword: string; newPassword: string }
  >({
    mutationFn: authService.changePassword,
    onSuccess: () => {
      // The server cleared the flag: drop it from the cached account at
      // once, or the dashboard guard would send the user straight back to
      // the password step before /users/me refetches.
      queryClient.setQueryData<User>(userKeys.currentUser(), (current) =>
        current ? { ...current, mustChangePassword: false } : current,
      );
      void queryClient.invalidateQueries({ queryKey: userKeys.currentUser() });
      toast.success(t('toasts.auth.passwordChanged'));
    },
    onError: (error: unknown) => {
      if (!toastErrors) return;
      toast.error(getApiErrorMessage(error, t('toasts.auth.changePasswordFailed')));
    },
  });
}

/**
 * Hook for logout.
 */
export function useLogout() {
  const { logout } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useT();

  return useCallback(() => {
    queryClient.clear();
    authService.logout();
    logout(false);
    toast.success(t('toasts.auth.loggedOut'));
    router.replace('/login');
  }, [logout, router, queryClient, t]);
}
