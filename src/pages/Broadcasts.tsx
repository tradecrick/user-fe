import { useEffect, useMemo, useState, useRef } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AspectRatio } from "@/components/ui/aspect-ratio";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  FileText,
  Image as ImageIcon,
  FileSpreadsheet,
  File,
  Download,
  Megaphone,
  Clock,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Bell } from "lucide-react";
import { useGetReportsQuery } from "@/API/reports.api";
import type { ReportNormalized } from "@/types/report/report.types";

const LAST_READ_KEY = "broadcast_last_read_id";

function extFromUrl(url?: string) {
  if (!url) return "";
  try {
    const u = new URL(url);
    const path = u.pathname;
    const dot = path.lastIndexOf(".");
    if (dot === -1) return "";
    return path.slice(dot + 1).toLowerCase();
  } catch {
    const dot = (url || "").lastIndexOf(".");
    if (dot === -1) return "";
    return (url || "").slice(dot + 1).toLowerCase();
  }
}
function fileNameFromUrl(url?: string) {
  if (!url) return "file";
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/");
    return parts[parts.length - 1] || url;
  } catch {
    const parts = url.split("/");
    return parts[parts.length - 1] || url;
  }
}
function iconForType(ext: string) {
  const t = ext.toLowerCase();
  if (t === "pdf") return <FileText className="h-5 w-5" aria-hidden />;
  if (["csv", "xlsx", "xls"].includes(t))
    return <FileSpreadsheet className="h-5 w-5" aria-hidden />;
  if (["jpg", "jpeg", "png", "gif", "webp", "bmp", "avif"].includes(t))
    return <ImageIcon className="h-5 w-5" aria-hidden />;
  return <File className="h-5 w-5" aria-hidden />;
}

// Default to CORS-safe, cookie-less fetches for public assets
async function fetchAsBlob(url: string): Promise<Blob> {
  const res = await fetch(url, { mode: "cors", credentials: "omit" });
  if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
  return await res.blob();
}
function isSameOrigin(url: string) {
  try {
    const u = new URL(url, window.location.href);
    return u.origin === window.location.origin;
  } catch {
    return false;
  }
}

/** Banner with Skeleton (loading) and Placeholder (error/empty) */
function BannerImage({
  url,
  alt,
  onClick,
}: {
  url: string;
  alt: string;
  onClick?: () => void;
}) {
  const [loading, setLoading] = useState(Boolean(url));
  const [error, setError] = useState(false);

  useEffect(() => {
    setLoading(Boolean(url));
    setError(false);
  }, [url]);

  const showPlaceholder = !url || error;

  return (
    <div className="overflow-hidden rounded-lg border border-border/50 bg-muted/5">
      <AspectRatio ratio={16 / 9}>
        {loading && !showPlaceholder && (
          <div className="h-full w-full">
            <Skeleton className="h-full w-full rounded-none" />
          </div>
        )}

        {!showPlaceholder && (
          <img
            src={url}
            alt={alt}
            loading="lazy"
            decoding="async"
            crossOrigin="anonymous"
            className={`h-full w-full object-cover ${
              onClick ? "cursor-zoom-in" : ""
            } ${loading ? "invisible" : "visible"}`}
            onLoad={() => setLoading(false)}
            onError={() => {
              setLoading(false);
              setError(true);
            }}
            onClick={onClick}
          />
        )}

        {showPlaceholder && (
          <div className="h-full w-full flex flex-col items-center justify-center gap-2 bg-muted/20">
            <div className="p-3 rounded-md bg-background border">
              <ImageIcon className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-xs text-muted-foreground">
              {url ? "Image failed to load" : "No banner"}
            </p>
          </div>
        )}
      </AspectRatio>
    </div>
  );
}

export default function Broadcasts() {
  const { toast } = useToast();

  const {
    data: reports,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetReportsQuery();

  const posts: ReportNormalized[] = useMemo(
    () =>
      (reports ?? [])
        .slice()
        // IMPORTANT: createdAt is a string in state; convert only in the component
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
    [reports]
  );

  const latest = posts[0] ?? null;
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedPost, setSelectedPost] = useState<ReportNormalized | null>(
    null
  );

  // viewer state (used for banner/image preview)
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null); // blob: or original url
  const viewerTypeRef = useRef<"pdf" | "image" | "other" | null>(null);

  // track created blob urls for cleanup
  const createdBlobUrlsRef = useRef<string[]>([]);

  // read state
  const [isRead, setIsRead] = useState(false);
  useEffect(() => {
    if (latest?.id !== undefined) {
      const lastRead = localStorage.getItem(LAST_READ_KEY);
      setIsRead(String(lastRead) === String(latest.id));
    }
  }, [latest?.id]);

  useEffect(() => {
    document.title = `${
      latest && !isRead ? "Broadcast & Reports • New" : "Broadcast & Reports"
    } | VaultPro`;
    const descContent =
      "Latest admin broadcast with banner and downloadable report for your account.";
    let meta = document.querySelector(
      'meta[name="description"]'
    ) as HTMLMetaElement | null;
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }
    meta.content = descContent;
  }, [isRead, latest?.id]);

  // cleanup blob urls on unmount
  useEffect(() => {
    return () => {
      createdBlobUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      createdBlobUrlsRef.current = [];
    };
  }, []);

  async function openViewer(url?: string) {
    if (!url) return;
    const ext = extFromUrl(url);
    const isPdf = ext === "pdf";
    const isImage = [
      "jpg",
      "jpeg",
      "png",
      "gif",
      "webp",
      "bmp",
      "avif",
    ].includes(ext);

    // If it's an image and cross-origin, don't blob-fetch (avoids CORS/CORP issues)
    if (isImage && !isSameOrigin(url)) {
      setViewerUrl(url);
      viewerTypeRef.current = "image";
      setViewerOpen(true);
      return;
    }

    try {
      const blob = await fetchAsBlob(url);
      const blobUrl = URL.createObjectURL(blob);
      createdBlobUrlsRef.current.push(blobUrl);
      setViewerUrl(blobUrl);
      viewerTypeRef.current = isPdf ? "pdf" : isImage ? "image" : "other";
      setViewerOpen(true);
    } catch {
      // last resort: open the original URL (may still be blocked if server sets CORP)
      setViewerUrl(url);
      viewerTypeRef.current = isImage ? "image" : isPdf ? "pdf" : "other";
      setViewerOpen(true);
    }
  }

  async function downloadResource(url: string, suggestedName?: string) {
    if (!url) return;
    try {
      if (url.startsWith("blob:")) {
        const a = document.createElement("a");
        a.href = url;
        a.download = suggestedName ?? "download";
        a.rel = "noopener";
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }
      // fetch actual resource as blob (no cookies → fewer CORS constraints)
      const blob = await fetchAsBlob(url);
      const blobUrl = URL.createObjectURL(blob);
      createdBlobUrlsRef.current.push(blobUrl);

      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = suggestedName ?? fileNameFromUrl(url);
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();

      setTimeout(() => {
        try {
          URL.revokeObjectURL(blobUrl);
          createdBlobUrlsRef.current = createdBlobUrlsRef.current.filter(
            (u) => u !== blobUrl
          );
        } catch {}
      }, 15_000);
    } catch {
      // fallback: open in new tab
      toast({
        title: "Downloading",
        description: "Opening link so you can download the file.",
      });
      window.open(url, "_blank", "noopener");
    }
  }

  function handleMarkLatestRead(checked: boolean) {
    if (!latest) return;
    if (checked) {
      localStorage.setItem(LAST_READ_KEY, String(latest.id));
      setIsRead(true);
    } else {
      localStorage.removeItem(LAST_READ_KEY);
      setIsRead(false);
    }
  }

  const pillClass = `inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ring-1 ${
    isRead
      ? "bg-success/15 text-success ring-success/30"
      : "bg-primary/15 text-primary ring-primary/30"
  }`;

  return (
    <div>
      <header className="mb-8">
        <div className="mx-auto max-w-4xl px-2 sm:px-0">
          <div className="flex items-center gap-3">
            <Megaphone className="h-6 w-6 text-primary" aria-hidden />
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Broadcast & Reports
            </h1>
            {latest && !isRead && (
              <span className="inline-flex items-center rounded-full bg-primary/20 text-primary text-xs px-2 py-0.5 ring-1 ring-primary/30">
                New
              </span>
            )}
          </div>
          <p className="mt-2 text-sm text-muted-foreground max-w-2xl">
            Read the latest admin broadcast (with banner) and download the
            attached report.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-3xl pb-8">
        {(isLoading || isFetching) && (
          <div className="space-y-6">
            {[0, 1, 2].map((i) => (
              <Card
                key={i}
                className="backdrop-blur-xl bg-card/80 border border-border/50 shadow-xl"
              >
                <CardHeader className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-block h-6 w-24 rounded-full bg-primary/15" />
                  </div>
                  <Skeleton className="h-7 w-2/3" />
                  <Skeleton className="h-40 sm:h-56 w-full rounded-lg" />
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    <Skeleton className="h-4 w-40" />
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Skeleton className="h-16 w-full" />
                  <div className="space-y-2">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-11/12" />
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <Skeleton className="h-10 w-36" />
                    <Skeleton className="h-10 w-48" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {!isLoading && isError && (
          <div className="space-y-4 ">
            <Card className="border-border">
              <CardContent className="p-8 sm:p-10 md:p-12 text-center">
                <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-base sm:text-lg font-semibold text-foreground mb-2">
                  Unable to load reports
                </h3>
                <p className="text-muted-foreground">
                  There was a problem loading reports. Try refreshing.
                </p>
              </CardContent>
            </Card>

            <div className="flex justify-center">
              <Button variant="default" onClick={() => refetch()}>
                Refresh
              </Button>
            </div>
          </div>
        )}

        {!isLoading && !isError && posts.length === 0 && (
          <div className="space-y-4">
            <Card className="border-border">
              <CardContent className="p-8 sm:p-10 md:p-12 text-center">
                <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-base sm:text-lg font-semibold text-foreground mb-2">
                  No Reports Yet
                </h3>
                <p className="text-muted-foreground mb-6">
                  Please check back later for Reports.
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {posts.length > 0 && (
          <div className="space-y-6">
            {posts.map((post, idx) => {
              const isTop = idx === 0;
              // Banner URL now comes directly from API/transform
              const bannerUrl = post.bannerUrl;

              return (
                <Card
                  key={post.id}
                  className="relative backdrop-blur-xl bg-card/80 border border-border/50 shadow-xl"
                >
                  {isTop && (
                    <div className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-primary/10" />
                  )}
                  <CardHeader>
                    {isTop && (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ring-1 ${
                              isRead
                                ? "bg-success/15 text-success ring-success/30"
                                : "bg-primary/15 text-primary ring-primary/30"
                            }`}
                            aria-live="polite"
                          >
                            Latest Update
                          </span>
                        </div>
                        <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                          <Checkbox
                            id="mark-read"
                            checked={isRead}
                            onCheckedChange={(v) =>
                              handleMarkLatestRead(Boolean(v))
                            }
                            aria-label="Mark as read"
                          />
                          Mark as read
                        </label>
                      </div>
                    )}

                    <CardTitle className="text-2xl sm:text-3xl">
                      {post.title}
                    </CardTitle>

                    {/* BANNER PREVIEW */}
                    <div className="mt-1">
                      <BannerImage
                        url={bannerUrl}
                        alt={`${post.title} banner`}
                        onClick={
                          bannerUrl ? () => openViewer(bannerUrl) : undefined
                        }
                      />
                    </div>

                    <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="h-4 w-4" aria-hidden />
                      <time dateTime={new Date(post.createdAt).toISOString()}>
                        {formatDistanceToNow(new Date(post.createdAt), {
                          addSuffix: true,
                        })}
                      </time>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-6">
                    <article className="prose prose-invert max-w-none leading-relaxed">
                      <p className="text-base text-muted-foreground whitespace-pre-wrap">
                        {post.summary}
                      </p>
                    </article>

                    {/* FILE SECTION */}
                    <section aria-label="Report files" className="space-y-3">
                      <h3 className="text-sm font-medium text-foreground">
                        Attachments
                      </h3>

                      {post.hasFiles ? (
                        <div className="space-y-2">
                          {post.files.map((f, i) => {
                            const isFileImage = f.isImage;
                            const isFilePdf = f.isPdf;
                            return (
                              <div
                                key={`${post.id}-${i}-${f.url}`}
                                className="flex items-center justify-between gap-3 p-3 rounded border border-border/40 bg-muted/20"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="h-10 w-10 flex items-center justify-center rounded-md bg-background border">
                                    {iconForType(f.ext)}
                                  </div>
                                  <div className="min-w-0">
                                    <p
                                      className="text-sm font-medium truncate max-w-[320px]"
                                      title={f.name}
                                    >
                                      {f.name}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      {f.ext ? f.ext.toUpperCase() : "FILE"}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  {isFileImage && (
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      onClick={() => openViewer(f.url)}
                                    >
                                      <ImageIcon className="h-4 w-4 mr-2" />
                                      Preview
                                    </Button>
                                  )}
                                  <Button
                                    className="hover:shadow-lg"
                                    size="sm"
                                    variant="default"
                                    onClick={() =>
                                      downloadResource(f.url, f.name)
                                    }
                                  >
                                    <Download className="h-4 w-4 mr-2" />
                                    Download
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          No attachments.
                        </p>
                      )}
                    </section>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Detail dialog */}
        <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
          <DialogContent className="sm:max-w-lg">
            {selectedPost && (
              <>
                <DialogHeader>
                  <DialogTitle className="pr-8">
                    {selectedPost.title}
                  </DialogTitle>
                  <DialogDescription>
                    {new Date(selectedPost.createdAt).toLocaleString()}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 mt-2">
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {selectedPost.summary}
                  </p>

                  <BannerImage
                    url={selectedPost.bannerUrl}
                    alt={`${selectedPost.title} banner`}
                    onClick={
                      selectedPost.bannerUrl
                        ? () => openViewer(selectedPost.bannerUrl)
                        : undefined
                    }
                  />

                  <div className="space-y-2">
                    <h4 className="text-sm font-medium">Attachments</h4>
                    {selectedPost.files.length ? (
                      <div className="space-y-2">
                        {selectedPost.files.map((f, i) => (
                          <div
                            key={`${selectedPost.id}-${i}-${f.url}`}
                            className="flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3">
                              <div className="h-8 w-8 flex items-center justify-center rounded-md bg-muted">
                                {iconForType(f.ext)}
                              </div>
                              <div>
                                <p
                                  className="text-sm truncate max-w-[240px]"
                                  title={f.name}
                                >
                                  {f.name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {f.ext ? f.ext.toUpperCase() : "FILE"}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {f.isImage && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => openViewer(f.url)}
                                >
                                  Preview
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="default"
                                onClick={() => downloadResource(f.url, f.name)}
                              >
                                <Download className="h-4 w-4 mr-2" />
                                Download
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        No attachments.
                      </p>
                    )}
                  </div>
                </div>

                <DialogFooter className="mt-4">
                  <DialogClose asChild>
                    <Button variant="secondary">Close</Button>
                  </DialogClose>
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>
      </main>

      {/* Simple viewer dialog for images / pdf */}
      <Dialog open={viewerOpen} onOpenChange={setViewerOpen}>
        <DialogContent className="sm:max-w-3xl [&>button:last-of-type]:hidden">
          {viewerTypeRef.current === "image" && viewerUrl && (
            <img
              src={viewerUrl}
              alt="Preview"
              className="max-h-[75vh] w-full object-contain rounded"
              crossOrigin="anonymous"
            />
          )}
          {viewerTypeRef.current === "pdf" && viewerUrl && (
            <iframe
              src={viewerUrl}
              className="w-full h-[75vh] rounded"
              title="PDF Preview"
            />
          )}
          {viewerTypeRef.current === "other" && (
            <p className="text-sm text-muted-foreground">
              Preview not available.
            </p>
          )}
          <DialogFooter className="mt-2">
            {viewerUrl && (
              <Button
                onClick={() => downloadResource(viewerUrl)}
                variant="default"
                size="sm"
              >
                <Download className="h-4 w-4 mr-2" />
                Download
              </Button>
            )}
            <DialogClose asChild>
              <Button variant="secondary" size="sm">
                Close
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
