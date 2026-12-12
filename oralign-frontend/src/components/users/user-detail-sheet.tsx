'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useForm, Controller, type UseFormRegisterReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQueryClient } from '@tanstack/react-query';
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { PhoneInput } from '@/components/ui/phone-input';
import { LocationPicker } from '@/components/ui/location-picker';
import { CountryPhoneDisplay } from '@/components/ui/phone-display';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { UserRole, DayOfWeek, UpdateUserDto } from '@/lib/types';
import {
  useIssueTemporaryPassword,
  useUser,
  useUpdateUser,
  userKeys,
} from '@/lib/hooks/use-users';
import {
  useUpdateDentistProfile,
  useCreateDentistProfileForUser,
} from '@/lib/hooks/use-dentist-profiles';
import { PublicListingSwitch } from './public-listing-switch';
import {
  useWorkingHoursByProfile,
  useCreateWorkingHours,
  useUpdateWorkingHours,
} from '@/lib/hooks/use-working-hours';
import { usersService, extractApiError, extractApiErrorMessage } from '@/lib/api';
import { useAuth } from '@/lib/providers/auth-provider';
import { getAvatarUrl, cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/lang-context';
import { optionalCountrySchema, optionalE164PhoneSchema } from '@/lib/schemas';
import { optionalTextPayload } from '@/lib/doctor/clinic-payload';
import {
  REGISTRATION_NUMBER_MAX_LENGTH,
  registrationNumberInput,
  registrationNumberPayload,
} from '@/lib/doctor/registration-number';
import { registrationNumberField } from '@/lib/doctor/registration-number-schema';
import { toast } from '@/lib/toast';
import { format } from 'date-fns';
import { fr as frLocale } from 'date-fns/locale';
import { WelcomeGiftMarkSection } from './welcome-gift-mark-section';
import { AccountActivitySection } from './account-activity-section';
import { ActivityBadge } from './activity-badge';
import { TemporaryPasswordPanel } from './temporary-password-panel';
import {
  User as UserIcon,
  Shield,
  Building2,
  Clock,
  Upload,
  Mail,
  Phone,
  Key,
  KeyRound,
  Loader2,
  PlusCircle,
  AlertCircle,
} from 'lucide-react';

// ─── Schemas ─────────────────────────────────────────────────────────────────
// Validation messages are user-facing, so the schemas are factories
// taking the translator — they're instantiated inside the component
// (useMemo keyed on `t`, which changes identity per language).

type Translate = (path: string, vars?: Record<string, string | number>) => string;

const makeProfileSchema = (t: Translate) =>
  z.object({
    fullName: z.string().trim().min(2, t('usersUi.validation.min2')).max(120, t('usersUi.validation.max120')),
    phone: optionalE164PhoneSchema,
    country: optionalCountrySchema,
    password: z
      .string()
      .refine((v) => !v || v.length >= 8, {
        message: t('usersUi.validation.min8'),
      })
      .optional(),
  });

const accountSchema = z.object({
  role: z.nativeEnum(UserRole),
  isEmailVerified: z.boolean(),
});

const makeClinicSchema = (t: Translate) =>
  z.object({
    clinicName: z.string().min(1, t('usersUi.validation.clinicNameRequired')),
    clinicAddress: z.string().optional(),
    city: z.string().optional(),
    country: z.string().optional(),
    clinicPhone: z.string().optional(),
    clinicEmail: z.string().optional(),
    description: z.string().optional(),
    // Clinic "Matricule fiscal" (doctor tax id) — admin-editable.
    taxId: z.string().max(60, t('usersUi.validation.taxIdMax')).optional(),
    // Professional-order registration number (spec §6): optional, private.
    registrationNumber: registrationNumberField(
      t('doctorIdentity.registrationNumber.tooLong', { max: REGISTRATION_NUMBER_MAX_LENGTH }),
    ),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
  });

type ProfileForm = z.infer<ReturnType<typeof makeProfileSchema>>;
type AccountForm = z.infer<typeof accountSchema>;
type ClinicForm  = z.infer<ReturnType<typeof makeClinicSchema>>;

// ─── Working-hours helpers ───────────────────────────────────────────────────

interface DaySchedule {
  dayOfWeek: DayOfWeek;
  isClosed: boolean;
  openTime: string;
  closeTime: string;
  existingId?: string;
}

// Day labels live in the dictionary (`usersUi.days.<enum>.label/short`)
// — the enum values double as the key path segment, so this constant
// only keeps the ordering + weekend flag.
const DAYS: { key: DayOfWeek; isWeekend: boolean }[] = [
  { key: DayOfWeek.MONDAY,    isWeekend: false },
  { key: DayOfWeek.TUESDAY,   isWeekend: false },
  { key: DayOfWeek.WEDNESDAY, isWeekend: false },
  { key: DayOfWeek.THURSDAY,  isWeekend: false },
  { key: DayOfWeek.FRIDAY,    isWeekend: false },
  { key: DayOfWeek.SATURDAY,  isWeekend: true  },
  { key: DayOfWeek.SUNDAY,    isWeekend: true  },
];

// ─── Props ───────────────────────────────────────────────────────────────────

interface UserDetailSheetProps {
  userId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: string;
}

// ─── Component ───────────────────────────────────────────────────────────────

export function UserDetailSheet({
  userId,
  open,
  onOpenChange,
  initialTab = 'profile',
}: UserDetailSheetProps) {
  const { t, lang } = useT();
  const queryClient = useQueryClient();
  // Surface the auth context so we can refresh the sidebar / header
  // avatar instantly when an admin opens their own row and uploads a
  // new picture — otherwise the new avatar only appears after the
  // next /users/me refetch.
  const { user: currentUser, login } = useAuth();
  const { data: user, isLoading: isLoadingUser } = useUser(userId);
  const callerIsSuperAdmin = currentUser?.role === UserRole.SUPER_ADMIN;

  const [activeTab, setActiveTab] = useState(initialTab);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [schedule, setSchedule] = useState<DaySchedule[]>([]);
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [profileError, setProfileError]   = useState<string | null>(null);
  const [accountError, setAccountError]   = useState<string | null>(null);
  const [clinicError,  setClinicError]    = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  const profileErrorRef  = useRef<HTMLDivElement>(null);
  const accountErrorRef  = useRef<HTMLDivElement>(null);
  const clinicErrorRef   = useRef<HTMLDivElement>(null);
  const scheduleErrorRef = useRef<HTMLDivElement>(null);

  const { mutateAsync: updateUser,           isPending: isUpdatingUser    } = useUpdateUser();
  const { mutateAsync: updateProfile,        isPending: isUpdatingProfile } = useUpdateDentistProfile();
  const { mutateAsync: createProfileForUser, isPending: isCreatingProfile } = useCreateDentistProfileForUser();
  const { mutateAsync: createWorkingHours } = useCreateWorkingHours();
  const { mutateAsync: updateWorkingHours } = useUpdateWorkingHours();

  // Temporary password hand-over (technician accounts). The password only
  // ever lives in this state, and is dropped when the sheet closes.
  const issueTemporaryPassword = useIssueTemporaryPassword();
  const [issueConfirmOpen, setIssueConfirmOpen] = useState(false);
  const [issuedPassword, setIssuedPassword] = useState<string | null>(null);
  const [issueError, setIssueError] = useState<string | null>(null);
  const issuedPasswordInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) setIssuedPassword(null);
  }, [open]);

  const profileId = user?.dentistProfile?.id;
  const { data: workingHours } = useWorkingHoursByProfile(profileId ?? '');

  // ── Forms ──────────────────────────────────────────────────────────────────

  // Schemas carry translated validation messages — rebuild when the
  // language flips (t is stable per language). RHF reads the resolver
  // from the latest props, so validation always uses the fresh schema.
  const profileSchema = useMemo(() => makeProfileSchema(t), [t]);
  const clinicSchema = useMemo(() => makeClinicSchema(t), [t]);

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: '', phone: '', country: 'TN', password: '' },
  });

  const accountForm = useForm<AccountForm>({
    resolver: zodResolver(accountSchema),
    defaultValues: { role: UserRole.DENTIST, isEmailVerified: false },
  });

  const clinicForm = useForm<ClinicForm>({
    resolver: zodResolver(clinicSchema),
    defaultValues: {
      clinicName: '', clinicAddress: '', city: '', country: '',
      clinicPhone: '', clinicEmail: '', description: '', taxId: '',
      registrationNumber: '',
      latitude: undefined, longitude: undefined,
    },
  });
  const resetProfileForm = profileForm.reset;
  const resetAccountForm = accountForm.reset;
  const resetClinicForm = clinicForm.reset;

  // ── Effects ────────────────────────────────────────────────────────────────

  useEffect(() => { setActiveTab(initialTab); }, [initialTab, userId]);

  useEffect(() => {
    setProfileError(null);
    setAccountError(null);
    setClinicError(null);
    setScheduleError(null);
  }, [activeTab]);

  // The detail query refetches whenever the user changes server-side (a
  // save, the gift switch, an approval from the list). Only the fields the
  // admin has not touched follow the server copy, so unsaved edits in
  // another tab survive; each save handler re-seeds its own form.
  useEffect(() => {
    if (!user) return;
    const keep = { keepDirtyValues: true };
    resetProfileForm({
      fullName: user.fullName,
      phone:    user.phone    ?? '',
      country:  user.country  ?? 'TN',
      password: '',
    }, keep);
    resetAccountForm({ role: user.role, isEmailVerified: user.isEmailVerified }, keep);
    const dp = user.dentistProfile;
    resetClinicForm({
      clinicName:    dp?.clinicName    ?? '',
      clinicAddress: dp?.clinicAddress ?? '',
      city:          dp?.city          ?? '',
      country:       dp?.country       ?? '',
      clinicPhone:   dp?.clinicPhone   ?? '',
      clinicEmail:   dp?.clinicEmail   ?? '',
      description:   dp?.description   ?? '',
      taxId:         dp?.taxId         ?? '',
      registrationNumber: registrationNumberInput(dp?.registrationNumber),
      latitude:      dp?.latitude      ?? undefined,
      longitude:     dp?.longitude     ?? undefined,
    }, keep);
  }, [user, resetProfileForm, resetAccountForm, resetClinicForm]);

  // A picked-but-unsaved photo is kept across refetches too.
  useEffect(() => {
    if (!user || avatarFile) return;
    setAvatarPreview(getAvatarUrl(user.avatarUrl));
  }, [user, avatarFile]);

  useEffect(() => {
    setSchedule(
      DAYS.map(({ key }) => {
        const wh = workingHours?.find((w) => w.dayOfWeek === key);
        return {
          dayOfWeek:  key,
          isClosed:   wh?.isClosed  ?? true,
          openTime:   wh?.openTime  ?? '09:00',
          closeTime:  wh?.closeTime ?? '17:00',
          existingId: wh?.id,
        };
      }),
    );
  }, [workingHours]);

  // ── Helpers ────────────────────────────────────────────────────────────────

  const scrollToError = (ref: React.RefObject<HTMLDivElement | null>) => {
    setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  };

  // ── Avatar ─────────────────────────────────────────────────────────────────

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/'))
      return toast.error(t('usersUi.sheet.imagesOnly'));
    if (file.size > 5 * 1024 * 1024)
      return toast.error(t('usersUi.sheet.maxFive'));
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setAvatarPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  // ── Save handlers ──────────────────────────────────────────────────────────

  const saveProfile = profileForm.handleSubmit(async (data) => {
    setProfileError(null);
    setIsUploadingAvatar(true);
    try {
      if (avatarFile) {
        const updatedUser = await usersService.uploadAvatar(userId, avatarFile);
        setAvatarPreview(getAvatarUrl(updatedUser.avatarUrl) || avatarPreview);
        setAvatarFile(null);
        queryClient.setQueryData(userKeys.detail(userId), updatedUser);
        queryClient.invalidateQueries({ queryKey: userKeys.detail(userId) });
        queryClient.invalidateQueries({ queryKey: userKeys.lists() });
        // Admin editing themselves → refresh auth context so the
        // sidebar avatar updates without waiting for /users/me to
        // refetch on next tick.
        if (currentUser?.id === userId) {
          queryClient.setQueryData(userKeys.currentUser(), updatedUser);
          login(updatedUser);
        }
      }
      const trimmedPhone = data.phone?.trim();
      const payload: Record<string, unknown> = { fullName: data.fullName };
      if (trimmedPhone) {
        payload.phone   = trimmedPhone;
        payload.country = data.country?.trim();
      }
      if (data.password?.trim()) payload.password = data.password;
      await updateUser({ id: userId, data: payload as UpdateUserDto });
      resetProfileForm({ ...data, password: '' });
      toast.success(t('usersUi.sheet.profileSaved'));
    } catch (err) {
      const msg = extractApiErrorMessage(err);
      setProfileError(msg);
      scrollToError(profileErrorRef);
    } finally {
      setIsUploadingAvatar(false);
    }
  });

  const saveAccount = accountForm.handleSubmit(async (data) => {
    setAccountError(null);
    try {
      await updateUser({ id: userId, data });
      resetAccountForm(data);
      toast.success(t('usersUi.sheet.accountSaved'));
    } catch (err) {
      const msg = extractApiErrorMessage(err);
      setAccountError(msg);
      scrollToError(accountErrorRef);
    }
  });

  const saveClinic = clinicForm.handleSubmit(async (data) => {
    setClinicError(null);
    // A field the admin emptied is sent as null so the server clears it; a
    // blank with nothing stored is left out (lib/doctor/clinic-payload).
    const dp = user?.dentistProfile;
    const payload = {
      clinicName:    data.clinicName,
      clinicAddress: optionalTextPayload(data.clinicAddress, dp?.clinicAddress),
      city:          optionalTextPayload(data.city,          dp?.city),
      country:       optionalTextPayload(data.country,       dp?.country),
      clinicPhone:   optionalTextPayload(data.clinicPhone,   dp?.clinicPhone),
      clinicEmail:   optionalTextPayload(data.clinicEmail,   dp?.clinicEmail),
      description:   optionalTextPayload(data.description,   dp?.description),
      taxId:         optionalTextPayload(data.taxId,         dp?.taxId),
      // null clears a number the admin removed (undefined would keep it).
      registrationNumber: registrationNumberPayload(data.registrationNumber),
      latitude:      data.latitude,
      longitude:     data.longitude,
    };
    try {
      if (user?.dentistProfile?.id) {
        await updateProfile({ id: user.dentistProfile.id, data: payload });
        toast.success(t('usersUi.sheet.clinicSaved'));
      } else {
        await createProfileForUser({ userId, data: payload });
        queryClient.invalidateQueries({ queryKey: userKeys.detail(userId) });
        toast.success(t('usersUi.sheet.clinicCreated'));
      }
      resetClinicForm(data);
    } catch (err) {
      const msg = extractApiErrorMessage(err);
      setClinicError(msg);
      scrollToError(clinicErrorRef);
    }
  });

  const saveSchedule = async () => {
    if (!profileId) return;
    setScheduleError(null);
    setIsSavingSchedule(true);
    try {
      await Promise.all(
        schedule.map((day) => {
          const payload = {
            isClosed:  day.isClosed,
            openTime:  day.openTime,
            closeTime: day.closeTime,
          };
          return day.existingId
            ? updateWorkingHours({ id: day.existingId, data: payload })
            : createWorkingHours({
                dentistProfileId: profileId,
                dayOfWeek: day.dayOfWeek,
                ...payload,
              });
        }),
      );
      toast.success(t('usersUi.sheet.scheduleSaved'));
    } catch (err) {
      const msg = extractApiErrorMessage(err);
      setScheduleError(msg);
      scrollToError(scheduleErrorRef);
    } finally {
      setIsSavingSchedule(false);
    }
  };

  const runIssueTemporaryPassword = async () => {
    setIssueError(null);
    try {
      const { temporaryPassword } = await issueTemporaryPassword.mutateAsync(userId);
      setIssuedPassword(temporaryPassword);
      // This state is now the only copy: drop the mutation's answer from the MutationCache.
      issueTemporaryPassword.reset();
    } catch (err) {
      const { errorCode, message } = extractApiError(err);
      setIssueError(
        errorCode === 'TEMPORARY_PASSWORD_TECHNICIAN_ONLY'
          ? t('usersDesk.access.technicianOnly')
          : message,
      );
    } finally {
      setIssueConfirmOpen(false);
    }
  };

  const updateDay = (key: DayOfWeek, patch: Partial<DaySchedule>) =>
    setSchedule((prev) => prev.map((d) => (d.dayOfWeek === key ? { ...d, ...patch } : d)));

  // ── Derived ────────────────────────────────────────────────────────────────

  // Timeline timestamps in the dashboard language ("3 nov. 2026 · 14:05").
  const stamp = (value: string) =>
    format(new Date(value), lang === 'fr' ? 'd MMM yyyy · HH:mm' : 'MMM d, yyyy · HH:mm', {
      locale: lang === 'fr' ? frLocale : undefined,
    });

  const initials = (user?.fullName ?? '?')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const isSavingProfile = isUpdatingUser || isUploadingAvatar;
  const hasClinic        = !!user?.dentistProfile;
  const isDentist        = user?.role === UserRole.DENTIST;
  // Saved role, not the unsaved select: the API checks the stored one.
  const isTechnicianUser = user?.role === UserRole.TECHNICIAN;
  // The API refuses a password on a self-edit: the account page's
  // change-password form (with the current password) is the only way.
  const isOwnAccount     = currentUser?.id === userId;
  const mustChangePassword = user?.mustChangePassword === true;
  const profileCountry   = profileForm.watch('country');
  const isSavingClinic   = isUpdatingProfile || isCreatingProfile;

  const clinicLat = clinicForm.watch('latitude');
  const clinicLng = clinicForm.watch('longitude');
  const locationValue =
    clinicLat != null && clinicLng != null && !(clinicLat === 0 && clinicLng === 0)
      ? {
          lat: clinicLat,
          lng: clinicLng,
          address: clinicForm.watch('clinicAddress'),
          city: clinicForm.watch('city'),
          country: clinicForm.watch('country'),
        }
      : null;

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {/*
        Right-side panel.
        w-[95%]             → nearly full width on mobile
        sm:max-w-[1100px]   → wide enough on desktop for the 4-col schedule grid
                              (overrides the component's default sm:max-w-2xl)
      */}
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-[1100px]"
      >
        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div className="shrink-0 border-b px-4 py-4 pr-12 sm:px-6 sm:pr-14">
          <SheetTitle className="sr-only">{t('usersUi.sheet.srTitle')}</SheetTitle>
          <SheetDescription className="sr-only">
            {t('usersUi.sheet.srDesc')}
          </SheetDescription>

          {isLoadingUser ? (
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="h-12 w-12 rounded-full bg-muted animate-pulse shrink-0" />
              <div className="space-y-2">
                <div className="h-4 w-40 bg-muted animate-pulse rounded" />
                <div className="h-3 w-56 bg-muted animate-pulse rounded" />
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <Avatar className="h-12 w-12 border-2 border-muted shrink-0">
                <AvatarImage src={avatarPreview} alt={user?.fullName} />
                <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-semibold text-sm">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="font-semibold truncate">{user?.fullName}</p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="text-sm text-muted-foreground truncate">{user?.email}</span>
                  <Badge
                    variant={user?.isActive ? 'default' : 'destructive'}
                    className="text-xs h-4 px-1.5 shrink-0"
                  >
                    {user?.isActive
                      ? t('usersUi.statusActive')
                      : t('usersUi.statusBlocked')}
                  </Badge>
                  <Badge variant="outline" className="text-xs h-4 px-1.5 shrink-0">
                    {user?.role ? t(`usersUi.roles.${user.role}`) : null}
                  </Badge>
                  {mustChangePassword && (
                    <Badge className="h-4 shrink-0 border-amber-200 bg-amber-50 px-1.5 text-xs text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                      {t('usersDesk.list.mustChangePassword')}
                    </Badge>
                  )}
                  {user && <ActivityBadge user={user} className="h-4 px-1.5" />}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  <CountryPhoneDisplay phone={user?.phone} country={user?.country} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Tabs ────────────────────────────────────────────────────────── */}
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex flex-col flex-1 min-h-0 gap-0"
        >
          <TabsList className="mx-4 mb-0 mt-3 h-11 w-[calc(100%-2rem)] shrink-0 justify-start overflow-x-auto rounded-md bg-muted/60 p-1 sm:mx-6 sm:w-auto">
            <TabsTrigger value="profile" className="h-9 shrink-0 gap-1.5 px-3 text-xs">
              <UserIcon className="h-3.5 w-3.5" /> {t('usersUi.sheet.tabProfile')}
            </TabsTrigger>
            <TabsTrigger value="account" className="h-9 shrink-0 gap-1.5 px-3 text-xs">
              <Shield className="h-3.5 w-3.5" /> {t('usersUi.sheet.tabAccount')}
            </TabsTrigger>
            {(isDentist || hasClinic) && (
              <TabsTrigger value="clinic" className="h-9 shrink-0 gap-1.5 px-3 text-xs">
                <Building2 className="h-3.5 w-3.5" />
                {t('usersUi.sheet.tabClinic')}
                {!hasClinic && isDentist && (
                  <span className="ml-1 h-1.5 w-1.5 rounded-full bg-amber-400" />
                )}
              </TabsTrigger>
            )}
            {hasClinic && (
              <TabsTrigger value="schedule" className="h-9 shrink-0 gap-1.5 px-3 text-xs">
                <Clock className="h-3.5 w-3.5" /> {t('usersUi.sheet.tabSchedule')}
              </TabsTrigger>
            )}
          </TabsList>

          {/* ── Profile tab ─────────────────────────────────────────────── */}
          <TabsContent value="profile" className="flex-1 min-h-0 mt-0 flex flex-col">
            <div className="flex-1 min-h-0 overflow-y-auto">
              <div className="max-w-2xl space-y-6 px-4 py-5 sm:px-6">
                {/* Avatar */}
                <section>
                  <SectionTitle>{t('usersUi.sheet.profilePicture')}</SectionTitle>
                  <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
                    <Avatar className="h-20 w-20 border-2 border-muted shrink-0">
                      <AvatarImage src={avatarPreview} alt={user?.fullName} />
                      <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white text-xl font-semibold">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">
                        {t('usersUi.sheet.avatarHint')}
                      </p>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload className="h-3.5 w-3.5 mr-1.5" />{' '}
                          {t('usersUi.sheet.upload')}
                        </Button>
                        {avatarFile && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setAvatarFile(null);
                              setAvatarPreview(getAvatarUrl(user?.avatarUrl));
                            }}
                          >
                            {t('usersUi.reset')}
                          </Button>
                        )}
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileSelect}
                      />
                    </div>
                  </div>
                </section>

                <Separator />

                {/* Identity */}
                <section>
                  <SectionTitle>{t('usersUi.sheet.identity')}</SectionTitle>
                  <div className="space-y-3">
                    <Field
                      label={t('usersUi.fullNameRequired')}
                      error={profileForm.formState.errors.fullName?.message}
                    >
                      <Input
                        {...profileForm.register('fullName')}
                        placeholder={t('usersUi.sheet.fullNamePh')}
                      />
                    </Field>
                    <Field
                      label={t('usersUi.phone')}
                      icon={<Phone className="h-3.5 w-3.5" />}
                      error={
                        profileForm.formState.errors.phone?.message ??
                        profileForm.formState.errors.country?.message
                      }
                    >
                      <Controller
                        name="phone"
                        control={profileForm.control}
                        render={({ field }) => (
                          <PhoneInput
                            id="profile-phone"
                            name={field.name}
                            value={field.value}
                            country={profileCountry}
                            defaultCountry="TN"
                            onBlur={field.onBlur}
                            onChange={(next) => {
                              field.onChange(next.phone);
                              profileForm.setValue('country', next.country, {
                                shouldDirty: true,
                                shouldValidate: true,
                              });
                            }}
                            placeholder="+216 71 000 000"
                            isInvalid={
                              !!profileForm.formState.errors.phone ||
                              !!profileForm.formState.errors.country
                            }
                          />
                        )}
                      />
                      <input type="hidden" {...profileForm.register('country')} />
                    </Field>
                  </div>
                </section>

                <Separator />

                {/* Security. Three cases: the caller's own account (no
                    password here, the API refuses it), a technician (a
                    generated temporary password, shown once), anyone else
                    (an admin force reset). */}
                <section>
                  <SectionTitle>{t('usersUi.sheet.security')}</SectionTitle>
                  {isOwnAccount ? (
                    <p className="text-sm text-muted-foreground">
                      {t('usersDesk.access.ownPassword')}{' '}
                      <Link
                        href="/account/profile"
                        className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
                      >
                        {t('usersDesk.access.ownPasswordLink')}
                      </Link>
                    </p>
                  ) : isTechnicianUser ? (
                    <div className="space-y-3">
                      <p className="text-xs text-muted-foreground">
                        {t('usersDesk.access.issueHint')}
                      </p>
                      {issuedPassword ? (
                        <TemporaryPasswordPanel
                          password={issuedPassword}
                          name={user?.fullName ?? ''}
                          inputRef={issuedPasswordInputRef}
                        />
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setIssueError(null);
                            setIssueConfirmOpen(true);
                          }}
                          disabled={issueTemporaryPassword.isPending}
                        >
                          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('usersDesk.access.issueAction')}
                        </Button>
                      )}
                      {issueError && (
                        <p role="alert" className="text-sm text-destructive">
                          {issueError}
                        </p>
                      )}
                    </div>
                  ) : (
                    <Field
                      label={t('usersUi.newPassword')}
                      icon={<Key className="h-3.5 w-3.5" />}
                      hint={t('usersUi.keepPasswordHint')}
                      error={profileForm.formState.errors.password?.message}
                    >
                      <Input
                        {...profileForm.register('password')}
                        type="password"
                        autoComplete="new-password"
                        placeholder="••••••••"
                      />
                    </Field>
                  )}
                </section>

                {profileError && (
                  <div ref={profileErrorRef}>
                    <InlineError message={profileError} onDismiss={() => setProfileError(null)} />
                  </div>
                )}
              </div>
            </div>
            <TabFooter>
              <Button onClick={saveProfile} disabled={isSavingProfile}>
                {isSavingProfile && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {isSavingProfile
                  ? t('usersUi.sheet.saving')
                  : t('usersUi.sheet.saveProfile')}
              </Button>
            </TabFooter>
          </TabsContent>

          {/* ── Account tab ─────────────────────────────────────────────── */}
          <TabsContent value="account" className="flex-1 min-h-0 mt-0 flex flex-col">
            <div className="flex-1 min-h-0 overflow-y-auto">
              <div className="max-w-2xl space-y-6 px-4 py-5 sm:px-6">
                <section>
                  <SectionTitle>{t('usersUi.sheet.permissions')}</SectionTitle>
                  <div className="space-y-3">
                    <Field label={t('usersUi.role')}>
                      <Controller
                        name="role"
                        control={accountForm.control}
                        render={({ field }) => (
                          // Same hierarchy as the backend (403 otherwise):
                          // only a super admin grants the super admin role
                          // or changes the role of a super admin.
                          <Select
                            value={field.value}
                            onValueChange={field.onChange}
                            disabled={!callerIsSuperAdmin && user?.role === UserRole.SUPER_ADMIN}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value={UserRole.DENTIST}>
                                {t('usersUi.roles.dentist')}
                              </SelectItem>
                              <SelectItem value={UserRole.TECHNICIAN}>
                                {t('usersUi.roles.technician')}
                              </SelectItem>
                              <SelectItem value={UserRole.ADMIN}>
                                {t('usersUi.roles.admin')}
                              </SelectItem>
                              <SelectItem value={UserRole.DESIGNER}>
                                {t('usersUi.roles.designer')}
                              </SelectItem>
                              {(callerIsSuperAdmin || user?.role === UserRole.SUPER_ADMIN) && (
                                <SelectItem value={UserRole.SUPER_ADMIN}>
                                  {t('usersUi.roles.super_admin')}
                                </SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </Field>

                    <div className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <Label className="flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5" /> {t('usersUi.emailVerified')}
                        </Label>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {t('usersUi.sheet.verifiedFeatures')}
                        </p>
                      </div>
                      <Controller
                        name="isEmailVerified"
                        control={accountForm.control}
                        render={({ field }) => (
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        )}
                      />
                    </div>
                  </div>
                </section>

                <Separator />

                <section>
                  <SectionTitle>{t('usersUi.sheet.currentStatus')}</SectionTitle>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {[
                      {
                        label: t('usersUi.sheet.account'),
                        value: (
                          <Badge variant={user?.isActive ? 'default' : 'destructive'}>
                            {user?.isActive
                              ? t('usersUi.statusActive')
                              : t('usersUi.statusBlocked')}
                          </Badge>
                        ),
                      },
                      {
                        label: t('usersUi.sheet.verificationLabel'),
                        value: (
                          <Badge variant="outline">
                            {user?.verificationStatus
                              ? t(`usersUi.verification.${user.verificationStatus}`)
                              : '—'}
                          </Badge>
                        ),
                      },
                    ].map(({ label, value }) => (
                      <div key={label} className="rounded-lg bg-muted/40 px-3 py-2.5 space-y-1">
                        <p className="text-xs text-muted-foreground">{label}</p>
                        {value}
                      </div>
                    ))}
                    {mustChangePassword && (
                      <div className="space-y-1 rounded-lg bg-amber-50 px-3 py-2.5 sm:col-span-2 dark:bg-amber-950/30">
                        <p className="text-xs text-muted-foreground">
                          {t('usersDesk.access.passwordLabel')}
                        </p>
                        <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                          {t('usersDesk.access.passwordTemporary')}
                        </p>
                      </div>
                    )}
                  </div>
                </section>

                {user && isDentist && (
                  <>
                    <Separator />
                    <WelcomeGiftMarkSection user={user} />
                  </>
                )}

                {/* Doctor inactivity (spec §5): status, deadline,
                    reactivation and the account history. */}
                {user && isDentist && user.activity && (
                  <>
                    <Separator />
                    <AccountActivitySection user={user} />
                  </>
                )}

                <Separator />

                <section>
                  <SectionTitle>{t('usersUi.sheet.timeline')}</SectionTitle>
                  <div className="space-y-0">
                    {[
                      {
                        label: t('usersUi.memberSince'),
                        value: user?.createdAt ? stamp(user.createdAt) : '—',
                      },
                      {
                        label: t('usersUi.sheet.lastUpdated'),
                        value: user?.updatedAt ? stamp(user.updatedAt) : '—',
                      },
                      {
                        label: t('usersUi.lastLogin'),
                        value: user?.lastLoginAt
                          ? stamp(user.lastLoginAt)
                          : t('usersUi.never'),
                      },
                      { label: t('usersUi.userId'), value: user?.id ?? '—', mono: true },
                    ].map(({ label, value, mono }) => (
                      <div
                        key={label}
                        className="flex items-start justify-between border-b last:border-0 py-2.5"
                      >
                        <span className="text-sm text-muted-foreground shrink-0">{label}</span>
                        <span
                          className={cn(
                            'text-sm font-medium text-right ml-4 break-all',
                            mono && 'font-mono text-xs text-muted-foreground',
                          )}
                        >
                          {value}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                {accountError && (
                  <div ref={accountErrorRef}>
                    <InlineError message={accountError} onDismiss={() => setAccountError(null)} />
                  </div>
                )}
              </div>
            </div>
            <TabFooter>
              <Button onClick={saveAccount} disabled={isUpdatingUser}>
                {isUpdatingUser && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {isUpdatingUser
                  ? t('usersUi.sheet.saving')
                  : t('usersUi.sheet.saveAccount')}
              </Button>
            </TabFooter>
          </TabsContent>

          {/* ── Clinic tab ──────────────────────────────────────────────── */}
          {(isDentist || hasClinic) && (
            <TabsContent value="clinic" className="flex-1 min-h-0 mt-0 flex flex-col">
              <div className="flex-1 min-h-0 overflow-y-auto">
                <div className="space-y-6 px-4 py-5 sm:px-6">

                  {!hasClinic && (
                    <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800 dark:border-blue-800/40 dark:bg-blue-900/20 dark:text-blue-300">
                      <PlusCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <p className="font-medium">{t('usersUi.sheet.noClinicTitle')}</p>
                        <p className="text-xs mt-0.5 opacity-80">
                          {t('usersUi.sheet.noClinicDesc')}
                        </p>
                      </div>
                    </div>
                  )}

                  {user?.dentistProfile && (
                    <PublicListingSwitch
                      key={user.dentistProfile.id}
                      profileId={user.dentistProfile.id}
                      isListedPublicly={user.dentistProfile.isListedPublicly}
                    />
                  )}

                  <section>
                    <SectionTitle>{t('usersUi.sheet.clinicInfo')}</SectionTitle>
                    <div className="space-y-3">
                      <Field
                        label={t('usersUi.sheet.clinicNameRequired')}
                        error={clinicForm.formState.errors.clinicName?.message}
                      >
                        <Input
                          {...clinicForm.register('clinicName')}
                          placeholder={t('usersUi.sheet.clinicNamePh')}
                        />
                      </Field>
                      <Field label={t('usersUi.sheet.address')}>
                        <Input
                          {...clinicForm.register('clinicAddress')}
                          placeholder={t('usersUi.sheet.addressPh')}
                        />
                      </Field>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label={t('usersUi.sheet.city')}>
                          <Input {...clinicForm.register('city')} placeholder="Tunis" />
                        </Field>
                        <Field label={t('usersUi.sheet.country')}>
                          <Input
                            {...clinicForm.register('country')}
                            placeholder={t('usersUi.sheet.countryPh')}
                          />
                        </Field>
                      </div>
                      <Field
                        label={t('usersUi.sheet.taxId')}
                        error={clinicForm.formState.errors.taxId?.message}
                      >
                        <Input
                          {...clinicForm.register('taxId')}
                          placeholder={t('usersUi.sheet.taxIdPh')}
                        />
                      </Field>
                      <AdminRegistrationNumberField
                        registration={clinicForm.register('registrationNumber')}
                        error={clinicForm.formState.errors.registrationNumber?.message}
                      />
                    </div>
                  </section>

                  <Separator />

                  <section>
                    <SectionTitle>{t('usersUi.sheet.contact')}</SectionTitle>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field label={t('usersUi.phone')} icon={<Phone className="h-3.5 w-3.5" />}>
                        <Controller
                          name="clinicPhone"
                          control={clinicForm.control}
                          render={({ field }) => (
                            <PhoneInput
                              id="clinic-phone"
                              name={field.name}
                              value={field.value ?? ''}
                              defaultCountry="TN"
                              onBlur={field.onBlur}
                              onChange={(next) => field.onChange(next.phone)}
                              placeholder="+216 71 000 000"
                            />
                          )}
                        />
                      </Field>
                      <Field
                        label={t('usersUi.email')}
                        icon={<Mail className="h-3.5 w-3.5" />}
                        error={clinicForm.formState.errors.clinicEmail?.message}
                      >
                        <Input
                          {...clinicForm.register('clinicEmail')}
                          type="email"
                          placeholder={t('usersUi.sheet.clinicEmailPh')}
                        />
                      </Field>
                    </div>
                  </section>

                  <Separator />

                  <section>
                    <SectionTitle>{t('usersUi.sheet.about')}</SectionTitle>
                    <div className="space-y-1.5">
                      <Label className="text-sm">{t('usersUi.sheet.description')}</Label>
                      <textarea
                        {...clinicForm.register('description')}
                        rows={4}
                        placeholder={t('usersUi.sheet.descriptionPh')}
                        className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      />
                    </div>
                  </section>

                  <Separator />

                  <section>
                    <SectionTitle>{t('usersUi.sheet.locationTitle')}</SectionTitle>
                    <p className="text-xs text-muted-foreground mb-3">
                      {t('usersUi.sheet.locationHint')}
                    </p>
                    <LocationPicker
                      value={locationValue}
                      onChange={({ lat, lng, address, city, country }) => {
                        clinicForm.setValue('latitude',  lat, { shouldDirty: true });
                        clinicForm.setValue('longitude', lng, { shouldDirty: true });
                        if (address) {
                          clinicForm.setValue('clinicAddress', address, {
                            shouldDirty: true,
                          });
                        }
                        if (city) {
                          clinicForm.setValue('city', city, { shouldDirty: true });
                        }
                        if (country) {
                          clinicForm.setValue('country', country, {
                            shouldDirty: true,
                          });
                        }
                      }}
                    />
                  </section>

                  {clinicError && (
                    <div ref={clinicErrorRef}>
                      <InlineError message={clinicError} onDismiss={() => setClinicError(null)} />
                    </div>
                  )}
                </div>
              </div>
              <TabFooter>
                <Button onClick={saveClinic} disabled={isSavingClinic}>
                  {isSavingClinic && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {isSavingClinic
                    ? t('usersUi.sheet.saving')
                    : hasClinic
                      ? t('usersUi.sheet.saveClinic')
                      : t('usersUi.sheet.createClinic')}
                </Button>
              </TabFooter>
            </TabsContent>
          )}

          {/* ── Schedule tab ────────────────────────────────────────────── */}
          {hasClinic && (
            <TabsContent value="schedule" className="flex-1 min-h-0 mt-0 flex flex-col">
              <div className="flex-1 min-h-0 overflow-y-auto">
                <div className="px-4 py-5 sm:px-6">
                  <SectionTitle>{t('usersUi.sheet.workingHours')}</SectionTitle>
                  <p className="text-xs text-muted-foreground mb-5">
                    {t('usersUi.sheet.workingHoursHint')}
                  </p>

                  {/*
                    4-column grid — fixed Day col + two flexible time cols + fixed toggle col.
                    At 1100px panel width with px-6 padding (48px total) the content area is
                    ~1052px. Day=190px, Toggle=52px, gap×3=~12px → 2 time cols share ≈808px
                    (~404px each). Plenty of space for HH:MM + the browser clock icon.
                  */}

                  {/* Header row */}
                  <div className="mb-1 hidden grid-cols-[190px_1fr_1fr_52px] gap-x-3 px-4 pb-2 md:grid">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {t('usersUi.sheet.day')}
                    </span>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {t('usersUi.sheet.opens')}
                    </span>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {t('usersUi.sheet.closes')}
                    </span>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-center">
                      {t('usersUi.sheet.open')}
                    </span>
                  </div>

                  {/* Day rows */}
                  <div className="space-y-2">
                    {schedule.map((day) => {
                      const meta   = DAYS.find((d) => d.key === day.dayOfWeek)!;
                      const isOpen = !day.isClosed;

                      return (
                        <div
                          key={day.dayOfWeek}
                          className={cn(
                            'grid grid-cols-[1fr_auto] items-center gap-3 md:grid-cols-[190px_1fr_1fr_52px] md:gap-x-3',
                            'rounded-lg border px-3 py-3 transition-colors sm:px-4',
                            isOpen
                              ? 'bg-background border-border'
                              : 'bg-muted/20 border-border/40',
                          )}
                        >
                          {/* Col 1 — day badge + name */}
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={cn(
                                'inline-flex h-7 w-7 shrink-0 select-none items-center justify-center rounded-lg',
                                'text-[11px] font-bold',
                                meta.isWeekend
                                  ? isOpen
                                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                                    : 'bg-muted text-muted-foreground/50'
                                  : isOpen
                                  ? 'bg-primary/10 text-primary'
                                  : 'bg-muted text-muted-foreground/50',
                              )}
                            >
                              {t(`usersUi.days.${meta.key}.short`)}
                            </span>
                            <div className="min-w-0">
                              <span
                                className={cn(
                                  'block text-sm font-medium truncate',
                                  isOpen ? 'text-foreground' : 'text-muted-foreground/60',
                                )}
                              >
                                {t(`usersUi.days.${meta.key}.label`)}
                              </span>
                              {meta.isWeekend && (
                                <span className="text-[10px] text-muted-foreground/40">
                                  {t('usersUi.sheet.weekend')}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Col 2 + 3 — time inputs OR "Rest day" spanning both */}
                          {isOpen ? (
                            <>
                              <div className="order-3 col-span-2 grid grid-cols-2 gap-2 md:order-none md:col-span-2">
                                <input
                                  type="time"
                                  aria-label={`${t(`usersUi.days.${meta.key}.label`)} - ${t('usersUi.sheet.opens')}`}
                                  value={day.openTime}
                                  onChange={(e) =>
                                    updateDay(day.dayOfWeek, { openTime: e.target.value })
                                  }
                                  className={cn(
                                    'w-full min-w-0 rounded-md border border-input bg-background',
                                    'px-2 py-2 text-sm font-mono text-foreground sm:px-3',
                                    'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1',
                                    'hover:border-ring/50 transition-colors cursor-pointer',
                                  )}
                                />
                                <input
                                  type="time"
                                  aria-label={`${t(`usersUi.days.${meta.key}.label`)} - ${t('usersUi.sheet.closes')}`}
                                  value={day.closeTime}
                                  onChange={(e) =>
                                    updateDay(day.dayOfWeek, { closeTime: e.target.value })
                                  }
                                  className={cn(
                                    'w-full min-w-0 rounded-md border border-input bg-background',
                                    'px-2 py-2 text-sm font-mono text-foreground sm:px-3',
                                    'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1',
                                    'hover:border-ring/50 transition-colors cursor-pointer',
                                  )}
                                />
                              </div>
                            </>
                          ) : (
                            <div className="order-3 col-span-2 flex items-center pl-1 md:order-none">
                              <span className="text-sm text-muted-foreground/50 font-medium italic">
                                {t('usersUi.sheet.restDay')}
                              </span>
                            </div>
                          )}

                          {/* Col 4 — toggle */}
                          <div className="order-2 flex items-center justify-center md:order-none">
                            <Switch
                              checked={isOpen}
                              aria-label={`${t(`usersUi.days.${meta.key}.label`)} - ${t('usersUi.sheet.open')}`}
                              onCheckedChange={(v) =>
                                updateDay(day.dayOfWeek, { isClosed: !v })
                              }
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {scheduleError && (
                    <div ref={scheduleErrorRef} className="mt-4">
                      <InlineError
                        message={scheduleError}
                        onDismiss={() => setScheduleError(null)}
                      />
                    </div>
                  )}
                </div>
              </div>

              <TabFooter>
                <Button onClick={saveSchedule} disabled={isSavingSchedule}>
                  {isSavingSchedule && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {isSavingSchedule
                    ? t('usersUi.sheet.saving')
                    : t('usersUi.sheet.saveSchedule')}
                </Button>
              </TabFooter>
            </TabsContent>
          )}
        </Tabs>

        {/* Confirm step before a new temporary password: it locks the
            technician out of her current one at once. */}
        <AlertDialog
          open={issueConfirmOpen}
          onOpenChange={(next) => {
            if (!issueTemporaryPassword.isPending) setIssueConfirmOpen(next);
          }}
        >
          <AlertDialogContent
            onCloseAutoFocus={(event) => {
              // The button that opened it gave way to the password panel:
              // hand the focus to the password instead of losing it.
              const input = issuedPasswordInputRef.current;
              if (input) {
                event.preventDefault();
                input.focus();
              }
            }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle>{t('usersDesk.access.confirmTitle')}</AlertDialogTitle>
              <AlertDialogDescription>
                {t('usersDesk.access.confirmDesc', { name: user?.fullName ?? '' })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={issueTemporaryPassword.isPending}>
                {t('common.cancel')}
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={issueTemporaryPassword.isPending}
                onClick={(event) => {
                  // Keep the dialog until the answer is in (Radix closes on click).
                  event.preventDefault();
                  void runIssueTemporaryPassword();
                }}
              >
                {issueTemporaryPassword.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                {issueTemporaryPassword.isPending
                  ? t('usersDesk.access.issuing')
                  : t('usersDesk.access.confirm')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  );
}

// ─── Layout helpers ───────────────────────────────────────────────────────────

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </h3>
  );
}

function Field({
  label,
  icon,
  hint,
  error,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="flex items-center gap-1.5 text-sm">
        {icon}
        {label}
      </Label>
      {children}
      {hint  && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}

/**
 * The practitioner's professional-order registration number in the admin
 * clinic form (spec §6): optional and private like the matricule fiscal
 * (the practitioner and the Oralign team only, never the public
 * directory), not printed. Same bounds as the doctor's own forms.
 */
function AdminRegistrationNumberField({
  registration,
  error,
}: {
  registration: UseFormRegisterReturn;
  error?: string;
}) {
  const { t } = useT();
  const id = 'admin-registration-number';
  const describedBy = `${id}-description`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm">
        {t('doctorIdentity.registrationNumber.label')}{' '}
        <span className="font-normal text-muted-foreground">
          {t('doctorIdentity.registrationNumber.optional')}
        </span>
      </Label>
      <Input
        id={id}
        autoComplete="off"
        spellCheck={false}
        placeholder={t('doctorIdentity.registrationNumber.placeholder')}
        aria-invalid={!!error}
        aria-describedby={describedBy}
        {...registration}
      />
      {error ? (
        <p id={describedBy} className="text-xs text-red-500" role="alert">
          {error}
        </p>
      ) : (
        <p id={describedBy} className="text-xs text-muted-foreground">
          {t('doctorIdentity.registrationNumber.adminHelp')}
        </p>
      )}
    </div>
  );
}

function TabFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 justify-end border-t bg-muted/30 px-4 py-3 [&>button]:w-full sm:px-6 sm:[&>button]:w-auto">
      {children}
    </div>
  );
}

function InlineError({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  const { t } = useT();
  return (
    <Alert variant="destructive" className="py-3">
      <AlertCircle className="h-4 w-4" />
      <AlertDescription className="flex items-center justify-between gap-3">
        <span>{message}</span>
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 text-xs underline underline-offset-2 opacity-70 hover:opacity-100"
        >
          {t('usersUi.sheet.dismiss')}
        </button>
      </AlertDescription>
    </Alert>
  );
}
