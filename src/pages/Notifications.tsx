import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Bell,
  Clock,
  AlertTriangle,
  Info,
  Shield,
  Wrench,
  Gift,
  ChevronRight,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import {
  useGetNotificationsQuery,
  useMarkNotificationReadMutation,
} from "@/API/notification.api";
import { useToast } from "@/hooks/use-toast";
import { RawNotificationItem } from "@/types/notification/notifications.types";

const serverTypeConfig: Record<
  string,
  {
    icon: any;
    chip: string;
    border: string;
    bg: string;
    dot: string;
    badge: string;
    label: string;
  }
> = {
  SECURITY: {
    icon: Shield,
    chip: "bg-red-100 text-red-700",
    border: "border-l-2 border-red-500",
    bg: "bg-red-50",
    dot: "bg-red-600",
    badge: "bg-red-50 text-red-700 border border-red-200",
    label: "SECURITY",
  },
  ALERT: {
    icon: AlertTriangle,
    chip: "bg-yellow-100 text-yellow-800",
    border: "border-l-2 border-yellow-500",
    bg: "bg-yellow-50",
    dot: "bg-yellow-500",
    badge: "bg-yellow-50 text-yellow-700 border border-yellow-200",
    label: "ALERT",
  },
  UPDATE: {
    icon: Info,
    chip: "bg-blue-100 text-blue-800",
    border: "border-l-2 border-blue-500",
    bg: "bg-blue-50",
    dot: "bg-blue-500",
    badge: "bg-blue-50 text-blue-700 border border-blue-200",
    label: "UPDATE",
  },
  PROMOTION: {
    icon: Gift,
    chip: "bg-emerald-100 text-emerald-800",
    border: "border-l-2 border-emerald-500",
    bg: "bg-emerald-50",
    dot: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    label: "SUCCESS",
  },
  MAINTENANCE: {
    icon: Wrench,
    chip: "bg-purple-100 text-purple-800",
    border: "border-l-2 border-purple-500",
    bg: "bg-purple-50",
    dot: "bg-purple-500",
    badge: "bg-purple-50 text-purple-700 border border-purple-200",
    label: "MAINTENANCE",
  },
};

// fallback for unknown types
const defaultTypeConfig = {
  ...serverTypeConfig.UPDATE,
  label: "UPDATE",
};

// --------------------------------------------------
// MAIN COMPONENT
// --------------------------------------------------

export default function Notifications() {
  const { toast } = useToast();
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");

  const {
    data: raw,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetNotificationsQuery();

  const [markRead, { isLoading: markLoading }] =
    useMarkNotificationReadMutation();

  // Map notifications with consistent color styling
  const notifications = useMemo(() => {
    const items: RawNotificationItem[] = raw?.notifications ?? [];
    return items.map((it) => {
      const serverType = (it.notification.type || "UPDATE").toUpperCase();
      const style = serverTypeConfig[serverType] || defaultTypeConfig;

      return {
        id: String(it.id),
        rawId: it.id,
        title: it.notification.title,
        message: it.notification.description,
        time: it.createdAt,
        timeAgo: formatDistanceToNow(new Date(it.createdAt), {
          addSuffix: true,
        }),
        read: Boolean(it.isRead),
        serverType,
        style,
        label: style.label || serverType,
      };
    });
  }, [raw]);

  const unreadCount = useMemo(
    () => raw?.unreadCount ?? notifications.filter((n) => !n.read).length,
    [raw, notifications]
  );

  const filteredNotifications = useMemo(() => {
    if (!notifications) return [];
    return notifications.filter((n) => {
      if (filter === "unread") return !n.read;
      if (filter === "read") return n.read;
      return true;
    });
  }, [filter, notifications]);

  useEffect(() => {
    document.title = "Notifications | Account updates";
    const desc = "View your latest notifications and account updates.";
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "description");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", desc);
  }, []);

  const handleMarkAsRead = async (rawId: number) => {
    try {
      await markRead({ id: rawId }).unwrap();
      toast({
        title: "Marked read",
        description: "Notification marked as read.",
      });
      refetch();
    } catch (err: any) {
      console.error("Failed to mark read", err);
      toast({
        title: "Error",
        description: "Could not mark notification as read.",
        variant: "destructive",
      });
    }
  };

  const handleMarkAllAsRead = async () => {
    const unreadNotifications = notifications.filter((n) => !n.read);
    try {
      for (const notification of unreadNotifications) {
        await markRead({ id: notification.rawId }).unwrap();
      }
      toast({
        title: "All marked read",
        description: "All notifications marked as read.",
      });
      refetch();
    } catch (err: any) {
      toast({
        title: "Error",
        description: "Could not mark all notifications as read.",
        variant: "destructive",
      });
    }
  };

  const SkeletonCard = () => (
    <Card className="border-border">
      <CardContent className="p-4 sm:p-5 md:p-6">
        <div className="animate-pulse flex gap-4">
          <div className="h-10 w-10 rounded-md bg-muted/40" />
          <div className="flex-1">
            <div className="h-3 bg-muted/40 rounded w-1/3 mb-3" />
            <div className="h-3 bg-muted/40 rounded w-3/4 mb-2" />
            <div className="h-3 bg-muted/40 rounded w-1/2" />
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <main className="space-y-6 sm:space-y-8">
      {/* Header - Different for mobile */}
      <header className="flex flex-col gap-3 sm:gap-4">
        {/* Top section: Heading + badge in one line */}
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold leading-tight text-foreground tracking-tight">
              Notifications
            </h1>
            <p className="text-muted-foreground text-sm sm:text-base md:text-lg">
              Stay updated with your account activity
            </p>
          </div>

          <Badge className="bg-primary text-primary-foreground text-xs px-2 sm:px-3 py-1 h-fit">
            {unreadCount} unread
          </Badge>
        </div>

        {/* Mark all button (mobile only) */}
        {unreadCount > 0 && (
          <div className="md:hidden">
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllAsRead}
              className="w-full bg-primary text-white"
              disabled={markLoading}
            >
              <Check className="h-3 w-3 sm:h-4 sm:w-4 mr-2" />
              Mark all as read
            </Button>
          </div>
        )}
      </header>

      {/* Filter - Different layout for mobile */}
      <div className="md:hidden bg-background border-b">
        <div className="flex overflow-x-auto py-2 px-4 space-x-2 no-scrollbar">
          <button
            onClick={() => setFilter("all")}
            className={cn(
              "flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-colors",
              filter === "all"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            )}
          >
            All ({notifications.length})
          </button>
          <button
            onClick={() => setFilter("unread")}
            className={cn(
              "flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-colors",
              filter === "unread"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            )}
          >
            Unread ({unreadCount})
          </button>
          <button
            onClick={() => setFilter("read")}
            className={cn(
              "flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-colors",
              filter === "read"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            )}
          >
            Read ({notifications.length - unreadCount})
          </button>
        </div>
      </div>

      {/* Desktop Filter - Keep as is */}
      <Card className="border-border hidden md:block">
        <CardContent className="p-4 sm:p-5 md:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={filter === "all" ? "default" : "ghost"}
              size="sm"
              onClick={() => setFilter("all")}
              className="rounded-lg"
            >
              All ({notifications.length})
            </Button>
            <Button
              variant={filter === "unread" ? "default" : "ghost"}
              size="sm"
              onClick={() => setFilter("unread")}
              className="rounded-lg"
            >
              Unread ({unreadCount})
            </Button>
            <Button
              variant={filter === "read" ? "default" : "ghost"}
              size="sm"
              onClick={() => setFilter("read")}
              className="rounded-lg"
            >
              Read ({notifications.length - unreadCount})
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Notifications List - Different for mobile */}
      <div className="space-y-4">
        {isLoading || isFetching ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : isError ? (
          <Card className="border-border">
            <CardContent className="p-8 text-center">
              <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">
                Unable to load notifications
              </h3>
              <Button onClick={() => refetch()}>Retry</Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {filteredNotifications.map((n) => {
              const Icon = n.style.icon;

              return (
                <div key={n.id}>
                  {/* Mobile Notification Card */}
                  <div className="md:hidden">
                    <div
                      className={cn(
                        "px-4 py-3 border-b last:border-b-0 rounded-md ",
                        !n.read && n.style.bg
                      )}
                      style={{
                        border: `1px solid ${
                          n.read
                            ? "transparent"
                            : n.serverType === "SECURITY"
                            ? "#ef4444"
                            : n.serverType === "ALERT"
                            ? "#eab308"
                            : n.serverType === "UPDATE"
                            ? "#3b82f6"
                            : n.serverType === "PROMOTION"
                            ? "#10b981"
                            : n.serverType === "MAINTENANCE"
                            ? "#8b5cf6"
                            : "#3b82f6"
                        }`,
                      }}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={cn(
                            "h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0",
                            n.style.chip
                          )}
                        >
                          <Icon className="h-5 w-5" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <h3 className="font-semibold text-md text-foreground truncate">
                                  {n.title}
                                </h3>
                                {!n.read && (
                                  <div
                                    className={cn(
                                      "h-2 w-2 rounded-full flex-shrink-0",
                                      n.style.dot
                                    )}
                                  />
                                )}
                              </div>

                              <div className="flex items-center justify-between mb-2">
                                <span
                                  className={cn(
                                    "text-sm px-2 py-0.5 rounded-full",
                                    n.style.badge
                                  )}
                                >
                                  {n.label}
                                </span>
                                <span className="text-sm text-muted-foreground whitespace-nowrap ml-2">
                                  {n.timeAgo}
                                </span>
                              </div>

                              <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                                {n.message}
                              </p>

                              {!n.read && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    handleMarkAsRead(Number(n.rawId))
                                  }
                                  disabled={markLoading}
                                  className="w-full bg-primary text-white"
                                >
                                  <Check className="h-3 w-3 mr-1" />
                                  Mark as read
                                </Button>
                              )}
                            </div>

                            <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0 ml-2" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Desktop Notification Card - Keep as is */}
                  <Card
                    key={n.id}
                    className={cn(
                      "transition-colors bg-card hidden md:block",
                      n.style.border
                    )}
                  >
                    <div
                      className={cn(
                        "p-4 sm:p-5 md:p-6 rounded-md",
                        !n.read && n.style.bg
                      )}
                    >
                      <div className="flex gap-3 sm:gap-4">
                        <div
                          className={cn(
                            "inline-flex h-8 w-8 items-center justify-center rounded-md",
                            n.style.chip
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap justify-between items-center">
                            <h3 className="font-semibold text-sm sm:text-base text-foreground">
                              {n.title}
                            </h3>
                            <Badge
                              className={cn(
                                "text-xs px-2 py-0.5 rounded",
                                n.style.badge
                              )}
                            >
                              {n.label}
                            </Badge>
                          </div>

                          <p className="mt-1 text-sm text-muted-foreground">
                            {n.message}
                          </p>

                          <div className="mt-3 flex justify-between items-center">
                            <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                              {!n.read && (
                                <div
                                  className={cn(
                                    "w-2 h-2 rounded-full",
                                    n.style.dot
                                  )}
                                />
                              )}
                              <Clock className="h-3 w-3" />
                              <span>{n.timeAgo}</span>
                            </div>

                            {!n.read && (
                              <Button
                                size="sm"
                                onClick={() =>
                                  handleMarkAsRead(Number(n.rawId))
                                }
                                disabled={markLoading}
                              >
                                Mark as read
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </Card>
                </div>
              );
            })}
          </>
        )}
      </div>

      {/* Mobile Empty State */}
      {!isLoading && !isError && filteredNotifications.length === 0 && (
        <div className="md:hidden">
          <div className="text-center py-12 px-4">
            <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">
              {filter === "all"
                ? "No notifications yet"
                : filter === "unread"
                ? "All caught up!"
                : "No read notifications"}
            </h3>
            <p className="text-muted-foreground text-sm mb-6">
              {filter === "all"
                ? "You'll see notifications here when you have updates."
                : filter === "unread"
                ? "You've read all your notifications."
                : "No notifications have been marked as read."}
            </p>
            <Button
              variant="outline"
              onClick={() => refetch()}
              className="w-full"
            >
              Refresh
            </Button>
          </div>
        </div>
      )}

      {/* Mobile floating action button for refresh */}
      {!isLoading && !isError && filteredNotifications.length > 0 && (
        <div className="md:hidden fixed bottom-6 right-6 z-50">
          <Button
            onClick={() => refetch()}
            disabled={isFetching}
            size="icon"
            className="rounded-full shadow-lg h-12 w-12"
          >
            {isFetching ? (
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-background border-t-transparent" />
            ) : (
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
            )}
          </Button>
        </div>
      )}
    </main>
  );
}
