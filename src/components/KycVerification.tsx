// src/components/profile/KycVerification.tsx
import { useState, useRef, ChangeEvent, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  Clock,
  XCircle,
  Upload,
  Loader2,
  X,
  Image as ImageIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface KycDocument {
  status?: string;
  rejectionReason?: string;
}

interface KycStatusData {
  data?: {
    status?: string;
    documents?: {
      passportFront?: KycDocument;
      passportBack?: KycDocument;
      selfieWithId?: KycDocument;
      utilityBill?: KycDocument;
      address?: {
        submitted?: boolean;
      };
    };
  };
}

interface KycVerificationProps {
  kycStatusData?: KycStatusData;
  refetchKycStatus: () => void;
  uploadKyc: (payload: any) => Promise<any>;
  getKycStatusBadge: (status: string) => string;
  getKycIcon: (status: string) => JSX.Element;
  formatBytes: (bytes: number) => string;
}

export default function KycVerification({
  kycStatusData,
  refetchKycStatus,
  uploadKyc,
  getKycStatusBadge,
  getKycIcon,
  formatBytes,
}: KycVerificationProps) {
  const { toast } = useToast();
  const [passportFrontFile, setPassportFrontFile] = useState<File | null>(null);
  const [passportBackFile, setPassportBackFile] = useState<File | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [utilityBillFile, setUtilityBillFile] = useState<File | null>(null);

  const [passportFrontPreview, setPassportFrontPreview] = useState<
    string | null
  >(null);
  const [passportBackPreview, setPassportBackPreview] = useState<string | null>(
    null
  );
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);
  const [utilityBillPreview, setUtilityBillPreview] = useState<string | null>(
    null
  );

  const passportFrontInputRef = useRef<HTMLInputElement>(null);
  const passportBackInputRef = useRef<HTMLInputElement>(null);
  const selfieInputRef = useRef<HTMLInputElement>(null);
  const utilityBillInputRef = useRef<HTMLInputElement>(null);

  const [address1, setAddress1] = useState("");
  const [address2, setAddress2] = useState("");
  const [city, setCity] = useState("");
  const [stateProv, setStateProv] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("");
  const [postalCodeError, setPostalCodeError] = useState("");

  const [uploadingPassportFront, setUploadingPassportFront] = useState(false);
  const [uploadingPassportBack, setUploadingPassportBack] = useState(false);
  const [uploadingSelfie, setUploadingSelfie] = useState(false);
  const [uploadingUtilityBill, setUploadingUtilityBill] = useState(false);

  const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB

  // Clean up preview URLs when component unmounts or when files change
  useEffect(() => {
    return () => {
      // Cleanup function
      if (passportFrontPreview) URL.revokeObjectURL(passportFrontPreview);
      if (passportBackPreview) URL.revokeObjectURL(passportBackPreview);
      if (selfiePreview) URL.revokeObjectURL(selfiePreview);
      if (utilityBillPreview) URL.revokeObjectURL(utilityBillPreview);
    };
  }, []);

  const mapApiStatus = (s?: string): string => {
    if (!s) return "Not Submitted";
    switch (s.toUpperCase()) {
      case "PENDING":
        return "Pending";
      case "APPROVED":
        return "Approved";
      case "REJECTED":
        return "Rejected";
      case "NOT_SUBMITTED":
        return "Not Submitted";
      default:
        return s;
    }
  };

  const passportFrontStatus = mapApiStatus(
    kycStatusData?.data?.documents?.passportFront?.status
  );
  const passportBackStatus = mapApiStatus(
    kycStatusData?.data?.documents?.passportBack?.status
  );
  const selfieStatus = mapApiStatus(
    kycStatusData?.data?.documents?.selfieWithId?.status
  );
  const utilityBillStatus = mapApiStatus(
    kycStatusData?.data?.documents?.utilityBill?.status
  );

  const addressSubmitted = !!kycStatusData?.data?.documents?.address?.submitted;

  const passportFrontReason =
    kycStatusData?.data?.documents?.passportFront?.rejectionReason ?? "";
  const passportBackReason =
    kycStatusData?.data?.documents?.passportBack?.rejectionReason ?? "";
  const selfieReason =
    kycStatusData?.data?.documents?.selfieWithId?.rejectionReason ?? "";
  const utilityBillReason =
    kycStatusData?.data?.documents?.utilityBill?.rejectionReason ?? "";

  const validateFileSize = (file: File | null): boolean => {
    if (!file) return false;
    if (file.size > MAX_FILE_SIZE) {
      toast({
        variant: "destructive",
        title: "File too large",
        description: `Maximum file size is 2MB. Your file is ${formatBytes(
          file.size
        )}.`,
      });
      return false;
    }
    return true;
  };

  const validatePostalCode = (value: string): boolean => {
    if (value === "") {
      setPostalCodeError("");
      return true;
    }

    const onlyNumbers = /^\d+$/.test(value);
    if (!onlyNumbers) {
      setPostalCodeError("Pincode must contain only numbers");
      return false;
    }

    if (value.length < 4 || value.length > 10) {
      setPostalCodeError("Pincode should be between 4 and 10 digits");
      return false;
    }

    setPostalCodeError("");
    return true;
  };

  const handlePostalCodeChange = (value: string) => {
    const numericValue = value.replace(/\D/g, "");
    setPostalCode(numericValue);
    validatePostalCode(numericValue);
  };

  const handleFileChange = (
    e: ChangeEvent<HTMLInputElement>,
    setFile: (file: File | null) => void,
    setPreview: (preview: string | null) => void
  ) => {
    const file = e.currentTarget.files?.[0] ?? null;

    if (file) {
      if (file.size > MAX_FILE_SIZE) {
        toast({
          variant: "destructive",
          title: "File too large",
          description: `Maximum file size is 2MB. Your file is ${formatBytes(
            file.size
          )}.`,
        });
        e.target.value = "";
        setFile(null);
        setPreview(null);
      } else {
        setFile(file);
        // Create preview URL
        const previewUrl = URL.createObjectURL(file);
        setPreview(previewUrl);
      }
    } else {
      setFile(null);
      setPreview(null);
    }
  };

  // Helper functions to clear each file type
  const clearPassportFront = () => {
    if (passportFrontPreview) {
      URL.revokeObjectURL(passportFrontPreview);
    }
    setPassportFrontFile(null);
    setPassportFrontPreview(null);
    if (passportFrontInputRef.current) {
      passportFrontInputRef.current.value = "";
    }
  };

  const clearPassportBack = () => {
    if (passportBackPreview) {
      URL.revokeObjectURL(passportBackPreview);
    }
    setPassportBackFile(null);
    setPassportBackPreview(null);
    if (passportBackInputRef.current) {
      passportBackInputRef.current.value = "";
    }
  };

  const clearSelfie = () => {
    if (selfiePreview) {
      URL.revokeObjectURL(selfiePreview);
    }
    setSelfieFile(null);
    setSelfiePreview(null);
    if (selfieInputRef.current) {
      selfieInputRef.current.value = "";
    }
  };

  const clearUtilityBill = () => {
    if (utilityBillPreview) {
      URL.revokeObjectURL(utilityBillPreview);
    }
    setUtilityBillFile(null);
    setUtilityBillPreview(null);
    if (utilityBillInputRef.current) {
      utilityBillInputRef.current.value = "";
    }
  };

  const uploadDoc = async (
    file: File | null,
    docType:
      | "PASSPORT_FRONT"
      | "PASSPORT_BACK"
      | "SELFIE_WITH_ID"
      | "UTILITY_BILL",
    setLoadingState: (loading: boolean) => void,
    clearFunction: () => void
  ) => {
    if (!file) {
      toast({
        variant: "default",
        title: "File required",
        description: "Please choose a file before submitting.",
      });
      return;
    }

    if (!validateFileSize(file)) return;

    // Build address for utility bill
    const combinedAddress =
      [address1, address2].filter(Boolean).join(" ") +
      (city ? `, ${city}` : "") +
      (stateProv ? `, ${stateProv}` : "") +
      (postalCode ? `, ${postalCode}` : "") +
      (country ? `, ${country}` : "");
    const cleanedCombinedAddress = combinedAddress.replace(/^,?\s*/, "");

    if (docType === "UTILITY_BILL" && !cleanedCombinedAddress) {
      toast({
        variant: "default",
        title: "Address required",
        description: "Please fill your address fields before uploading.",
      });
      return;
    }

    if (docType === "UTILITY_BILL" && postalCode) {
      if (!validatePostalCode(postalCode)) {
        toast({
          variant: "destructive",
          title: "Invalid Pincode",
          description: "Pincode must contain only numbers.",
        });
        return;
      }
    }

    setLoadingState(true);

    try {
      const payload: any = { file, docType };
      if (docType === "UTILITY_BILL") payload.address = cleanedCombinedAddress;

      await uploadKyc(payload);

      toast({
        variant: "default",
        title: "Upload successful",
        description:
          "Document uploaded successfully. Status will update shortly.",
      });

      refetchKycStatus();

      // Clear file and preview
      clearFunction();
    } catch (e: any) {
      toast({
        variant: "destructive",
        title: "Upload failed",
        description:
          e?.data?.message ?? "Failed to upload document. Please try again.",
      });
    } finally {
      setLoadingState(false);
    }
  };

  const SubmittedCard = ({
    title,
    subtitle,
    reason,
    status,
  }: {
    title: string;
    subtitle?: string;
    reason?: string;
    status?: string;
  }) => (
    <div className="border-2 rounded-lg p-6 text-center border-orange-400 bg-orange-50">
      <div className="flex items-center justify-center">
        <CheckCircle2 className="h-8 w-8 text-orange-600" />
      </div>
      <p className="mt-3 font-medium text-orange-700">{title}</p>
      {subtitle && <p className="text-xs text-orange-600 mt-1">{subtitle}</p>}
      <div className="mt-3">
        <span className="inline-block rounded-full px-3 py-1 text-xs bg-white/80 text-orange-800 shadow-sm">
          {status ? status.toLowerCase() : "submitted"}
        </span>
      </div>
      {reason && (
        <p className="mt-2 text-xs text-destructive">Reason: {reason}</p>
      )}
    </div>
  );

  const isAddressValid = () => {
    if (!address1 || !city || !stateProv || !postalCode || !country) {
      return false;
    }
    if (!validatePostalCode(postalCode)) {
      return false;
    }
    return true;
  };

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-card-foreground">
          {getKycIcon(kycStatusData?.data?.status ?? "")}
          KYC Verification
          <Badge
            className={getKycStatusBadge(
              kycStatusData?.data?.status ?? "Not Submitted"
            )}
          >
            {(kycStatusData?.data?.status ?? "NOT_SUBMITTED")
              .replace("_", " ")
              .toUpperCase()}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="bg-primary/5 p-4 rounded-lg">
          <p className="text-sm text-card-foreground">
            <strong>Why verify your identity?</strong>
            <br />
            KYC verification increases your withdrawal limits and ensures
            account security.
          </p>
          <p className="text-xs text-muted-foreground mt-2">
            <strong>Note:</strong> Maximum file size for all documents is 2MB.
          </p>
        </div>

        {/* Passport front/back */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Passport Front */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-card-foreground">
                Upload ID (Front)
              </h4>
              <Badge className={getKycStatusBadge(passportFrontStatus)}>
                {passportFrontStatus}
              </Badge>
            </div>
            {passportFrontStatus !== "Not Submitted" ? (
              <SubmittedCard
                title="ID (Front)"
                subtitle="JPG, PNG or PDF (Max 2MB)"
                reason={passportFrontReason}
                status={passportFrontStatus}
              />
            ) : (
              <>
                {/* Show upload section only if no file is selected */}
                {!passportFrontFile && (
                  <div className="border-2 border-dashed border-border rounded-lg p-6 text-center">
                    <input
                      ref={passportFrontInputRef}
                      id="passport-front-upload"
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) =>
                        handleFileChange(
                          e,
                          setPassportFrontFile,
                          setPassportFrontPreview
                        )
                      }
                    />
                    <label
                      htmlFor="passport-front-upload"
                      className="cursor-pointer block"
                    >
                      <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">
                        Upload ID (Front)
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Max file size: 2MB
                      </p>
                    </label>
                  </div>
                )}

                {/* Show image preview when file is selected */}
                {passportFrontPreview && (
                  <div className="border-2 border-border rounded-lg overflow-hidden">
                    <div className="relative">
                      <img
                        src={passportFrontPreview}
                        alt="Passport Front Preview"
                        className="w-full h-48 object-contain bg-gray-50"
                      />
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="absolute top-2 right-2 bg-red-500/80 hover:bg-red-600/80"
                        onClick={clearPassportFront}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="p-3 bg-gray-50">
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <ImageIcon className="h-4 w-4 text-muted-foreground" />
                          <span className="truncate font-medium">
                            {passportFrontFile?.name}
                          </span>
                        </div>
                        <span className="text-muted-foreground">
                          {passportFrontFile &&
                            formatBytes(passportFrontFile.size)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <Button
                  className="w-full"
                  disabled={!passportFrontFile || uploadingPassportFront}
                  onClick={() =>
                    uploadDoc(
                      passportFrontFile,
                      "PASSPORT_FRONT",
                      setUploadingPassportFront,
                      clearPassportFront
                    )
                  }
                >
                  {uploadingPassportFront ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    "Submit ID (Front) for Review"
                  )}
                </Button>
              </>
            )}
          </div>

          {/* Passport Back */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-card-foreground">
                Upload ID (Back)
              </h4>
              <Badge className={getKycStatusBadge(passportBackStatus)}>
                {passportBackStatus}
              </Badge>
            </div>
            {passportBackStatus !== "Not Submitted" ? (
              <SubmittedCard
                title="ID (Back)"
                subtitle="JPG, PNG or PDF (Max 2MB)"
                reason={passportBackReason}
                status={passportBackStatus}
              />
            ) : (
              <>
                {/* Show upload section only if no file is selected */}
                {!passportBackFile && (
                  <div className="border-2 border-dashed border-border rounded-lg p-6 text-center">
                    <input
                      ref={passportBackInputRef}
                      id="passport-back-upload"
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(e) =>
                        handleFileChange(
                          e,
                          setPassportBackFile,
                          setPassportBackPreview
                        )
                      }
                    />
                    <label
                      htmlFor="passport-back-upload"
                      className="cursor-pointer block"
                    >
                      <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">
                        Upload ID (Back)
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Max file size: 2MB
                      </p>
                    </label>
                  </div>
                )}

                {/* Show image preview when file is selected */}
                {passportBackPreview && (
                  <div className="border-2 border-border rounded-lg overflow-hidden">
                    <div className="relative">
                      <img
                        src={passportBackPreview}
                        alt="Passport Back Preview"
                        className="w-full h-48 object-contain bg-gray-50"
                      />
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="absolute top-2 right-2 bg-red-500/80 hover:bg-red-600/80"
                        onClick={clearPassportBack}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="p-3 bg-gray-50">
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <ImageIcon className="h-4 w-4 text-muted-foreground" />
                          <span className="truncate font-medium">
                            {passportBackFile?.name}
                          </span>
                        </div>
                        <span className="text-muted-foreground">
                          {passportBackFile &&
                            formatBytes(passportBackFile.size)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <Button
                  className="w-full"
                  disabled={!passportBackFile || uploadingPassportBack}
                  onClick={() =>
                    uploadDoc(
                      passportBackFile,
                      "PASSPORT_BACK",
                      setUploadingPassportBack,
                      clearPassportBack
                    )
                  }
                >
                  {uploadingPassportBack ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    "Submit ID (Back) for Review"
                  )}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Selfie Verification */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-card-foreground">
              Selfie Verification
            </h4>
            <Badge className={getKycStatusBadge(selfieStatus)}>
              {selfieStatus}
            </Badge>
          </div>
          {selfieStatus !== "Not Submitted" ? (
            <SubmittedCard
              title="Selfie (hold your ID)"
              subtitle="JPG, PNG (Max 2MB)"
              reason={selfieReason}
              status={selfieStatus}
            />
          ) : (
            <>
              {/* Show upload section only if no file is selected */}
              {!selfieFile && (
                <div className="border-2 border-dashed border-border rounded-lg p-6 text-center">
                  <input
                    ref={selfieInputRef}
                    id="selfie-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleFileChange(e, setSelfieFile, setSelfiePreview)
                    }
                  />
                  <label
                    htmlFor="selfie-upload"
                    className="cursor-pointer block"
                  >
                    <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">
                      Upload a clear selfie holding your ID
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Max file size: 2MB
                    </p>
                  </label>
                </div>
              )}

              {/* Show image preview when file is selected */}
              {selfiePreview && (
                <div className="border-2 border-border rounded-lg overflow-hidden">
                  <div className="relative">
                    <img
                      src={selfiePreview}
                      alt="Selfie Preview"
                      className="w-full h-48 object-contain bg-gray-50"
                    />
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="absolute top-2 right-2 bg-red-500/80 hover:bg-red-600/80"
                      onClick={clearSelfie}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="p-3 bg-gray-50">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <ImageIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="truncate font-medium">
                          {selfieFile?.name}
                        </span>
                      </div>
                      <span className="text-muted-foreground">
                        {selfieFile && formatBytes(selfieFile.size)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <Button
                className="w-full"
                disabled={!selfieFile || uploadingSelfie}
                onClick={() =>
                  uploadDoc(
                    selfieFile,
                    "SELFIE_WITH_ID",
                    setUploadingSelfie,
                    clearSelfie
                  )
                }
              >
                {uploadingSelfie ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  "Submit Selfie for Review"
                )}
              </Button>
            </>
          )}
        </div>

        {/* Address Information */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-card-foreground">
              Address Information
            </h4>
            <Badge
              className={getKycStatusBadge(
                addressSubmitted
                  ? utilityBillStatus ?? "Pending"
                  : "Not Submitted"
              )}
            >
              {addressSubmitted
                ? utilityBillStatus ?? "Pending"
                : "Not Submitted"}
            </Badge>
          </div>
          {utilityBillStatus !== "Not Submitted" && addressSubmitted ? (
            <SubmittedCard
              title="Utility Bill / Address Proof"
              subtitle="PDF or Image showing full name & address"
              reason={utilityBillReason}
              status={utilityBillStatus}
            />
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-card-foreground" htmlFor="addr1">
                    Address Line 1 *
                  </Label>
                  <Input
                    id="addr1"
                    value={address1}
                    onChange={(e) => setAddress1(e.target.value)}
                    placeholder="Street address"
                    className="bg-input border-border"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-card-foreground" htmlFor="addr2">
                    Address Line 2
                  </Label>
                  <Input
                    id="addr2"
                    value={address2}
                    onChange={(e) => setAddress2(e.target.value)}
                    placeholder="Apt, suite, etc. (optional)"
                    className="bg-input border-border"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-card-foreground" htmlFor="city">
                    City *
                  </Label>
                  <Input
                    id="city"
                    placeholder="City"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="bg-input border-border"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-card-foreground" htmlFor="state">
                    State/Province *
                  </Label>
                  <Input
                    placeholder="State"
                    id="state"
                    value={stateProv}
                    onChange={(e) => setStateProv(e.target.value)}
                    className="bg-input border-border"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-card-foreground" htmlFor="postal">
                    Postal Code / Pincode *
                  </Label>
                  <Input
                    id="postal"
                    value={postalCode}
                    onChange={(e) => handlePostalCodeChange(e.target.value)}
                    placeholder="Postal Code"
                    className={`bg-input border-border ${
                      postalCodeError ? "border-destructive" : ""
                    }`}
                    maxLength={10}
                  />
                  {postalCodeError && (
                    <p className="text-sm text-destructive mt-1">
                      {postalCodeError}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label className="text-card-foreground" htmlFor="country">
                    Country *
                  </Label>
                  <Input
                    id="country"
                    placeholder="Country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="bg-input border-border"
                  />
                </div>
              </div>

              {/* Show upload section only if no file is selected */}
              {!utilityBillFile && (
                <div className="border-2 border-dashed border-border rounded-lg p-6 text-center">
                  <input
                    ref={utilityBillInputRef}
                    id="utility-upload"
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) =>
                      handleFileChange(
                        e,
                        setUtilityBillFile,
                        setUtilityBillPreview
                      )
                    }
                  />
                  <label
                    htmlFor="utility-upload"
                    className="cursor-pointer block"
                  >
                    <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">
                      Upload Address Proof (Utility bill, Bank statement, etc.)
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Max file size: 2MB
                    </p>
                  </label>
                </div>
              )}

              {/* Show image preview when file is selected */}
              {utilityBillPreview && (
                <div className="border-2 border-border rounded-lg overflow-hidden">
                  <div className="relative">
                    <img
                      src={utilityBillPreview}
                      alt="Utility Bill Preview"
                      className="w-full h-48 object-contain bg-gray-50"
                    />
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="absolute top-2 right-2 bg-red-500/80 hover:bg-red-600/80"
                      onClick={clearUtilityBill}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="p-3 bg-gray-50">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <ImageIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="truncate font-medium">
                          {utilityBillFile?.name}
                        </span>
                      </div>
                      <span className="text-muted-foreground">
                        {utilityBillFile && formatBytes(utilityBillFile.size)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <Button
                className="w-full"
                disabled={
                  !address1 ||
                  !city ||
                  !stateProv ||
                  !postalCode ||
                  !country ||
                  !utilityBillFile ||
                  uploadingUtilityBill ||
                  !!postalCodeError
                }
                onClick={() =>
                  uploadDoc(
                    utilityBillFile,
                    "UTILITY_BILL",
                    setUploadingUtilityBill,
                    clearUtilityBill
                  )
                }
              >
                {uploadingUtilityBill ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  "Submit Address for Review"
                )}
              </Button>
            </>
          )}
        </div>

        <div className="space-y-4">
          <h4 className="font-medium text-card-foreground">
            Verification Guidelines
          </h4>
          <ul className="text-sm text-card-foreground/80 space-y-1">
            <li>• Document must be valid and not expired</li>
            <li>• All corners of the document must be visible</li>
            <li>• Photo must be clear and readable</li>
            <li>• Selfie must clearly show your face and ID document</li>
            <li>
              • Address proof must clearly show your full name, address, and a
              date within the last 3 months
            </li>
            <li>• Postal code/pincode must contain only numbers</li>
            <li>• Maximum file size for all documents: 2MB</li>
            <li>• Processing time: 1-3 business days</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
