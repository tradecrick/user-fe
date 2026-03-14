import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { User } from "lucide-react";

interface ProfileInfoProps {
  profile: {
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber: string;
    createdAt: string;
    accountStatus: string;
  };
  kycStatusData?: {
    data?: {
      status?: string;
    };
  };
  getKycStatusBadge: (status: string) => string;
}

export default function ProfileInfo({
  profile,
  kycStatusData,
  getKycStatusBadge,
}: ProfileInfoProps) {
  return (
    <div className="space-y-6">
      <div className="flex items-center space-x-4">
        <Avatar className="h-20 w-20">
          <AvatarFallback className="bg-primary text-primary-foreground text-xl">
            {`${(profile.firstName || "").charAt(0)}${(profile.lastName || "")
              .charAt(0)
              .toUpperCase()}`}
          </AvatarFallback>
        </Avatar>
        <div>
          <p className="font-medium text-foreground">
            {profile.firstName} {profile.lastName}
          </p>
          <p className="text-sm text-muted-foreground">{profile.email}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-card-foreground">
              <User className="h-5 w-5" />
              Personal Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-2">
                <Label className="text-card-foreground">Full Name</Label>
                <Input
                  defaultValue={`${profile.firstName} ${profile.lastName}`}
                  className="bg-input border-border"
                  readOnly
                />
              </div>
              <div className="space-y-2">
                <Label className="text-card-foreground">Email Address</Label>
                <Input
                  defaultValue={profile.email}
                  type="email"
                  className="bg-input border-border"
                  readOnly
                />
              </div>
              <div className="space-y-2">
                <Label className="text-card-foreground">Phone Number</Label>
                <Input
                  defaultValue={profile.phoneNumber}
                  type="tel"
                  className="bg-input border-border"
                  readOnly
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="text-card-foreground">
              Account Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-card-foreground/60">Member Since</span>
                <span className="text-card-foreground">
                  {new Date(profile.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-card-foreground/60">Account Status</span>
                <Badge className="bg-success text-white">
                  {profile.accountStatus}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-card-foreground/60">KYC Status</span>
                <Badge
                  className={getKycStatusBadge(
                    kycStatusData?.data?.status ?? "Not Submitted"
                  )}
                >
                  {(kycStatusData?.data?.status ?? "NOT_SUBMITTED")
                    .replace("_", " ")
                    .toUpperCase()}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
