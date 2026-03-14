import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Shield, CheckCircle2, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface SecuritySettingsProps {
  changePassword: (payload: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<any>;
  isChanging: boolean;
  changeSuccess: boolean;
  changeError: any;
}

export default function SecuritySettings({
  changePassword,
  isChanging,
  changeSuccess,
  changeError,
}: SecuritySettingsProps) {
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Password match logic (real-time)
  const confirmTyped = confirmPassword.length > 0;
  const passwordsMatch = useMemo(
    () => newPassword.length > 0 && newPassword === confirmPassword,
    [newPassword, confirmPassword]
  );

  const handlePasswordChange = async () => {
    if (!currentPassword || !newPassword) {
      toast({
        variant: "default",
        title: "Missing information",
        description: "Please fill current and new password fields.",
      });
      return;
    }
    if (!passwordsMatch) {
      toast({
        variant: "destructive",
        title: "Passwords don't match",
        description: "New password and confirm password do not match.",
      });
      return;
    }

    try {
      await changePassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast({
        variant: "default",
        title: "Success",
        description: "Password updated successfully.",
      });
    } catch (e: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: e?.data?.message ?? "Failed to update password.",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-card-foreground">
              <Shield className="h-5 w-5" />
              Change Password
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-card-foreground">Current Password</Label>
              <div className="relative">
                <Input
                  type="password"
                  className="bg-input border-border pr-10"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-card-foreground">New Password</Label>
              <Input
                type="password"
                className="bg-input border-border"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-card-foreground">
                Confirm New Password
              </Label>
              <Input
                type="password"
                className={`bg-input border-border ${
                  confirmTyped && !passwordsMatch ? "border-destructive" : ""
                }`}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              {/* Real-time helper message */}
              {confirmTyped && (
                <p
                  className={`mt-1 text-sm ${
                    passwordsMatch ? "text-success" : "text-destructive"
                  }`}
                >
                  {passwordsMatch
                    ? "Passwords match"
                    : "Passwords do not match"}
                </p>
              )}
            </div>

            {changeSuccess && (
              <Alert className="border-success/50 text-success [&>svg]:text-success">
                <CheckCircle2 className="h-4 w-4" />
                <AlertTitle>Password Updated</AlertTitle>
                <AlertDescription className="text-sm">
                  Your password was updated successfully.
                </AlertDescription>
              </Alert>
            )}

            {changeError && (
              <Alert variant="destructive">
                <XCircle className="h-4 w-4" />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription className="text-sm">
                  {(changeError as any)?.data?.message ??
                    "Failed to update password. Please try again."}
                </AlertDescription>
              </Alert>
            )}

            <Button
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
              onClick={handlePasswordChange}
              disabled={
                isChanging ||
                !passwordsMatch ||
                !currentPassword ||
                !newPassword
              }
            >
              {isChanging ? "Updating..." : "Update Password"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
