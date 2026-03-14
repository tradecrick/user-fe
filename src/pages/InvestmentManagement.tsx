import { useParams, useNavigate } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft,
  Calendar,
  TrendingUp,
  Clock,
  AlertCircle,
  CheckCircle,
  Wallet,
  CalendarDays,
  Info,
  ChevronLeft,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { format, differenceInCalendarDays } from "date-fns";
import {
  useGetInvestmentQuery,
  useCloseInvestmentMutation,
} from "@/API/investmentApi";
import EmptyCard from "@/components/ui/EmptyCard";
import { toast } from "@/hooks/use-toast";

/** Helpers **/

const normalizeStatus = (raw?: string) => {
  const s = String(raw || "").toLowerCase();
  if (s === "archived" || s === "archive") return "closed";
  return s;
};

const normalizeId = (id: unknown): number | undefined => {
  if (id === undefined || id === null) return undefined;
  if (typeof id === "number" && Number.isFinite(id)) return id;
  if (typeof id === "string" && id.trim() !== "") {
    const n = Number(id);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
};

const normalizeForUI = (raw: any) => {
  if (!raw) return undefined;
  const id = normalizeId(raw.id) ?? 0;
  const amount = Number(raw.amount ?? 0) || 0;
  const thisMonthsReturns =
    Number(
      String(raw.thisMonthsReturns ?? raw.returns ?? "0").replace(/,/g, "")
    ) || 0;
  const name = raw.name ?? raw.planName ?? `Investment #${id}`;
  const status = (raw.status ?? raw.investmentStatus ?? "")
    .toString()
    .toLowerCase();
  const createdAt = raw.createdAt ? new Date(raw.createdAt) : new Date();
  const updatedAt = raw.updatedAt ? new Date(raw.updatedAt) : createdAt;
  const startDate = raw.startDate ? new Date(raw.startDate) : createdAt;

  return {
    id,
    name,
    amount,
    status,
    createdAt,
    thisMonthsReturns,
    updatedAt,
    startDate,
    userId: normalizeId(raw.userId) ?? 0,

    referralInvestmentType: raw.referralInvestmentType as
      | "ReferralOnePercent"
      | "ReferralThreeMonths"
      | undefined,
    referralCode:
      (raw as any).referralCode ?? raw.referredBy?.Referral?.code ?? undefined,
  } as const;
};

const firstOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const firstOfNextMonth = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth() + 1, 1);
const lastOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0);

const computeMonthlyCycle = (startDateCandidate?: Date) => {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );
  const startOfTomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1
  );

  const startOfThisMonth = firstOfMonth(now);
  const firstOfNext = firstOfNextMonth(now);

  let parsedStart: Date | null = null;
  if (
    startDateCandidate instanceof Date &&
    !Number.isNaN(startDateCandidate.getTime())
  ) {
    parsedStart = new Date(
      startDateCandidate.getFullYear(),
      startDateCandidate.getMonth(),
      startDateCandidate.getDate()
    );
  }

  let startOfCycle: Date;
  let maturityDate: Date;

  if (
    parsedStart &&
    parsedStart.getFullYear() === now.getFullYear() &&
    parsedStart.getMonth() === now.getMonth()
  ) {
    startOfCycle = parsedStart;
    maturityDate = firstOfNextMonth(startOfCycle);
  } else {
    startOfCycle = startOfThisMonth;
    maturityDate = firstOfNext;
  }

  let totalDays = differenceInCalendarDays(maturityDate, startOfCycle);
  if (totalDays <= 0) totalDays = 1;

  let daysCompleted = differenceInCalendarDays(
    startOfToday < maturityDate ? startOfToday : maturityDate,
    startOfCycle
  );
  if (daysCompleted < 0) daysCompleted = 0;
  if (daysCompleted > totalDays) daysCompleted = totalDays;

  let daysRemaining = differenceInCalendarDays(maturityDate, startOfToday);
  if (daysRemaining < 0) daysRemaining = 0;

  const daysInThisMonth = lastOfMonth(now).getDate();

  const progressPct = (daysCompleted / totalDays) * 100;

  return {
    startOfCycle,
    maturityDate,
    daysInThisMonth,
    daysCompleted,
    daysRemaining,
    totalDays,
    progressPct: Math.max(0, Math.min(100, progressPct)),
    progressRounded: Math.round(Math.max(0, Math.min(100, progressPct))),

    // close button 1-months
    isFirstOfMonthToday: now.getDate() === 1,
  };
};

const computeReferralThreeMonthCycle = (startDateCandidate?: Date) => {
  const now = new Date();

  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  let startOfCycle: Date;
  if (
    startDateCandidate instanceof Date &&
    !Number.isNaN(startDateCandidate.getTime())
  ) {
    startOfCycle = new Date(
      startDateCandidate.getFullYear(),
      startDateCandidate.getMonth(),
      startDateCandidate.getDate()
    );
  } else {
    startOfCycle = startOfToday;
  }

  const firstMaturityDate = new Date(
    startOfCycle.getFullYear(),
    startOfCycle.getMonth() + 3,
    1
  );

  const monthsBetween = (from: Date, to: Date) =>
    (to.getFullYear() - from.getFullYear()) * 12 +
    (to.getMonth() - from.getMonth());

  const monthsSinceFirstMaturity = monthsBetween(
    firstMaturityDate,
    startOfToday
  );

  let nextClosingDate = firstMaturityDate;
  if (monthsSinceFirstMaturity > 0) {
    const steps = Math.ceil(monthsSinceFirstMaturity / 3);
    nextClosingDate = new Date(
      firstMaturityDate.getFullYear(),
      firstMaturityDate.getMonth() + steps * 3,
      1
    );
  }

  let totalDays = differenceInCalendarDays(nextClosingDate, startOfCycle);
  if (totalDays <= 0) totalDays = 1;

  let daysCompleted = differenceInCalendarDays(
    startOfToday < nextClosingDate ? startOfToday : nextClosingDate,
    startOfCycle
  );
  if (daysCompleted < 0) daysCompleted = 0;
  if (daysCompleted > totalDays) daysCompleted = totalDays;

  let daysRemaining = differenceInCalendarDays(nextClosingDate, startOfToday);
  if (daysRemaining < 0) daysRemaining = 0;

  const progressPct = (daysCompleted / totalDays) * 100;

  // closing date 3 months
  const isFirstOfMonthToday = now.getDate() === 1;

  const isClosingWindowOpen =
    isFirstOfMonthToday && startOfToday.getTime() === nextClosingDate.getTime();

  return {
    startOfCycle,
    maturityDate: nextClosingDate,
    firstMaturityDate,
    daysInThisMonth: lastOfMonth(now).getDate(),
    daysCompleted,
    daysRemaining,
    totalDays,
    progressPct: Math.max(0, Math.min(100, progressPct)),
    progressRounded: Math.round(Math.max(0, Math.min(100, progressPct))),
    isFirstOfMonthToday,
    isClosingWindowOpen,
  };
};

export default function InvestmentManagement(): JSX.Element {
  const { id } = useParams();
  const navigate = useNavigate();

  const idNumber = normalizeId(id);
  const isIdProvided = id !== undefined;
  const isIdValid = idNumber !== undefined && idNumber > 0;

  const {
    data: remoteInvestmentRaw,
    isLoading: isLoadingInvestment,
    isError,
    refetch,
  } = useGetInvestmentQuery(idNumber, { skip: !isIdValid });

  const [closeInvestmentApi, { isLoading: isClosingApi }] =
    useCloseInvestmentMutation();

  const remoteNormalized = remoteInvestmentRaw
    ? normalizeForUI(remoteInvestmentRaw)
    : undefined;

  const uiInvestment = isIdProvided ? remoteNormalized : undefined;

  if (isIdProvided && isIdValid && isLoadingInvestment) {
    return (
      <div className="min-h-screen p-4 flex items-center justify-center bg-gradient-to-br from-background via-background to-muted/30">
        <div className="w-full max-w-4xl space-y-6">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-10 h-10 rounded-full bg-muted/40 animate-pulse" />
            <div className="w-56 h-6 bg-muted/40 rounded animate-pulse" />
          </div>
          <div className="rounded-2xl shadow-lg p-4 sm:p-6 bg-card/80 animate-pulse">
            <div className="h-6 w-1/3 bg-muted/40 rounded mb-4" />
            <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 mb-6">
              <div className="h-20 rounded-lg bg-muted/40" />
              <div className="h-20 rounded-lg bg-muted/40" />
              <div className="h-20 rounded-lg bg-muted/40" />
            </div>
            <div className="h-36 rounded-lg bg-muted/40 mb-6" />
            <div className="h-48 rounded-lg bg-muted/40" />
          </div>
        </div>
      </div>
    );
  }

  if (!isLoadingInvestment && isError) {
    return (
      <div className="min-h-screen p-4 flex items-center justify-center bg-gradient-to-br from-background via-background to-muted/30">
        <div className="w-full max-w-md">
          <div className="space-y-4 text-center">
            <EmptyCard
              title="Unable to load investment"
              message="There was a problem loading investment details. Try refreshing."
            />
            <Button
              variant="default"
              onClick={() => refetch()}
              className="w-full sm:w-auto"
            >
              Refresh
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (isIdProvided && !isIdValid) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-muted/30 p-4">
        <Card className="w-full max-w-md shadow-lg border-0 bg-card/80 backdrop-blur-sm">
          <CardContent className="p-6 sm:p-8 text-center">
            <AlertCircle className="mx-auto mb-4 h-10 w-10 sm:h-12 sm:w-12 text-destructive" />
            <h2 className="text-lg sm:text-xl font-semibold mb-2">
              Invalid Investment ID
            </h2>
            <p className="text-muted-foreground mb-6 text-sm sm:text-base">
              The provided investment id is invalid.
            </p>
            <Button onClick={() => navigate("/")} className="w-full">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isIdProvided && !uiInvestment) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/30 flex items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-lg border-0 bg-card/80 backdrop-blur-sm">
          <CardContent className="p-6 sm:p-8 text-center">
            <AlertCircle className="mx-auto mb-4 h-10 w-10 sm:h-12 sm:w-12 text-destructive" />
            <h2 className="text-lg sm:text-xl font-semibold mb-2">
              Investment Not Found
            </h2>
            <p className="text-muted-foreground mb-6 text-sm sm:text-base">
              The requested investment could not be found.
            </p>
            <Button onClick={() => navigate("/")} className="w-full">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isIdProvided) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-muted/30 p-4">
        <Card className="w-full max-w-md shadow-lg border-0 bg-card/80 backdrop-blur-sm">
          <CardContent className="p-6 sm:p-8 text-center">
            <h2 className="text-lg sm:text-xl font-semibold mb-2">
              No Investment Selected
            </h2>
            <p className="text-muted-foreground mb-6 text-sm sm:text-base">
              Please select an investment from the dashboard.
            </p>
            <Button onClick={() => navigate("/")} className="w-full">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const investment = uiInvestment as ReturnType<typeof normalizeForUI>;
  const isReferralThreeMonths =
    String((uiInvestment as any)?.referralInvestmentType) ===
    "ReferralThreeMonths";

  const cycle = isReferralThreeMonths
    ? computeReferralThreeMonthCycle(investment.startDate)
    : computeMonthlyCycle(investment.startDate);

  const daysCompleted = cycle.daysCompleted;
  const daysRemaining = cycle.daysRemaining;
  const progressPct = cycle.progressPct;
  const progressRounded = cycle.progressRounded;
  const maturityDate = cycle.maturityDate;
  const isFirstOfMonthToday = cycle.isFirstOfMonthToday;

  const getStatusBadge = (status?: string) => {
    const s = normalizeStatus(status);
    const variants: Record<string, string> = {
      active: "bg-success/10 text-success border-success/20",
      closed: "bg-red-100 text-red-700 border-red-300",
      paused: "bg-yellow-100 text-yellow-700 border-yellow-300",
      mature: "bg-purple-500/10 text-purple-600 border-purple-500/20",
      completed: "bg-muted text-muted-foreground border-border",
      pending: "bg-warning/10 text-warning border-warning/20",
    };
    return variants[s] ?? "bg-muted text-muted-foreground border-border";
  };

  const getStatusLabel = (status?: string) =>
    normalizeStatus(status).toUpperCase();

  const isClosed = normalizeStatus(investment.status) === "closed";

  const handleClose = async () => {
    if (isClosed) {
      toast({ title: "This investment is already closed." });
      return;
    }

    if (!isFirstOfMonthToday) {
      toast({
        title: "You can close an investment only on the 1st of each month.",
        variant: "destructive",
      });
      return;
    }

    const invIdNum = normalizeId(investment.id);
    if (!invIdNum) {
      toast({
        title: "Invalid investment,Please Contact Support",
        variant: "destructive",
      });
      return;
    }

    const t = toast({
      title: "Closing investment...",
      description: "Please wait",
      duration: 600000,
    });

    try {
      const res: any = await closeInvestmentApi(invIdNum).unwrap();

      const serverMsg =
        res?.message ??
        res?.data?.message ??
        res?.msg ??
        res?.statusMessage ??
        "";

      const processDateRaw = res?.processDate ?? res?.data?.processDate;
      const etaDays = Number(res?.etaDays ?? res?.data?.etaDays ?? 15) || 15;

      let extraDatePart = "";
      try {
        if (processDateRaw) {
          const d = new Date(processDateRaw);
          if (!Number.isNaN(d.getTime())) {
            extraDatePart = ` (by ${format(d, "MMM dd, yyyy")})`;
          }
        }
      } catch {}

      const fallbackMsg = `Investment closed successfully. Principal will be available in ${etaDays} days${extraDatePart}.`;

      t.update({
        title: serverMsg || fallbackMsg,
        description: undefined,
        duration: 3000,
        id: "",
      });

      navigate("/");
    } catch (err: any) {
      const msg =
        err?.data?.message ?? err?.message ?? "Failed to close investment";
      t.update({
        title: String(msg),
        variant: "destructive",
        duration: 5000,
        id: "",
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/30 p-3 sm:p-4 md:p-6">
      <div className="mx-auto max-w-4xl space-y-4 sm:space-y-6">
        <div className="flex items-center gap-3 sm:gap-4 mb-6 sm:mb-8">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate("/")}
            className="shrink-0 h-9 w-9 sm:h-10 sm:w-10"
          >
            <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
          <div className="flex-1 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight truncate">
                  Investment Details
                </h1>
                <p className="text-muted-foreground text-sm sm:text-base truncate">
                  Manage your investment portfolio
                </p>
              </div>
            </div>
          </div>
        </div>

        <Card className="shadow-lg border-0 bg-card/80 backdrop-blur-sm">
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 ">
            <Badge
              className={cn(
                "border text-xs font-medium px-2 py-1",
                getStatusBadge(investment.status)
              )}
            >
              {getStatusLabel(investment.status)}
            </Badge>
          </div>

          <div className="relative z-10 p-4 sm:p-5 md:p-6 space-y-4 sm:space-y-6">
            <div className="text-center space-y-2 ">
              <div className="space-y-2">
                <h3 className="text-lg sm:text-xl md:text-2xl font-bold text-foreground leading-tight truncate px-4">
                  {investment.name}
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3 md:gap-4">
              <div className="text-center space-y-1 sm:space-y-2 p-2 sm:p-3 rounded-lg border border-border/20 bg-card/50">
                <p className="text-[10px] text-sm font-semibold text-muted-foreground uppercase tracking-wide truncate">
                  ROI
                </p>
                <p className="text-base sm:text-lg md:text-xl font-bold text-success">
                  +5%
                </p>
                <p className="text-[10px] text-sm text-muted-foreground">
                  Monthly
                </p>
              </div>
              <div className="text-center space-y-1 sm:space-y-2 p-2 sm:p-3 rounded-lg border border-border/20 bg-card/50">
                <p className="text-[10px] text-sm font-semibold text-muted-foreground uppercase tracking-wide truncate">
                  Invested
                </p>
                <p className="text-base sm:text-lg md:text-xl font-bold text-foreground truncate">
                  ${investment.amount.toLocaleString()}
                </p>
                <p className="text-[10px] text-sm text-muted-foreground">
                  Principal
                </p>
              </div>
              <div className="text-center space-y-1 sm:space-y-2 p-2 sm:p-3 rounded-lg border border-border/20 bg-card/50">
                <p className="text-[10px] text-smfont-semibold text-muted-foreground uppercase tracking-wide truncate">
                  Days Left
                </p>
                <p className="text-base sm:text-lg md:text-xl font-bold text-warning">
                  {daysRemaining}
                </p>
                <p className="text-[10px] text-sm text-muted-foreground">
                  Till Next Maturity
                </p>
              </div>
            </div>

            <div className="p-3 sm:p-4 bg-gradient-to-r from-success/5 via-success/10 to-success/5 rounded-xl border border-success/20">
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                <div className="text-center space-y-1 sm:space-y-2">
                  <div className="flex items-center justify-center gap-1 sm:gap-2 mb-1">
                    <TrendingUp className="h-3 w-3 sm:h-4 sm:w-4 text-success" />
                    <p className="text-[10px] text-sm font-semibold text-muted-foreground uppercase tracking-wide truncate">
                      Returns Earned
                    </p>
                  </div>
                  <p className="text-base sm:text-lg md:text-xl font-bold text-success truncate">
                    ${investment.thisMonthsReturns.toLocaleString()}
                  </p>
                  <p className="text-[10px] text-sm text-muted-foreground truncate">
                    Till now in a month
                  </p>
                </div>

                <div className="text-center space-y-1 sm:space-y-2">
                  <div className="flex items-center justify-center gap-1 sm:gap-2 mb-1">
                    <Calendar className="h-3 w-3 sm:h-4 sm:w-4 text-foreground" />
                    <p className="text-[10px] text-sm font-semibold text-muted-foreground uppercase tracking-wide truncate">
                      MATURITY DATE
                    </p>
                  </div>
                  <p className="text-base sm:text-lg md:text-xl font-bold text-foreground truncate">
                    {format(maturityDate, "MMM dd, yyyy")}
                  </p>
                  <p className="text-[10px] text-sm text-muted-foreground truncate">
                    Return available
                  </p>
                </div>

                {investment.referralCode ? (
                  <div className="text-center space-y-1 sm:space-y-2">
                    <div className="flex items-center justify-center gap-1 sm:gap-2 mb-1">
                      <Info className="h-3 w-3 sm:h-4 sm:w-4 text-foreground" />
                      <p className="text-[10px] text-sm font-semibold text-muted-foreground uppercase tracking-wide truncate">
                        Referral Code
                      </p>
                    </div>
                    <p className="text-base sm:text-lg md:text-xl font-bold text-foreground truncate">
                      {investment.referralCode}
                    </p>
                    <p className="text-[10px] text-sm text-muted-foreground truncate">
                      Used for referral rewards
                    </p>
                  </div>
                ) : (
                  <div className="hidden lg:block"></div>
                )}
              </div>
            </div>

            <Separator className="my-4 sm:my-6" />

            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h3 className="text-base sm:text-lg font-semibold">
                  Investment Progress
                </h3>
                <div className="text-sm text-muted-foreground sm:text-left">
                  {daysRemaining} day{daysRemaining === 1 ? "" : "s"} until next
                  maturity & return
                </div>
              </div>

              <div className="grid grid-cols-2 xs:grid-cols-2 gap-3 sm:gap-4">
                <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 sm:p-4 space-y-1 sm:space-y-2">
                  <div className="flex items-center gap-1 sm:gap-2">
                    <CheckCircle className="h-3 w-3 sm:h-4 sm:w-4 text-blue-600" />
                    <span className="text-xs sm:text-sm font-medium text-blue-700 uppercase tracking-wide truncate">
                      Days Completed
                    </span>
                  </div>
                  <p className="text-xl sm:text-2xl md:text-3xl font-bold text-blue-600">
                    {daysCompleted}
                  </p>
                  <p className="text-xs text-blue-600/80">this cycle</p>
                </div>

                <div className="bg-orange-500/10 border border-orange-500/20 rounded-lg p-3 sm:p-4 space-y-1 sm:space-y-2">
                  <div className="flex items-center gap-1 sm:gap-2">
                    <Clock className="h-3 w-3 sm:h-4 sm:w-4 text-orange-600" />
                    <span className="text-xs sm:text-sm font-medium text-orange-700 uppercase tracking-wide truncate">
                      Days Left
                    </span>
                  </div>
                  <p className="text-xl sm:text-2xl md:text-3xl font-bold text-orange-600">
                    {daysRemaining}
                  </p>
                  <p className="text-xs text-orange-600/80">
                    until next maturity
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="relative">
                  <Progress
                    value={Math.round(progressPct)}
                    className="h-2 sm:h-3"
                  />
                </div>

                <div className="grid grid-cols-1 xs:grid-cols-2 gap-3 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">
                      Days completed:
                    </span>
                    <span className="font-medium text-foreground text-sm">
                      {daysCompleted}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">
                      Days remaining:
                    </span>
                    <span className="font-medium text-warning text-sm">
                      {daysRemaining}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-border/30">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-primary rounded-full" />
                    <span className="text-xs text-muted-foreground">
                      Completed: {progressRounded}%
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-muted/50 rounded-full border border-border" />
                    <span className="text-xs text-muted-foreground">
                      Remaining: {100 - progressRounded}%
                    </span>
                  </div>
                </div>

                {isFirstOfMonthToday && !isClosed && (
                  <div className="flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/20 rounded-lg">
                    <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-green-600 flex-shrink-0" />
                    <span className="text-sm font-medium text-green-700 text-left">
                      Investment matured today! Monthly return processed.
                    </span>
                  </div>
                )}
              </div>

              <Separator className="my-4 sm:my-6" />

              <div className="grid grid-cols-2 sm:grid-cols-2 gap-4 sm:gap-6">
                <div className="space-y-2 text-center">
                  <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    <span>Investment Date</span>
                  </div>
                  <p className="font-medium text-sm sm:text-base">
                    {new Date(investment.startDate).toLocaleDateString(
                      "en-US",
                      {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      }
                    )}
                  </p>
                </div>

                <div className="space-y-2 text-center">
                  <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <CalendarDays className="h-4 w-4" />
                    <span>Next Maturity Date</span>
                  </div>
                  <p className="font-medium text-sm sm:text-base">
                    {maturityDate.toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                </div>
              </div>

              <Separator className="my-4 sm:my-6" />
              <div className="space-y-4">
                <h3 className="text-base sm:text-lg font-semibold">
                  Investment Actions
                </h3>

                {isClosed ? (
                  <div className="p-3 sm:p-4 bg-muted/50 rounded-lg space-y-2 border border-border/40">
                    <div className="flex items-center gap-2">
                      <Info className="h-4 w-4 sm:h-5 sm:w-5 text-foreground" />
                      <h4 className="font-semibold text-sm sm:text-base">
                        Investment Already Closed
                      </h4>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      This investment has already been closed
                      {investment.updatedAt
                        ? ` (on ${format(
                            new Date(investment.updatedAt),
                            "MMM dd, yyyy"
                          )}).`
                        : "."}{" "}
                    </p>
                  </div>
                ) : isFirstOfMonthToday ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/20 rounded-lg">
                      <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-green-600 flex-shrink-0" />
                      <span className="text-sm font-medium text-green-700 text-left">
                        Withdrawal window is open today (1st of the month)
                      </span>
                    </div>

                    <div className="p-3 sm:p-4 bg-muted/50 rounded-lg space-y-3">
                      <h4 className="font-semibold text-sm sm:text-base">
                        Close Investment
                      </h4>
                      <p className="text-sm  text-muted-foreground">
                        Your principal amount of{" "}
                        <strong>${investment.amount.toLocaleString()}</strong>{" "}
                        will be processed and transferred to your main wallet
                        within 15 business days.
                      </p>
                      <Button
                        onClick={handleClose}
                        className="w-full py-3 sm:py-6 text-sm sm:text-base"
                        disabled={isClosingApi}
                        size="lg"
                      >
                        <Wallet className="mr-2 h-4 w-4 sm:h-5 sm:w-5" />
                        {isClosingApi
                          ? "Processing..."
                          : "Close Investment & Request Principal"}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 sm:p-4 bg-orange-500/10 border border-orange-500/20 rounded-lg space-y-3">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 sm:h-5 sm:w-5 text-orange-600 flex-shrink-0" />
                      <h4 className="font-semibold text-orange-700 text-sm sm:text-base">
                        Withdrawal Window Closed
                      </h4>
                    </div>
                    <p className="text-sm text-orange-600">
                      Investments can only be closed on the 1st of each month.
                    </p>
                    <p className="text-sm font-medium text-orange-700">
                      Next withdrawal date:{" "}
                      {maturityDate.toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
