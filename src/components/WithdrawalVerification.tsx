import { useEffect, useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Upload,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  Shield,
  ExternalLink,
  Loader2,
  X,
  Trash2,
  Image as ImageIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

interface WithdrawalVerificationProps {
  withdrawal: {
    id: string;
    amount: number;
    status: string;
    verificationAttempts?: number;
    screenshotUrl?: string;
    adminProofUrl?: string;
    verificationDeadline?: string;
    isBlocked?: boolean;
    txIdRaw?: string | number;
  };
  onUploadScreenshot: (file: File) => Promise<{ success: boolean }>;
  onVerificationComplete?: (
    action: "client_uploaded" | "admin_approved" | "approve_final" | "reject"
  ) => Promise<{ success: boolean }>;
  pendingUploadsCount: number;
}

const isMobileDevice = () => {
  if (typeof window !== "undefined") {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );
  }
  return false;
};

const MAX_PENDING_UPLOADS = 3;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB in bytes

// Upload Modal Component
interface UploadModalProps {
  isOpen: boolean;
  progress: number;
  fileName?: string;
  fileSize?: string;
}

const UploadModal = ({
  isOpen,
  progress,
  fileName,
  fileSize,
}: UploadModalProps) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      {/* Modal */}
      <div className="relative bg-white rounded-lg shadow-2xl w-full max-w-sm sm:max-w-md animate-in fade-in-0 zoom-in-95 duration-200">
        <div className="p-4 sm:p-6">
          <div className="mb-4 sm:mb-6">
            <div className="text-center mb-2">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900">
                Uploading image
              </h2>
            </div>
            {fileName && (
              <div className="text-center">
                <p className="text-xs sm:text-sm text-gray-600 truncate px-2">
                  {fileName}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col items-center justify-center space-y-4 sm:space-y-6">
            {/* Simple spinner */}
            <div className="relative">
              <Loader2 className="h-12 w-12 sm:h-16 sm:w-16 text-primary animate-spin" />
            </div>

            {/* Simple "Please wait..." text */}
            <div className="text-center text-sm sm:text-base text-gray-600 font-medium">
              Please wait<span className="animate-pulse">...</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Main Component
const WithdrawalVerification = ({
  withdrawal,
  onUploadScreenshot,
  onVerificationComplete,
  pendingUploadsCount,
}: WithdrawalVerificationProps) => {
  const { toast } = useToast();
  const status = (withdrawal?.status || "").toUpperCase();

  // Upload states
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadModalProgress, setUploadModalProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedImage, setUploadedImage] = useState<string>(
    withdrawal.screenshotUrl || ""
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [hasServerUpload, setHasServerUpload] = useState<boolean>(() => {
    const serverHasUrl = Boolean(withdrawal?.screenshotUrl);
    const statusIndicatesClientUploaded = [
      "REVIEW",
      "APPROVED",
      "COMPLETE",
    ].includes((withdrawal?.status || "").toUpperCase());
    return serverHasUrl || statusIndicatesClientUploaded;
  });

  const [adminImgError, setAdminImgError] = useState(false);
  const [adminImgLoading, setAdminImgLoading] = useState(false);
  const [isAdminProofOpen, setIsAdminProofOpen] = useState(false);

  // File info for modal
  const [fileInfo, setFileInfo] = useState<{
    name: string;
    size: string;
  } | null>(null);

  // Abort controller
  const abortControllerRef = useRef<AbortController | null>(null);

  // Format file size
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  // Check if file is valid (size and type)
  const isValidFile = (file: File): { valid: boolean; message?: string } => {
    // Check file size
    if (file.size > MAX_FILE_SIZE) {
      return {
        valid: false,
        message: `File size must be less than 5MB. Selected file is ${formatFileSize(
          file.size
        )}.`,
      };
    }

    // Check file type (image files)
    const validImageTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/gif",
      "image/webp",
      "image/bmp",
      "image/svg+xml",
    ];

    if (!validImageTypes.includes(file.type.toLowerCase())) {
      return {
        valid: false,
        message:
          "Please select a valid image file (JPEG, PNG, GIF, WebP, BMP, SVG).",
      };
    }

    return { valid: true };
  };

  // Handle file selection with validation
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;

    if (!file) return;

    // Validate file
    const validation = isValidFile(file);
    if (!validation.valid) {
      toast({
        title: "Invalid File",
        description: validation.message,
        variant: "destructive",
        duration: 5000,
      });

      // Reset file input
      event.target.value = "";
      return;
    }

    setSelectedFile(file);

    // Set file info for modal
    setFileInfo({
      name: file.name,
      size: formatFileSize(file.size),
    });

    // Preview image
    const reader = new FileReader();
    reader.onload = (e) => {
      setUploadedImage(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Clear selected image
  const handleClearImage = () => {
    setSelectedFile(null);
    setUploadedImage("");
    setFileInfo(null);

    // Reset file input
    const fileInput = document.getElementById(
      `screenshot-upload-${withdrawal.id}`
    ) as HTMLInputElement;
    if (fileInput) {
      fileInput.value = "";
    }
  };

  // Enhanced handleUpload with proper rounding
  const handleUpload = async () => {
    // Validation
    if (!selectedFile) {
      toast({
        title: "No File Selected",
        description: "Please select an image file to upload.",
        variant: "destructive",
      });
      return;
    }

    // Validate file again before upload
    const validation = isValidFile(selectedFile);
    if (!validation.valid) {
      toast({
        title: "Invalid File",
        description: validation.message,
        variant: "destructive",
        duration: 5000,
      });
      return;
    }

    if (hasServerUpload) {
      toast({
        title: "Already Uploaded",
        description: "Proof has already been uploaded.",
        variant: "destructive",
      });
      return;
    }

    if (isUploading) {
      toast({
        title: "Upload in Progress",
        description: "Please wait for the current upload to complete.",
        variant: "destructive",
      });
      return;
    }

    // Create abort controller
    abortControllerRef.current = new AbortController();

    // Show modal immediately
    setShowUploadModal(true);
    setIsUploading(true);
    setUploadProgress(0);
    setUploadModalProgress(0);

    const startTime = Date.now();
    let uploadSuccess = false;
    let progressInterval: NodeJS.Timeout;

    try {
      // Calculate simulated progress based on file size
      const fileSizeKB = selectedFile.size / 1024;
      const simulatedUploadSpeed = 500; // 500 KB/s for simulation
      const simulatedTime = Math.max(
        3000, // Minimum 3 seconds
        (fileSizeKB / simulatedUploadSpeed) * 1000
      );

      // Fixed progress simulation with proper rounding
      progressInterval = setInterval(() => {
        setUploadProgress((prev) => {
          let increment;
          if (prev < 30) {
            increment = 3; // Slow start
          } else if (prev < 70) {
            // Generate random increment between 4 and 7, rounded to nearest integer
            increment = Math.round(4 + Math.random() * 3);
          } else if (prev < 90) {
            // Generate random increment between 2 and 4, rounded to nearest integer
            increment = Math.round(2 + Math.random() * 2);
          } else {
            increment = 1; // Very slow at the end
          }

          // Round to nearest whole number to avoid decimal percentages
          const newProgress = Math.min(95, prev + increment);
          const roundedProgress = Math.round(newProgress);
          setUploadModalProgress(roundedProgress);
          return roundedProgress;
        });
      }, 300);

      // Simulate network delay for realistic UX
      await new Promise((resolve) => setTimeout(resolve, simulatedTime));

      // Actual upload
      const res = await onUploadScreenshot(selectedFile);

      // Clear interval
      clearInterval(progressInterval);
      uploadSuccess = res?.success === true;

      // Complete progress
      setUploadProgress(100);
      setUploadModalProgress(100);

      // Ensure minimum 2.5 seconds of visible upload time
      const elapsed = Date.now() - startTime;
      const remainingTime = Math.max(0, 2500 - elapsed);

      if (remainingTime > 0) {
        await new Promise((resolve) => setTimeout(resolve, remainingTime));
      }

      if (uploadSuccess) {
        setHasServerUpload(true);
        setSelectedFile(null);
        setFileInfo(null);

        // Show success toast
        toast({
          title: "Upload Successful",
          description: "Your proof has been uploaded successfully.",
          variant: "default",
        });

        // Close modal after success
        setTimeout(() => {
          setShowUploadModal(false);
        }, 2000);
      } else {
        toast({
          title: "Upload Failed",
          description: "Failed to upload proof. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      // Clear interval on error
      if (progressInterval) {
        clearInterval(progressInterval);
      }

      // Show error toast
      toast({
        title: "Upload Failed",
        description: error?.message || "An error occurred during upload.",
        variant: "destructive",
      });

      // Reset progress on error
      setUploadProgress(0);
      setUploadModalProgress(0);
    } finally {
      // Clean up
      setIsUploading(false);
      abortControllerRef.current = null;

      // Auto-close modal after a delay if still open (error case)
      setTimeout(() => {
        if (showUploadModal && !uploadSuccess) {
          setShowUploadModal(false);
          setUploadProgress(0);
          setUploadModalProgress(0);
        }
      }, 3000);
    }
  };

  // Cancel upload
  const handleCancelUpload = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsUploading(false);
    setShowUploadModal(false);
    setUploadProgress(0);
    setUploadModalProgress(0);
    setFileInfo(null);

    toast({
      title: "Upload Cancelled",
      description: "The upload has been cancelled.",
      variant: "default",
    });
  };

  // Other helper functions
  const handleVerificationComplete = async () => {
    if (onVerificationComplete) {
      await onVerificationComplete("client_uploaded");
    }
  };

  const getStatusIcon = () => {
    if (status === "APPROVED")
      return <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-success" />;
    if (status === "REVIEW")
      return <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-warning" />;
    if (status === "ADMIN_PROOF_UPLOADED")
      return <Shield className="w-4 h-4 sm:w-5 sm:h-5" />;
    if (status === "PENDING")
      return <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-muted-foreground" />;
    if (status === "REJECTED")
      return <XCircle className="w-4 h-4 sm:w-5 sm:h-5 text-destructive" />;
    return <Upload className="w-4 h-4 sm:w-5 sm:h-5" />;
  };

  const getStatusBadge = () => {
    switch (status) {
      case "APPROVED":
        return "bg-success/10 text-success border-success/20";
      case "REVIEW":
      case "ADMIN_PROOF_UPLOADED":
        return "bg-warning/10 text-warning border-warning/20";
      case "PENDING":
        return "bg-muted/10 text-muted-foreground border-muted/20";
      case "REJECTED":
        return "bg-destructive/10 text-destructive border-destructive/20";
      default:
        return "bg-muted text-muted-foreground border-border";
    }
  };

  const statusLabel = () => {
    switch (status) {
      case "APPROVED":
        return "Completed";
      case "REVIEW":
        return "Under Admin Review";
      case "ADMIN_PROOF_UPLOADED":
        return "Admin Proof Uploaded";
      case "PENDING":
        return "Awaiting Admin Approval";
      case "REJECTED":
        return "Rejected";
      default:
        return "Pending";
    }
  };

  const progressValue = () => {
    if (isUploading) return Math.round(uploadProgress);
    switch (status) {
      case "APPROVED":
        return 100;
      case "REVIEW":
        return 80;
      case "ADMIN_PROOF_UPLOADED":
        return uploadedImage ? 60 : 40;
      case "PENDING":
        return 0;
      case "REJECTED":
        return 0;
      default:
        return 0;
    }
  };

  // Counter display
  const showPendingStrip = status === "ADMIN_PROOF_UPLOADED";
  const safeCount = Math.max(
    0,
    Math.min(pendingUploadsCount, MAX_PENDING_UPLOADS)
  );
  const remaining = Math.max(0, MAX_PENDING_UPLOADS - safeCount);
  const stripText = `(${safeCount}/${MAX_PENDING_UPLOADS}) ${remaining} remaining`;

  // Show upload UI only when admin has uploaded proof AND user has NOT uploaded yet
  const showUploadSection =
    status === "ADMIN_PROOF_UPLOADED" &&
    !hasServerUpload &&
    !withdrawal.screenshotUrl;

  const getPendingUploadsColor = () => {
    if (safeCount >= 3) return "text-destructive";
    if (safeCount >= 2) return "text-warning";
    return "text-success";
  };

  return (
    <>
      {/* Upload Modal */}
      <UploadModal
        isOpen={showUploadModal}
        progress={uploadModalProgress}
        fileName={fileInfo?.name}
        fileSize={fileInfo?.size}
      />

      <Card className="card-premium">
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="flex items-center text-xl gap-2 sm:text-2xl">
            {getStatusIcon()}
            <span>Withdrawal Verification</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 space-y-4 sm:space-y-6">
          {/* Details */}
          <div className="p-3 sm:p-4 bg-muted/20 rounded-lg">
            <div className="flex flex-row justify-between sm:items-center gap-2 mb-2">
              <span className="text-md sm:text-md text-muted-foreground">
                Withdrawal Amount
              </span>
              <span className="font-bold text-base sm:text-lg">
                ${withdrawal.amount.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Status */}
          <div className="space-y-3 sm:space-y-4">
            <div className="flex flex-row sm:items-center justify-between gap-2">
              <span className="font-medium text-md sm:text-base">
                Verification Progress
              </span>
              <Badge className={cn("border w-fit text-sm ", getStatusBadge())}>
                {statusLabel()}
              </Badge>
            </div>
            <div className="space-y-2">
              <Progress
                value={progressValue()}
                className="h-2 transition-all duration-500"
              />
              <div className="flex justify-between text-sm text-muted-foreground overflow-hidden">
                <span className="truncate">Request</span>
                <span className="truncate">Admin Approval</span>
                <span className="truncate">Client Proof</span>
                <span className="truncate hidden sm:inline">Admin Review</span>
                <span className="truncate">Complete</span>
              </div>
            </div>
          </div>

          {/* Admin proof preview */}
          {status === "ADMIN_PROOF_UPLOADED" && withdrawal.adminProofUrl && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-success" />
                <span className="font-medium text-success text-lg sm:text-base">
                  Payment Proof Available
                </span>
              </div>

              {!adminImgError ? (
                <>
                  <button
                    type="button"
                    onClick={() => setIsAdminProofOpen(true)}
                    className="relative border rounded-md p-2 bg-muted/10 overflow-hidden w-full text-left group"
                  >
                    <div
                      className={cn(
                        "absolute inset-0 flex items-center justify-center transition-opacity pointer-events-none",
                        {
                          "opacity-0": !adminImgLoading,
                          "opacity-100": adminImgLoading,
                        }
                      )}
                    >
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="w-6 h-6 sm:w-8 sm:h-8 text-muted-foreground animate-spin" />
                        <span className="text-xs text-muted-foreground">
                          Loading proof
                        </span>
                      </div>
                    </div>

                    <img
                      src={withdrawal.adminProofUrl}
                      alt="Admin payment proof"
                      className="w-full max-h-48 sm:max-h-60 object-contain rounded transition-transform duration-500 group-hover:scale-105"
                      onError={() => setAdminImgError(true)}
                      onLoad={() => setAdminImgLoading(false)}
                      crossOrigin="anonymous"
                    />

                    <div className="absolute bottom-2 right-2 bg-background/80 backdrop-blur px-2 py-1 rounded text-xs text-muted-foreground flex items-center gap-1">
                      <ExternalLink className="w-3 h-3" />
                      <span>Click to view</span>
                    </div>
                  </button>

                  {/* Fullscreen modal for admin proof */}
                  <Dialog
                    open={isAdminProofOpen}
                    onOpenChange={(open) => setIsAdminProofOpen(open)}
                  >
                    <DialogContent className="max-w-5xl w-full max-h-[90vh] p-2 sm:p-4">
                      <DialogHeader>
                        <DialogTitle className="text-base sm:text-lg">
                          Admin Payment Proof
                        </DialogTitle>
                      </DialogHeader>
                      <div className="w-full h-full flex items-center justify-center p-2 relative min-h-[300px">
                        <div
                          className={cn(
                            "absolute inset-0 flex items-center justify-center transition-opacity duration-300",
                            {
                              "opacity-100 pointer-events-auto":
                                adminImgLoading,
                              "opacity-0 pointer-events-none": !adminImgLoading,
                            }
                          )}
                        >
                          <div className="flex flex-col items-center gap-3">
                            <Loader2 className="w-8 h-8 sm:w-10 sm:h-10 text-muted-foreground animate-spin" />
                            <span className="text-sm text-muted-foreground">
                              Loading full-size image...
                            </span>
                          </div>
                        </div>

                        {/* Image with error handling */}
                        <img
                          src={withdrawal.adminProofUrl}
                          alt="Admin payment proof full view"
                          className="max-h-[70vh] sm:max-h-[80vh] w-auto object-contain rounded-md"
                          crossOrigin="anonymous"
                          onLoad={() => setAdminImgLoading(false)}
                          onError={(e) => {
                            setAdminImgLoading(false);
                            // You could add error handling here for modal too
                          }}
                        />
                      </div>
                    </DialogContent>
                  </Dialog>
                </>
              ) : (
                <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
                  <div className="flex flex-col items-center gap-3 text-center">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6 text-destructive" />
                      <span className="text-sm font-medium text-destructive">
                        {adminImgLoading
                          ? "Loading payment proof..."
                          : "Failed to load payment proof"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {adminImgLoading
                        ? "Please wait while we try to load the image..."
                        : "The payment proof image could not be loaded. You can try again or open it directly."}
                    </p>

                    {/* Show loader when retrying, buttons when not loading */}
                    {adminImgLoading ? (
                      <div className="flex items-center gap-2 p-3">
                        <Loader2 className="w-5 h-5 animate-spin text-destructive" />
                        <span className="text-sm text-destructive font-medium">
                          Attempting to load image...
                        </span>
                      </div>
                    ) : (
                      <div className="flex gap-3 mt-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={async () => {
                            // Set loading state but DON'T clear error yet
                            setAdminImgLoading(true);

                            // Create a new image element to test loading
                            const testImage = new Image();
                            const timestamp = new Date().getTime();
                            const imageUrl = `${withdrawal.adminProofUrl}?t=${timestamp}`;

                            // Set timeout for image load (10 seconds)
                            const timeoutId = setTimeout(() => {
                              testImage.onload = null;
                              testImage.onerror = null;
                              setAdminImgLoading(false);
                              setAdminImgError(true);
                              toast({
                                title: "Timeout",
                                description:
                                  "Image took too long to load. Please try again.",
                                variant: "destructive",
                              });
                            }, 10000);

                            // Load the image
                            testImage.src = imageUrl;

                            // Clear timeout if image loads
                            testImage.onload = () => {
                              clearTimeout(timeoutId);
                              setAdminImgLoading(false);
                              setAdminImgError(false); // Clear error only on success
                            };

                            testImage.onerror = () => {
                              clearTimeout(timeoutId);
                              setAdminImgLoading(false);
                              setAdminImgError(true); // Keep error state on failure
                            };
                          }}
                          className="flex items-center gap-2 min-w-[120px] justify-center"
                        >
                          <Loader2 className="w-3 h-3" />
                          Retry Loading
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {!hasServerUpload && (
                <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg">
                  <p className="text-xs sm:text-sm text-primary font-medium">
                    Next Step:
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Please check your wallet and upload a screenshot of the
                    received payment for verification.
                  </p>
                  <div className="mt-2 flex items-center gap-1 text-sm text-muted-foreground">
                    <ImageIcon className="w-3 h-3 " />
                    <span>
                      Max file size: 5MB • Supported formats: JPEG, PNG, GIF,
                      WebP, BMP, SVG
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Pending uploads strip */}
          {showPendingStrip && !hasServerUpload && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 bg-muted/20 rounded-lg gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className={cn("w-4 h-4", getPendingUploadsColor())}
                />
                <span className="font-medium">Pending Screenshot Uploads</span>
              </div>
              <span
                className={cn("font-bold text-sm", getPendingUploadsColor())}
              >
                {stripText}
              </span>
            </div>
          )}

          {/* Confirmation message when uploaded */}
          {status === "ADMIN_PROOF_UPLOADED" && hasServerUpload && (
            <div className="p-3 sm:p-4 bg-success/10 border border-success/20 rounded-lg">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-success" />
                <span className="font-medium text-success text-sm sm:text-base">
                  Proof Uploaded Successfully
                </span>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                Your payment confirmation has been submitted and is awaiting
                admin review.
              </p>
            </div>
          )}

          {/* Awaiting admin approval */}
          {status === "PENDING" && (
            <div className="p-4 bg-muted/10 border border-muted/20 rounded-lg text-center">
              <Clock className="w-8 h-8 sm:w-12 sm:h-12 text-muted-foreground mx-auto mb-3 sm:mb-4" />
              <h4 className="font-medium text-muted-foreground text-md sm:text-base mb-2">
                Awaiting Admin Approval
              </h4>
              <p className="text-sm sm:text-sm text-muted-foreground">
                Your withdrawal request is being reviewed by our admin team.
                You'll receive notification once approved.
              </p>
            </div>
          )}

          {/* Upload section */}
          {showUploadSection && (
            <div className="space-y-4">
              <div className="p-3 sm:p-4 bg-primary/5 border border-primary/20 rounded-lg">
                <h4 className="font-medium text-primary text-sm sm:text-base mb-2">
                  Required: Payment Confirmation
                </h4>
                <p className="text-sm  text-muted-foreground">
                  Please upload a screenshot showing that you received the
                  withdrawal amount in your wallet. This helps us verify the
                  transaction was completed successfully.
                </p>
                <div className="mt-2 flex items-center gap-1 text-sm text-muted-foreground">
                  <ImageIcon className="w-3 h-3" />
                  <span>
                    Max file size: 5MB • Supported formats: JPEG, PNG, GIF,
                    WebP, BMP, SVG
                  </span>
                </div>
              </div>

              {uploadedImage ? (
                <div className="space-y-4">
                  <div className="relative border-2 border-dashed border-border rounded-lg p-3 sm:p-4">
                    <div className="relative group">
                      <img
                        src={uploadedImage}
                        alt="Uploaded proof preview"
                        className="max-h-40 sm:max-h-48 mx-auto rounded-lg transition-shadow duration-300 shadow-sm"
                      />
                      <button
                        onClick={handleClearImage}
                        className="absolute top-2 right-2 bg-white/90 hover:bg-white p-1.5 sm:p-2 rounded-full shadow-lg transition-all hover:scale-110 group-hover:opacity-100 opacity-90"
                        title="Remove image"
                        type="button"
                      >
                        <Trash2 className="h-3 w-3 sm:h-4 sm:w-4 text-destructive" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between text-sm gap-3">
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded bg-primary/10 flex items-center justify-center">
                        <span className="text-xs font-medium text-primary">
                          {selectedFile?.name.split(".").pop()?.toUpperCase()}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate max-w-[150px] sm:max-w-[180px]">
                          {selectedFile?.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {selectedFile && formatFileSize(selectedFile.size)}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleClearImage}
                      className="flex items-center gap-2 w-full sm:w-auto mt-2 sm:mt-0"
                    >
                      <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
                      Change Image
                    </Button>
                  </div>

                  {onVerificationComplete && (
                    <Button
                      onClick={handleVerificationComplete}
                      className="w-full gradient-primary text-white h-9 sm:h-10"
                      disabled={isUploading}
                    >
                      Confirm & Submit for Review
                    </Button>
                  )}

                  {!hasServerUpload && (
                    <Button
                      onClick={handleUpload}
                      disabled={isUploading}
                      className="w-full gradient-primary text-white h-9 sm:h-10"
                    >
                      {isUploading ? (
                        <div className="flex items-center justify-center gap-2">
                          <Loader2 className="h-3 w-3 sm:h-4 sm:w-4 animate-spin" />
                          <span className="text-xs sm:text-sm">
                            Uploading... {uploadProgress}%
                          </span>
                        </div>
                      ) : (
                        "Upload Proof"
                      )}
                    </Button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="border-2 border-dashed border-border rounded-lg p-6 sm:p-8 text-center transition-shadow hover:shadow-lg relative">
                    <Upload className="w-8 h-8 sm:w-12 sm:h-12 text-muted-foreground mx-auto mb-3 sm:mb-4" />
                    <Label
                      htmlFor={`screenshot-upload-${withdrawal.id}`}
                      className="cursor-pointer"
                    >
                      <span className="text-primary font-medium text-sm sm:text-base">
                        Click to upload screenshot
                      </span>
                      <span className="text-muted-foreground">
                        {" "}
                        or drag and drop
                      </span>
                    </Label>
                    <Input
                      id={`screenshot-upload-${withdrawal.id}`}
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/gif,image/webp,image/bmp,image/svg+xml"
                      onChange={handleFileSelect}
                      className="hidden"
                      disabled={hasServerUpload || isUploading}
                    />
                    <p className="text-xs text-muted-foreground mt-2">
                      PNG, JPG up to 5MB
                    </p>
                  </div>

                  {selectedFile && !hasServerUpload && (
                    <>
                      <div className="p-3 bg-muted/10 rounded-lg">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div className="h-10 w-10 rounded bg-primary/10 flex items-center justify-center">
                              <span className="text-xs font-medium text-primary">
                                {selectedFile.name
                                  .split(".")
                                  .pop()
                                  ?.toUpperCase()}
                              </span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate max-w-[150px] sm:max-w-[200px]">
                                {selectedFile.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {formatFileSize(selectedFile.size)}
                              </p>
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleClearImage}
                            disabled={isUploading}
                            className="flex items-center gap-1 mt-2 sm:mt-0 w-full sm:w-auto"
                          >
                            <X className="h-3 w-3 sm:h-4 sm:w-4" />
                            Clear
                          </Button>
                        </div>
                      </div>

                      <Button
                        onClick={handleUpload}
                        disabled={isUploading}
                        className="w-full gradient-primary text-white h-9 sm:h-10"
                      >
                        {isUploading ? (
                          <div className="flex items-center justify-center gap-2">
                            <Loader2 className="h-3 w-3 sm:h-4 sm:w-4 animate-spin" />
                            <span className="text-xs sm:text-sm">
                              Uploading... {uploadProgress}%
                            </span>
                          </div>
                        ) : (
                          "Upload Proof"
                        )}
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Review state */}
          {status === "REVIEW" && (
            <div className="p-3 sm:p-4 bg-warning/10 border border-warning/20 rounded-lg">
              <div className="flex items-start gap-2 sm:gap-3">
                <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-warning mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium text-warning text-sm sm:text-base">
                    Under Admin Review
                  </p>
                  <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                    We'll notify you once the verification is complete.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Approved or Rejected summaries */}
          {status === "APPROVED" && (
            <div className="p-3 sm:p-4 bg-success/10 border border-success/20 rounded-lg flex items-center gap-2">
              <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-success" />
              <span className="text-xs sm:text-sm">
                Withdrawal completed successfully.
              </span>
            </div>
          )}
          {status === "REJECTED" && (
            <div className="p-3 sm:p-4 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center gap-2">
              <XCircle className="w-4 h-4 sm:w-5 sm:h-5 text-destructive" />
              <span className="text-xs sm:text-sm">
                Withdrawal was rejected. Please contact support.
              </span>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
};

export default WithdrawalVerification;
