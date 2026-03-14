import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Plus,
  TrendingUp,
  DollarSign,
  Target,
  Activity,
  Calendar,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import NotificationBanner from "@/components/NotificationBanner";
import { useNavigate } from "react-router-dom";
import { format, differenceInCalendarDays } from "date-fns";
import QuestionnaireModal from "@/components/QuestionnaireModal";
import { useEffect, useMemo, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from "@/components/ui/pagination";
import {
  useGetAllInvestmentsQuery,
  useGetInvestmentPortfolioQuery,
} from "@/API/investmentApi";
import {
  useIsAnsweredQuery,
  useSaveAnswersMutation,
} from "@/API/onbording.api";

const normalizeStatus = (raw?: string) => {
  const s = String(raw || "").toLowerCase();
  if (s === "archived" || s === "archive") return "closed";
  return s;
};

const firstOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const firstOfNextMonth = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth() + 1, 1);
const lastOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0);

const computeMonthlyCycle = (referenceDate?: string | Date) => {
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
  if (referenceDate) {
    const parsed = new Date(referenceDate);
    if (!Number.isNaN(parsed.getTime())) {
      parsedStart = new Date(
        parsed.getFullYear(),
        parsed.getMonth(),
        parsed.getDate()
      );
    }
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

  let daysInThisMonth = lastOfMonth(now).getDate();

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

  const progressPct = (daysCompleted / totalDays) * 100;

  return {
    startDate: startOfCycle,
    maturityDate,
    daysInThisMonth,
    daysCompleted,
    daysRemaining,
    totalDays,
    progress: Math.round(Math.max(0, Math.min(100, progressPct))),
    isFirstOfMonthToday: now.getDate() === 1,
  };
};

// 3-month referral cycle
const computeReferralThreeMonthCycle = (referenceDate?: string | Date) => {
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

  let startOfCycle: Date;
  if (referenceDate) {
    const parsed = new Date(referenceDate);
    if (!Number.isNaN(parsed.getTime())) {
      startOfCycle = new Date(
        parsed.getFullYear(),
        parsed.getMonth(),
        parsed.getDate()
      );
    } else {
      startOfCycle = now;
    }
  } else {
    startOfCycle = now;
  }

  const maturityDate = new Date(
    startOfCycle.getFullYear(),
    startOfCycle.getMonth() + 3,
    1
  );

  const daysInThisMonth = lastOfMonth(now).getDate();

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

  const progressPct = (daysCompleted / totalDays) * 100;

  return {
    startDate: startOfCycle,
    maturityDate,
    daysInThisMonth,
    daysCompleted,
    daysRemaining,
    totalDays,
    progress: Math.round(Math.max(0, Math.min(100, progressPct))),
    isFirstOfMonthToday: now.getDate() === 1,
  };
};

const parseNumber = (v: unknown): number | undefined => {
  if (v === undefined || v === null) return undefined;
  if (typeof v === "number") {
    return Number.isFinite(v) ? v : undefined;
  }
  if (typeof v === "string") {
    const cleaned = v.replace(/[^\d.-]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
};

const parseAmountRobust = (v: unknown): number => {
  const p = parseNumber(v);
  if (typeof p === "number") return p;
  try {
    const s = String(v ?? "");
    const cleaned = s.replace(/[^\d.-]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
};

export default function Dashboard() {
  const navigate = useNavigate();

  const LOCAL_KEY_BASE = "questionnaireCompleted";
  const buildLocalKey = (userId?: string | number) =>
    userId ? `${LOCAL_KEY_BASE}:user_${userId}` : LOCAL_KEY_BASE;
  const userSpecificLocalKey = buildLocalKey(undefined);

  const [localStored, setLocalStored] = useState<string | null>(() => {
    try {
      return typeof window !== "undefined"
        ? localStorage.getItem(userSpecificLocalKey)
        : null;
    } catch {
      return null;
    }
  });

  const [showQuestionnaireModal, setShowQuestionnaireModal] =
    useState<boolean>(false);
  const [isDeciding, setIsDeciding] = useState<boolean>(
    () => localStored === null
  );

  const {
    data: isAnsweredData,
    isLoading: isAnsweredLoading,
    refetch: refetchIsAnswered,
    isFetching: isAnsweredFetching,
  } = useIsAnsweredQuery(undefined, { refetchOnMountOrArgChange: true });

  const [saveAnswersMutation] = useSaveAnswersMutation();
  const SAFE_TIMEOUT_MS = 4000;

  useEffect(() => {
    if (!isDeciding) return;

    if (localStored === "false") {
      setShowQuestionnaireModal(true);
      setIsDeciding(false);
      return;
    }
    if (localStored === "true") {
      setShowQuestionnaireModal(false);
      setIsDeciding(false);
      return;
    }

    let didFallback = false;
    const timeout = window.setTimeout(() => {
      try {
        localStorage.setItem(userSpecificLocalKey, "true");
      } catch {
        // ignore
      }
      setLocalStored("true");
      setShowQuestionnaireModal(false);
      setIsDeciding(false);
      didFallback = true;
    }, SAFE_TIMEOUT_MS);

    if (!isAnsweredLoading && isAnsweredData !== undefined && !didFallback) {
      const allAnswered = Boolean(isAnsweredData?.allAnswered);
      try {
        localStorage.setItem(
          userSpecificLocalKey,
          allAnswered ? "true" : "false"
        );
      } catch {}
      setLocalStored(allAnswered ? "true" : "false");
      setShowQuestionnaireModal(allAnswered === false);
      setIsDeciding(false);
      clearTimeout(timeout);
    }

    return () => clearTimeout(timeout);
  }, [isDeciding, localStored, isAnsweredLoading, isAnsweredData]);

  useEffect(() => {
    if (isAnsweredLoading) return;
    if (isAnsweredData === undefined) return;

    const allAnswered = Boolean(isAnsweredData?.allAnswered);
    try {
      localStorage.setItem(
        userSpecificLocalKey,
        allAnswered ? "true" : "false"
      );
    } catch {}
    setLocalStored(allAnswered ? "true" : "false");
    setShowQuestionnaireModal(allAnswered === false);
    setIsDeciding(false);
  }, [isAnsweredLoading, isAnsweredData]);

  const handleQuestionnaireComplete = async (answers?: any) => {
    try {
      localStorage.setItem(userSpecificLocalKey, "true");
    } catch {}
    setLocalStored("true");
    setShowQuestionnaireModal(false);

    try {
      if (answers) {
        await saveAnswersMutation(answers).unwrap();
      }
      await refetchIsAnswered();
    } catch {
      try {
        localStorage.setItem(userSpecificLocalKey, "false");
      } catch {}
      setLocalStored("false");
      setShowQuestionnaireModal(true);
    }
  };

  const [currentPage, setCurrentPage] = useState(1);
  const [investmentsPerPage, setInvestmentsPerPage] = useState(() => {
    if (typeof window !== "undefined") {
      const width = window.innerWidth;
      if (width < 640) return 3;
      if (width < 1024) return 4;
      return 6;
    }
    return 6;
  });

  const {
    data: portfolio,
    isLoading: portfolioLoading,
    isFetching: portfolioFetching,
    isError: portfolioError,
  } = useGetInvestmentPortfolioQuery();

  const {
    data: apiInvestments,
    isLoading: investmentsLoading,
    isFetching: investmentsFetching,
    isError: investmentsError,
    refetch: refetchInvestments,
  } = useGetAllInvestmentsQuery();

  const [displayedUser, setDisplayedUser] = useState(() => ({
    walletBalance: 0,
    investmentWallet: 0,
    investmentReturnBalance: 0,
    referralEarnings: 0,
  }));

  useEffect(() => {
    if (portfolio) {
      setDisplayedUser((prev) => ({
        walletBalance:
          portfolio.walletBalance !== undefined
            ? portfolio.walletBalance
            : prev.walletBalance,
        investmentWallet:
          portfolio.investmentWallet !== undefined
            ? portfolio.investmentWallet
            : prev.investmentWallet,
        investmentReturnBalance:
          portfolio.investmentReturns !== undefined
            ? portfolio.investmentReturns
            : prev.investmentReturnBalance,
        referralEarnings:
          portfolio.referralEarnings !== undefined
            ? portfolio.referralEarnings
            : prev.referralEarnings,
      }));
    }
  }, [portfolio]);

  const [investments, setInvestments] = useState<any[]>([]);

  useEffect(() => {
    if (Array.isArray(apiInvestments) && apiInvestments.length > 0) {
      const sorted = [...apiInvestments].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setInvestments(sorted);
    } else if (Array.isArray(apiInvestments) && apiInvestments.length === 0) {
      setInvestments([]);
    }
  }, [apiInvestments]);

  const totalInvestments = investments.length;
  const totalPages = Math.ceil(totalInvestments / investmentsPerPage) || 1;
  const startIndex = (currentPage - 1) * investmentsPerPage;
  const endIndex = Math.min(startIndex + investmentsPerPage, totalInvestments);
  const paginatedInvestments = investments.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleItemsPerPageChange = (value: string) => {
    setInvestmentsPerPage(Number(value));
    setCurrentPage(1);
  };

  const formatCurrency = (n?: number) =>
    Number.isFinite(n ?? NaN) ? (n as number).toLocaleString() : "0";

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

  const getStatusLabel = (status?: string) => {
    const s = normalizeStatus(status);
    return s.toUpperCase();
  };

  const dashboardStats = useMemo(
    () => [
      {
        title: "Wallet Balance",
        value: `$${formatCurrency(displayedUser.walletBalance)}`,
        icon: DollarSign,
        description: "USDT Available",
        gradient: "from-primary/10 to-primary/5",
        iconBg: "bg-primary/10",
        iconColor: "text-primary",
      },
      {
        title: "Investment Wallet",
        value: `$${formatCurrency(displayedUser.investmentWallet)}`,
        icon: Target,
        description: "Total Invested",
        gradient: "from-blue-500/10 to-blue-600/5",
        iconBg: "bg-blue-500/10",
        iconColor: "text-blue-600",
      },
      {
        title: "Investment Returns Available",
        value: `$${formatCurrency(displayedUser.investmentReturnBalance)}`,
        icon: TrendingUp,
        description: "Ready to Withdraw",
        gradient: "from-success/10 to-success/5",
        iconBg: "bg-success/10",
        iconColor: "text-success",
      },
      {
        title: "Referral Earnings Available",
        value: `$${formatCurrency(displayedUser.referralEarnings)}`,
        icon: Activity,
        description: "Commission Earned",
        gradient: "from-purple-500/10 to-purple-600/5",
        iconBg: "bg-purple-500/10",
        iconColor: "text-purple-600",
      },
    ],
    [displayedUser]
  );

  const getResponsiveGrid = () => {
    if (typeof window === "undefined") return "grid-cols-1";
    const width = window.innerWidth;
    if (width < 640) return "grid-cols-1";
    if (width < 768) return "grid-cols-2";
    if (width < 1024) return "grid-cols-2";
    if (width < 1280) return "grid-cols-3";
    return "grid-cols-3";
  };

  const getResponsiveColumns = () => {
    if (typeof window === "undefined") return 1;
    const width = window.innerWidth;
    if (width < 640) return 1;
    if (width < 768) return 2;
    if (width < 1024) return 2;
    if (width < 1280) return 3;
    return 3;
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      {" "}
      {isDeciding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 backdrop-blur-sm">
          <div className="rounded-2xl p-6 bg-card/95 shadow-2xl flex flex-col items-center gap-4 max-w-sm mx-4">
            <div className="h-12 w-12 animate-spin rounded-full border-3 border-primary border-t-transparent" />
            <div className="text-center space-y-2">
              <h3 className="text-lg font-semibold text-foreground">
                Checking onboarding…
              </h3>
              <p className="text-sm text-muted-foreground">
                Please wait a moment
              </p>
            </div>
          </div>
        </div>
      )}
      {!isDeciding && (
        <QuestionnaireModal
          isOpen={showQuestionnaireModal}
          onComplete={(answers?: any) => handleQuestionnaireComplete(answers)}
        />
      )}
      <div className="space-y-6 px-3 sm:px-4 md:px-6 lg:px-8 pb-20 pt-4">
        <div className="mx-auto max-w-7xl px-2 sm:px-4">
          <NotificationBanner />
        </div>

        <div className="mx-auto max-w-7xl px-2 sm:px-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 lg:gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl md:text-3xl font-bold text-foreground tracking-tight">
                  Portfolio Overview
                </h1>
              </div>
              <p className="text-muted-foreground text-sm sm:text-base md:text-lg max-w-2xl">
                Track your investment performance and growth across all devices
              </p>
            </div>
            <Button
              onClick={() => navigate("/create-investment")}
              variant="default"
              size="lg"
              className="w-full lg:w-auto mt-2 sm:mt-0 shadow-lg hover:shadow-xl transition-all duration-300 rounded-xl"
            >
              <Plus className="h-5 w-5 mr-2" />
              <span className="text-base font-semibold">Create Investment</span>
            </Button>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-2 sm:px-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3  sm:gap-4 md:gap-6">
            {dashboardStats.map((stat) => (
              <div
                key={stat.title}
                className={cn(
                  "card-premium p-3 sm:p-4 md:p-5 lg:p-6 relative overflow-hidden group ",
                  "hover:shadow-xl transition-all duration-300 cursor-pointer rounded-xl sm:rounded-2xl",
                  "border border-border/50 hover:border-primary/30"
                )}
              >
                <div
                  className={cn(
                    "absolute inset-0 bg-gradient-to-br opacity-60 group-hover:opacity-80 transition-opacity",
                    stat.gradient
                  )}
                />
                <div className="relative z-10">
                  <div className="flex flex-col sm:flex-row items-start justify-between gap-2 sm:gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] xs:text-sm text-sm  font-semibold text-muted-foreground uppercase tracking-wide mb-1 sm:mb-2 truncate">
                        {stat.title}
                      </p>
                      <p className="text-lg xs:text-xl sm:text-2xl md:text-3xl font-bold text-foreground mb-1 truncate">
                        {stat.value}
                      </p>
                      <p className="text-[10px] xs:text-xs text-sm text-muted-foreground truncate">
                        {stat.description}
                      </p>
                    </div>
                    <div
                      className={cn(
                        "h-8 w-8 xs:h-10 xs:w-10 sm:h-12 sm:w-12 rounded-lg sm:rounded-xl flex items-center justify-center border",
                        stat.iconBg,
                        "group-hover:scale-110 transition-transform duration-200 shrink-0"
                      )}
                    >
                      <stat.icon
                        className={cn(
                          "h-4 w-4 xs:h-5 xs:w-5 sm:h-6 sm:w-6",
                          stat.iconColor
                        )}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-2 sm:px-4">
          <div className="space-y-4 sm:space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 p-3 sm:p-4 bg-card/50 rounded-2xl border border-border/30">
              <div className="space-y-1 min-w-0">
                <h2 className="text-xl sm:text-2xl font-bold text-foreground truncate">
                  Investment Portfolio
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-muted-foreground">
                    Showing{" "}
                    <span className="font-semibold text-foreground">
                      {totalInvestments === 0 ? 0 : startIndex + 1}-{endIndex}
                    </span>{" "}
                    of{" "}
                    <span className="font-semibold text-foreground">
                      {totalInvestments}
                    </span>{" "}
                    investments
                  </p>
                  <span className="hidden sm:inline text-muted-foreground">
                    •
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      Items per page:
                    </span>
                    <Select
                      value={investmentsPerPage.toString()}
                      onValueChange={handleItemsPerPageChange}
                    >
                      <SelectTrigger className="h-8 w-16 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="3" className="text-xs">
                          3
                        </SelectItem>
                        <SelectItem value="6" className="text-xs">
                          6
                        </SelectItem>
                        <SelectItem value="9" className="text-xs">
                          9
                        </SelectItem>
                        <SelectItem value="12" className="text-xs">
                          12
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="sm:hidden flex items-center justify-between">
                <div className="text-xs text-muted-foreground">
                  Page {currentPage} of {totalPages}
                </div>
              </div>
            </div>

            <div
              className={cn(
                "grid gap-3 sm:gap-4 md:gap-6",
                getResponsiveGrid()
              )}
            >
              {investmentsLoading && investments.length === 0 ? (
                Array.from({
                  length: Math.min(getResponsiveColumns(), investmentsPerPage),
                }).map((_, i) => (
                  <div
                    key={i}
                    className="card-premium p-4 sm:p-6 animate-pulse rounded-2xl"
                    aria-hidden
                  >
                    <div className="h-4 bg-muted/30 rounded w-1/3 mb-4" />
                    <div className="h-32 sm:h-40 bg-muted/20 rounded mb-4" />
                    <div className="h-10 bg-muted/15 rounded w-full" />
                  </div>
                ))
              ) : investments.length === 0 ? (
                <div className="col-span-full p-8 sm:p-12 text-center bg-card/50 rounded-2xl border border-dashed border-border">
                  <div className="max-w-md mx-auto space-y-4">
                    <Target className="h-12 w-12 mx-auto text-muted-foreground/50" />
                    <h3 className="text-lg font-semibold text-foreground">
                      No investments found
                    </h3>
                    <p className="text-muted-foreground">
                      Start your investment journey by creating your first
                      portfolio
                    </p>
                    <Button
                      onClick={() => navigate("/create-investment")}
                      className="mt-4"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Create First Investment
                    </Button>
                  </div>
                </div>
              ) : (
                paginatedInvestments.map((investment: any) => {
                  const isReferralThreeMonths =
                    String(investment?.referralInvestmentType) ===
                    "ReferralThreeMonths";

                  const cycle = isReferralThreeMonths
                    ? computeReferralThreeMonthCycle(
                        investment.createdAt || investment.startDate
                      )
                    : computeMonthlyCycle(investment.startDate);

                  const roiResolved = 5;
                  const amountParsed = parseAmountRobust(investment.amount);
                  const fullMonthlyReturn = (amountParsed * roiResolved) / 100;
                  const daysInThisMonth = cycle.daysInThisMonth || 30;
                  const dailyReturn =
                    daysInThisMonth > 0
                      ? fullMonthlyReturn / daysInThisMonth
                      : 0;

                  const fullMonthlyReturnFormatted = Number(
                    fullMonthlyReturn
                  ).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });
                  const dailyReturnFormatted = Number(
                    dailyReturn
                  ).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });

                  let monthlyEstimateAmount = fullMonthlyReturn;

                  try {
                    const created = new Date(
                      investment.createdAt || investment.startDate || null
                    );
                    const now = new Date();

                    if (
                      !Number.isNaN(created.getTime()) &&
                      created.getFullYear() === now.getFullYear() &&
                      created.getMonth() === now.getMonth()
                    ) {
                      const firstOfNext = firstOfNextMonth(created);
                      const startOfToday = new Date(
                        now.getFullYear(),
                        now.getMonth(),
                        now.getDate()
                      );
                      let daysRemainingFromToday = differenceInCalendarDays(
                        firstOfNext,
                        startOfToday
                      );
                      if (daysRemainingFromToday < 0)
                        daysRemainingFromToday = 0;

                      monthlyEstimateAmount =
                        (fullMonthlyReturn * daysRemainingFromToday) /
                        daysInThisMonth;
                    } else {
                    }
                  } catch {
                    monthlyEstimateAmount = fullMonthlyReturn;
                  }

                  const monthlyEstimateFormatted = Number(
                    monthlyEstimateAmount
                  ).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });

                  return (
                    <div
                      key={investment.id}
                      className={cn(
                        "card-premium group relative overflow-hidden",
                        "hover:shadow-xl transition-all duration-300 cursor-pointer rounded-2xl",
                        "border border-border/50 hover:border-primary/30 h-full"
                      )}
                    >
                      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20">
                        <Badge
                          className={cn(
                            "border text-xs font-medium px-2 py-1",
                            getStatusBadge(investment.status)
                          )}
                        >
                          {getStatusLabel(investment.status)}
                        </Badge>
                      </div>

                      <div className="absolute top-0 right-0 w-24 h-24 sm:w-32 sm:h-32 bg-gradient-to-br from-primary/5 to-transparent rounded-full -translate-y-12 translate-x-12 sm:-translate-y-16 sm:translate-x-16" />

                      <div className="relative z-10 p-4 sm:p-6 space-y-4 sm:space-y-6">
                        <div className="text-center space-y-2 pt-2">
                          <h3 className="text-lg sm:text-xl font-bold text-foreground leading-tight truncate">
                            {investment.name}
                          </h3>
                        </div>

                        <div className="grid grid-cols-3 gap-2 sm:gap-4">
                          <div className="text-center space-y-1 sm:space-y-2 p-2 sm:p-3 rounded-lg ">
                            <p className="text-sm lg:text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                              ROI
                            </p>
                            <p className="text-lg sm:text-xl font-bold text-success">
                              +5%
                            </p>
                            <p className="text-sm lg:text-xs text-muted-foreground">
                              Monthly
                            </p>
                          </div>
                          <div className="text-center space-y-1 sm:space-y-2 p-2 sm:p-3 rounded-lg ">
                            <p className="text-sm lg:text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                              Invested
                            </p>
                            <p className="text-lg sm:text-xl font-bold text-foreground truncate">
                              ${formatCurrency(amountParsed)}
                            </p>
                            <p className="text-sm lg:text-xs text-muted-foreground">
                              Principal
                            </p>
                          </div>
                          <div className="text-center space-y-1 sm:space-y-2 p-2 sm:p-3 rounded-lg ">
                            <p className="text-sm lg:text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                              Days Left
                            </p>
                            <p className="text-lg sm:text-xl font-bold text-warning">
                              {cycle.daysRemaining}
                            </p>
                            <p className="text-sm lg:text-xs text-muted-foreground">
                              Till Maturity
                            </p>
                          </div>
                        </div>

                        <div className="p-3 sm:p-4 bg-gradient-to-r from-success/5 via-success/10 to-success/5 rounded-xl border border-success/20">
                          <div className="grid grid-cols-2 gap-3 sm:gap-4">
                            <div className="text-center space-y-1 sm:space-y-2">
                              <div className="flex items-center justify-center gap-1 sm:gap-2 mb-1">
                                <TrendingUp className="h-3 w-3 sm:h-4 sm:w-4 text-success" />
                                <p className="text-sm lg:text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                                  Next Return
                                </p>
                              </div>

                              <p className="text-base sm:text-lg font-bold text-success truncate">
                                ${dailyReturnFormatted}
                              </p>

                              <p className="text-sm lg:text-xs text-muted-foreground truncate">
                                {`≈ $${monthlyEstimateFormatted}/month`}
                              </p>
                            </div>

                            <div className="text-center space-y-1 sm:space-y-2">
                              <div className="flex items-center justify-center gap-1 sm:gap-2 mb-1">
                                <Calendar className="h-3 w-3 sm:h-4 sm:w-4 text-foreground" />
                                <p className="text-sm lg:text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                                  Maturity
                                </p>
                              </div>
                              <p className="text-base sm:text-lg font-bold text-foreground truncate">
                                {format(cycle.maturityDate, "MMM dd")}
                              </p>
                              <p className="text-sm lg:text-xs text-muted-foreground truncate">
                                Principal available
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-3 sm:space-y-4 p-3 sm:p-4 bg-muted/20 rounded-xl border border-border/30">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Clock className="h-3 w-3 sm:h-4 sm:w-4 text-primary" />
                              <p className="text-sm lg:text-xs font-semibold text-foreground">
                                Progress
                              </p>
                            </div>
                            <span className="text-sm lg:text-xs font-medium text-primary bg-primary/10 px-2 py-1 rounded-lg">
                              {cycle.progress}% Complete
                            </span>
                          </div>
                          <div className="relative">
                            <Progress
                              value={cycle.progress}
                              className="h-2 sm:h-3 bg-muted/50"
                            />
                            <div className="absolute top-0 left-1/4 h-full w-px bg-border" />
                            <div className="absolute top-0 left-2/4 h-full w-px bg-border" />
                            <div className="absolute top-0 left-3/4 h-full w-px bg-border" />
                          </div>
                          <div className="flex sm:flex-row justify-between text-sm lg:text-xs text-muted-foreground pt-2 border-t border-border/30 gap-1">
                            <span className="truncate">
                              Started:{" "}
                              {format(new Date(investment.createdAt), "MMM dd")}
                            </span>
                            <span className="truncate">
                              Ends: {format(cycle.maturityDate, "MMM dd, yyyy")}
                            </span>
                          </div>
                        </div>
                        <Button
                          onClick={() =>
                            navigate(`/investment/${investment.id}`)
                          }
                          className="w-full gradient-primary text-white shadow-md hover:shadow-lg transition-all duration-200 py-3 rounded-xl font-medium group-hover:scale-[1.02] text-sm sm:text-base"
                        >
                          Manage Investment
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {totalPages > 1 && (
              <div className="flex justify-center mt-6 sm:mt-8">
                <div className="bg-card/50 border border-border/30 rounded-2xl p-3 sm:p-4 w-full max-w-3xl">
                  <Pagination>
                    <PaginationContent className="flex-wrap justify-center gap-1 sm:gap-2">
                      <PaginationItem className="hidden sm:block">
                        <PaginationPrevious
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            if (currentPage > 1)
                              handlePageChange(currentPage - 1);
                          }}
                          className={
                            currentPage === 1
                              ? "pointer-events-none opacity-50"
                              : ""
                          }
                        />
                      </PaginationItem>

                      <PaginationItem className="sm:hidden">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (currentPage > 1)
                              handlePageChange(currentPage - 1);
                          }}
                          disabled={currentPage === 1}
                          className="h-8 w-8 p-0"
                        >
                          ←
                        </Button>
                      </PaginationItem>

                      {currentPage > 2 && totalPages > 3 && (
                        <PaginationItem>
                          <PaginationLink
                            href="#"
                            onClick={(e) => {
                              e.preventDefault();
                              handlePageChange(1);
                            }}
                            className="h-8 w-8 sm:h-10 sm:w-10"
                          >
                            1
                          </PaginationLink>
                        </PaginationItem>
                      )}

                      {currentPage > 3 && totalPages > 4 && (
                        <PaginationItem>
                          <PaginationEllipsis />
                        </PaginationItem>
                      )}

                      {Array.from(
                        { length: Math.min(3, totalPages) },
                        (_, i) => {
                          let pageNum = currentPage;
                          if (currentPage === 1) pageNum = i + 1;
                          else if (currentPage === totalPages)
                            pageNum = totalPages - 2 + i;
                          else pageNum = currentPage - 1 + i;

                          if (pageNum < 1 || pageNum > totalPages) return null;

                          return (
                            <PaginationItem key={pageNum}>
                              <PaginationLink
                                href="#"
                                onClick={(e) => {
                                  e.preventDefault();
                                  handlePageChange(pageNum);
                                }}
                                isActive={currentPage === pageNum}
                                className="h-8 w-8 sm:h-10 sm:w-10"
                              >
                                {pageNum}
                              </PaginationLink>
                            </PaginationItem>
                          );
                        }
                      )}

                      {currentPage < totalPages - 2 && totalPages > 4 && (
                        <PaginationItem>
                          <PaginationEllipsis />
                        </PaginationItem>
                      )}

                      {currentPage < totalPages - 1 && totalPages > 3 && (
                        <PaginationItem>
                          <PaginationLink
                            href="#"
                            onClick={(e) => {
                              e.preventDefault();
                              handlePageChange(totalPages);
                            }}
                            className="h-8 w-8 sm:h-10 sm:w-10"
                          >
                            {totalPages}
                          </PaginationLink>
                        </PaginationItem>
                      )}

                      <PaginationItem className="sm:hidden">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (currentPage < totalPages)
                              handlePageChange(currentPage + 1);
                          }}
                          disabled={currentPage === totalPages}
                          className="h-8 w-8 p-0"
                        >
                          →
                        </Button>
                      </PaginationItem>

                      <PaginationItem className="hidden sm:block">
                        <PaginationNext
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            if (currentPage < totalPages)
                              handlePageChange(currentPage + 1);
                          }}
                          className={
                            currentPage === totalPages
                              ? "pointer-events-none opacity-50"
                              : ""
                          }
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>

                  <div className="hidden sm:flex items-center justify-center mt-3 text-sm text-muted-foreground">
                    Page {currentPage} of {totalPages} • {totalInvestments}{" "}
                    total investments
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="h-4 sm:h-8"></div>
      </div>
    </div>
  );
}
