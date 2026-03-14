// src/pages/Profile.tsx
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Clock, XCircle, Bell, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  useGetUserProfileQuery,
  useChangePasswordMutation,
  useGetKycStatusQuery,
  useUploadKycDocsMutation,
} from "@/API/userApi";
import ProfileInfo from "@/components/ProfileInfo";
import SecuritySettings from "@/components/SecuritySettings";
import KycVerification from "@/components/KycVerification";


export default function Profile() {
  const { toast } = useToast();

  // API hooks
  const {
    data: profile,
    isLoading: profileLoading,
    isError: profileError,
    refetch: refetchProfile,
  } = useGetUserProfileQuery();
  const {
    data: kycStatusData,
    isLoading: kycLoading,
    refetch: refetchKycStatus,
  } = useGetKycStatusQuery();
  const [uploadKyc, { isLoading: isUploading }] = useUploadKycDocsMutation();
  const [
    changePassword,
    { isLoading: isChanging, isSuccess: changeSuccess, error: changeError },
  ] = useChangePasswordMutation();

  // UI state
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<string>(() => {
    try {
      return localStorage.getItem("profile_active_tab") || "profile";
    } catch {
      return "profile";
    }
  });

  useEffect(() => {
    document.title = "Profile — KYC Verification";
  }, []);

  // Helper functions
  const formatBytes = (bytes: number) => {
    if (!bytes) return "0 B";
    const sizes = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.min(
      Math.floor(Math.log(bytes) / Math.log(1024)),
      sizes.length - 1
    );
    const val = bytes / Math.pow(1024, i);
    return `${val.toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
  };

  const getKycStatusBadge = (status: string) => {
    const key = (status || "").toLowerCase();
    switch (key) {
      case "pending":
        return "bg-yellow-400 text-white";
      case "approved":
        return "bg-green-600 text-white";
      case "rejected":
        return "bg-red-600 text-white";
      case "not submitted":
      case "not_submitted":
      case "notsubmitted":
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getKycIcon = (status: string) => {
    switch (status) {
      case "Approved":
        return <CheckCircle2 className="h-5 w-5" />;
      case "Pending":
        return <Clock className="h-5 w-5" />;
      case "Rejected":
        return <XCircle className="h-5 w-5" />;
      default:
        return <Clock className="h-5 w-5" />;
    }
  };

  if (profileLoading || kycLoading) return <div>Loading...</div>;

  if (!profile || profileError) {
    return (
      <div className="space-y-4">
        <Card className="border-border">
          <CardContent className="p-8 sm:p-10 md:p-12 text-center">
            <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-base sm:text-lg font-semibold text-foreground mb-2">
              Unable to load profile
            </h3>
            <p className="text-muted-foreground">
              There was a problem loading your profile. Try refreshing.
            </p>
          </CardContent>
        </Card>
        <div className="flex justify-center">
          <Button
            variant="default"
            onClick={async () => {
              console.info("Profile Refresh clicked");
              setIsRefreshing(true);
              try {
                if (typeof refetchProfile === "function") {
                  await refetchProfile();
                } else {
                  console.warn(
                    "refetchProfile is not a function",
                    refetchProfile
                  );
                }
                if (typeof refetchKycStatus === "function") {
                  await refetchKycStatus();
                } else {
                  console.warn(
                    "refetchKycStatus is not a function",
                    refetchKycStatus
                  );
                }
              } catch (err) {
                console.error("Refetch failed:", err);
              } finally {
                setTimeout(() => setIsRefreshing(false), 300);
              }
            }}
            disabled={isRefreshing}
          >
            {isRefreshing ? "Refreshing..." : "Refresh"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">
          Account Settings
        </h1>
        <p className="text-muted-foreground">
          Manage your personal information and security preferences
        </p>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v);
          try {
            localStorage.setItem("profile_active_tab", v);
          } catch {}
        }}
        className="space-y-6"
      >
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="kyc">KYC Verification</TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile" className="space-y-6">
          <ProfileInfo
            profile={profile}
            kycStatusData={kycStatusData}
            getKycStatusBadge={getKycStatusBadge}
          />
        </TabsContent>

        {/* Security Tab */}
        <TabsContent value="security" className="space-y-6">
          <SecuritySettings
            changePassword={changePassword}
            isChanging={isChanging}
            changeSuccess={changeSuccess}
            changeError={changeError}
          />
        </TabsContent>

        {/* KYC Tab */}
        <TabsContent value="kyc" className="space-y-6">
          <KycVerification
            kycStatusData={kycStatusData}
            refetchKycStatus={refetchKycStatus}
            uploadKyc={uploadKyc}
            getKycStatusBadge={getKycStatusBadge}
            getKycIcon={getKycIcon}
            formatBytes={formatBytes}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
