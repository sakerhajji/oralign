import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * The billing settings page while it loads — the route's loading.tsx (no
 * header text yet) and the form waiting for its data (real header passed
 * in) render this same shape, so nothing jumps between the two and no
 * default value ever flashes before the saved ones.
 */
export function CompanyBillingSettingsSkeleton({ header }: { header?: ReactNode }) {
  return (
    <div className="@container/main flex flex-1 flex-col gap-4 p-4 lg:p-6" aria-busy="true">
      {header ?? (
        <header>
          <Skeleton className="h-7 w-56 sm:h-8" />
          <Skeleton className="mt-1 h-5 w-full max-w-md" />
        </header>
      )}

      {/* The form's layout: one column on a phone in the form's DOM order,
          from 64 rem of main width two contiguous stacks (A: gift, TVA et
          tarifs, company, legal; B: numbering, retenue, inactivity,
          reminders), so the loaded page lands on the same two columns. */}
      <div className="grid grid-cols-1 items-start gap-4 @5xl/main:grid-cols-2 @5xl/main:gap-6">
        <div className="flex min-w-0 flex-col gap-4 @5xl/main:gap-6">
          {/* Oralign gift card */}
          <Card>
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 flex-1 gap-3">
                <Skeleton className="size-9 shrink-0 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-4 w-full max-w-xl" />
                  <Skeleton className="h-3 w-2/3 max-w-md" />
                </div>
              </div>
              <Skeleton className="h-5 w-40 shrink-0" />
            </CardContent>
          </Card>

          {/* TVA et tarifs card: rate and stamp, the CBCT switch, the 7
              tariffs, the loyalty switch */}
          <Card>
            <CardHeader>
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-3 w-full max-w-lg" />
            </CardHeader>
            <CardContent className="@container space-y-5">
              <div className="grid gap-4 @md:grid-cols-2">
                <FieldSkeleton />
                <FieldSkeleton />
              </div>
              <div className="space-y-4 border-t pt-4">
                <Skeleton className="h-11 w-full" />
                <div className="grid gap-4 @md:grid-cols-2">
                  {Array.from({ length: 7 }, (_, i) => (
                    <FieldSkeleton key={i} />
                  ))}
                </div>
              </div>
              <div className="border-t pt-4">
                <Skeleton className="h-11 w-full" />
              </div>
            </CardContent>
          </Card>

          {/* Company card */}
          <Card>
            <CardHeader>
              <Skeleton className="h-5 w-32" />
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <Skeleton className="h-20 w-32" />
                <Skeleton className="h-8 w-36" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {Array.from({ length: 4 }, (_, i) => (
                  <FieldSkeleton key={i} />
                ))}
                <FieldSkeleton wide />
                <FieldSkeleton />
                <FieldSkeleton />
              </div>
            </CardContent>
          </Card>

          {/* Legal identity card */}
          <Card>
            <CardHeader>
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-3 w-full max-w-lg" />
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 6 }, (_, i) => (
                <FieldSkeleton key={i} />
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-4 @5xl/main:gap-6">
          {/* Quote numbering card: the form's grid (one row when wide). */}
          <Card className="@container">
            <CardHeader>
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3 w-full max-w-md" />
            </CardHeader>
            <CardContent className="grid gap-4 @md:grid-cols-2 @xl:grid-cols-3">
              {Array.from({ length: 3 }, (_, i) => (
                <FieldSkeleton key={i} />
              ))}
            </CardContent>
          </Card>

          {/* Retenue à la source card */}
          <Card>
            <CardHeader>
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-3 w-full max-w-lg" />
            </CardHeader>
            <CardContent className="space-y-4">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-11 w-full" />
              <div className="grid gap-4 sm:grid-cols-2">
                <FieldSkeleton />
                <FieldSkeleton />
              </div>
            </CardContent>
          </Card>

          {/* Inactivity rule and draft reminders cards */}
          {Array.from({ length: 2 }, (_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-3 w-full max-w-md" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-11 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

function FieldSkeleton({ wide }: { wide?: boolean }) {
  return (
    <div className={wide ? 'space-y-1.5 sm:col-span-2' : 'space-y-1.5'}>
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-8 w-full" />
    </div>
  );
}
