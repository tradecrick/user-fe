import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
  InputOTPSeparator,
} from "@/components/ui/input-otp";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  TrendingUp,
  Shield,
  Users,
  ArrowRight,
} from "lucide-react";
import { login } from "@/API/auth.api";
import {
  useSendForgetPasswordOtpMutation,
  useResetPasswordUsingOtpMutation,
} from "@/API/pass.api";

const Login = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const { toast } = useToast();
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<"email" | "otp" | "reset">(
    "email"
  );
  const [forgotEmail, setForgotEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

  // Track if component has mounted to prevent showing stale errors
  const hasMountedRef = useRef(false);
  const initialMountRef = useRef(true);

  // RTK Query mutations
  const [sendOtp, { isLoading: sendingOtp }] =
    useSendForgetPasswordOtpMutation();
  const [resetPasswordUsingOtp, { isLoading: resettingPassword }] =
    useResetPasswordUsingOtpMutation();

  // Redux
  const dispatch: any = useDispatch();
  const auth = useSelector((state: any) => state.auth);
  const { isLoading, isError, error, isAuthenticated, user } = auth || {};

  const navigate = useNavigate();

  // react-hook-form for forgot password modal
  const forgotSchema = z.object({
    email: z.string().email("Please enter a valid email address"),
  });
  type ForgotInputs = z.infer<typeof forgotSchema>;

  const {
    register,
    handleSubmit: handleForgotSubmit,
    formState: { errors, isSubmitting },
    reset,
    getValues,
  } = useForm<ForgotInputs>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  // Show login error toasts only when login actually errored (after first mount)
  useEffect(() => {
    // Skip the initial mount
    if (initialMountRef.current) {
      initialMountRef.current = false;
      return;
    }

    // Only show error if it's a new error after user interaction
    if (isError && error && hasMountedRef.current) {
      toast({
        title: "Sign in failed",
        description:
          typeof error === "string"
            ? error
            : "Unable to sign in. Please try again.",
        variant: "destructive",
      });
    }
  }, [isError, error, toast]);

  // Track successful login and redirect
  useEffect(() => {
    if (isAuthenticated) {
      toast({
        title: "Signed in",
        description: `Welcome back${user?.name ? `, ${user.name}` : ""}!`,
      });
      navigate("/dashboard");
    }
  }, [isAuthenticated, navigate, toast, user]);

  // Set mounted ref to true after component mounts
  useEffect(() => {
    hasMountedRef.current = true;

    // Clear any previous auth errors when component mounts
    return () => {
      // Optional: You could dispatch an action to clear auth errors here
    };
  }, []);

  // --- Forgot password handlers ---

  // 1) Send OTP and persist the email used to request OTP
  const onForgotSubmit = async (data: ForgotInputs) => {
    const requestedEmail = data.email;
    try {
      await sendOtp({ email: requestedEmail }).unwrap();
      setForgotEmail(requestedEmail);
      toast({
        title: "Verification code sent",
        description: `A 6-digit code was sent to ${requestedEmail}.`,
      });
      setForgotStep("otp");
    } catch (err: any) {
      toast({
        title: "Failed to send code",
        description:
          err?.data?.message ||
          err?.message ||
          "Unable to send verification code. Please try again.",
        variant: "destructive",
      });
    }
  };

  // 2) client-side OTP check (server validates on reset)
  const onVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (otp.trim().length !== 6) {
      toast({
        title: "Invalid code",
        description: "Please enter the 6-digit code.",
        variant: "destructive",
      });
      return;
    }
    setForgotStep("reset");
  };

  // resend code: prefer the actual email used to request OTP, otherwise fallbacks
  const handleResendCode = async () => {
    const targetEmail = forgotEmail || getValues("email") || email;
    if (!targetEmail) {
      toast({
        title: "No email",
        description: "Please enter your email first.",
        variant: "destructive",
      });
      return;
    }
    try {
      await sendOtp({ email: targetEmail }).unwrap();
      setForgotEmail(targetEmail);
      toast({
        title: "Code resent",
        description: `We sent another code to ${targetEmail}.`,
      });
    } catch (err: any) {
      toast({
        title: "Failed to resend",
        description:
          err?.data?.message ||
          err?.message ||
          "Unable to resend code. Please try again later.",
        variant: "destructive",
      });
    }
  };

  // 3) Reset password — ensure we send { email, otp, newPassword }
  const onResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (newPassword.length < 8) {
      toast({
        title: "Password too short",
        description: "Use at least 8 characters.",
        variant: "destructive",
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast({
        title: "Passwords do not match",
        description: "Please re-enter.",
        variant: "destructive",
      });
      return;
    }

    const emailToSend = forgotEmail || getValues("email") || email;
    if (!emailToSend) {
      toast({
        title: "Missing email",
        description: "Email is required to reset the password.",
        variant: "destructive",
      });
      return;
    }
    if (otp.trim().length !== 6) {
      toast({
        title: "Invalid code",
        description: "Enter the 6-digit verification code.",
        variant: "destructive",
      });
      return;
    }

    try {
      await resetPasswordUsingOtp({
        email: emailToSend,
        otp,
        newPassword,
      }).unwrap();

      toast({
        title: "Password updated",
        description: "You can now sign in with your new password.",
      });

      // reset modal state
      setForgotOpen(false);
      setForgotStep("email");
      setOtp("");
      setNewPassword("");
      setConfirmNewPassword("");
      setForgotEmail("");
      reset();
    } catch (err: any) {
      toast({
        title: "Failed to update password",
        description:
          err?.data?.message ||
          err?.message ||
          "Unable to update password. Please check the code and try again.",
        variant: "destructive",
      });
    }
  };

  // Main submit: dispatch login thunk
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast({
        title: "Missing fields",
        description: "Please enter both email and password.",
        variant: "destructive",
      });
      return;
    }

    try {
      await dispatch(login({ email, password })).unwrap();
    } catch (err: any) {
      const msg =
        err?.message || (typeof err === "string" ? err : "Login failed");
      toast({
        title: "Sign in failed",
        description: msg,
        variant: "destructive",
      });
      setPassword("");
    }
  };

  const features = [
    {
      icon: TrendingUp,
      title: "Smart Investments",
      description: "AI-powered portfolio management for optimal returns",
    },
    {
      icon: Shield,
      title: "Secure & Trusted",
      description: "Bank-grade security protecting your investments",
    },
    {
      icon: Users,
      title: "Expert Support",
      description: "24/7 dedicated team to guide your journey",
    },
  ];

  return (
    <div className="min-h-screen flex">
      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-1/2  relative overflow-hidden" 
style={{
  backgroundImage:
    "linear-gradient(to bottom right, hsl(358 3% 7% / 1), hsl(357.79deg 97.6% 49.02%),hsl(358deg 95.34% 49.44% / 80%)"
}}>
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 left-20 w-72 h-72 bg-white rounded-full blur-3xl" />
          <div className="absolute bottom-20 right-20 w-96 h-96 bg-white rounded-full blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-white rounded-full blur-3xl" />
        </div>

        {/* Content */}
        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          {/* Logo */}
          <div className="flex items-center gap-3">
          <div className="flex items-center space-x-3">
              <img
                src="/logo.png"
                alt=" Logo"
                className="h-11 w-auto object-contain"
              />
            </div>
          </div>

          {/* Main Content */}
          <div className="space-y-8">
            <div className="space-y-4">
              <h1 className="text-4xl xl:text-5xl font-bold leading-tight">
                Grow Your Wealth
                <br />
                <span className="text-white/80">With Confidence</span>
              </h1>
              <p className="text-lg text-white/70 max-w-md">
                Join thousands of investors who trust our platform for secure,
                smart, and profitable investments.
              </p>
            </div>

            {/* Features */}
            <div className="space-y-4">
              {features.map((feature, index) => (
                <div
                  key={index}
                  className="flex items-start gap-4 p-4 bg-white/10 backdrop-blur-sm rounded-xl border border-white/10 hover:bg-white/15 transition-colors"
                >
                  <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
                    <feature.icon className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{feature.title}</h3>
                    <p className="text-sm text-white/70">
                      {feature.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

      
        </div>
      </div>

      {/* Right Panel - Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-background">
        <div className="w-full max-w-md space-y-8">
          {/* Mobile Logo */}
          <div className="lg:hidden flex items-center justify-center gap-3 mb-8">
          <div className="flex items-center space-x-3">
              <img
                src="/logodark.png"
                alt=" Logo"
                className="h-11 w-auto object-contain"
              />
            </div>
          </div>

          {/* Header */}
          <div className="text-center lg:text-left">
            <h2 className="text-3xl font-bold text-foreground">Welcome back</h2>
            <p className="mt-2 text-muted-foreground">
              Enter your credentials to access your account
            </p>
          </div>

          {/* Form */}
          <Card className="border-0 shadow-xl shadow-primary/5 bg-card">
            <CardContent className="pt-6">
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label
                    htmlFor="email"
                    className="text-sm font-medium text-foreground"
                  >
                    Email Address
                  </Label>
                  <div className="relative group">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="name@company.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10 h-12 bg-muted/50 border-muted-foreground/20 focus:border-primary focus:bg-background transition-all"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="password"
                      className="text-sm font-medium text-foreground"
                    >
                      Password
                    </Label>
                    <Dialog
                      open={forgotOpen}
                      onOpenChange={(open) => {
                        setForgotOpen(open);
                        if (open) {
                          reset({ email: email ?? "" });
                        } else {
                          setForgotStep("email");
                          setOtp("");
                          setNewPassword("");
                          setConfirmNewPassword("");
                          setForgotEmail("");
                          reset();
                        }
                      }}
                    >
                      <DialogTrigger asChild>
                        <button
                          type="button"
                          className="text-sm text-primary hover:text-primary/80 font-medium transition-colors"
                        >
                          Forgot password?
                        </button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-[425px] w-[90vw] max-w-[95vw] mx-auto">
                        <DialogHeader className="px-1 sm:px-0">
                          {forgotStep === "email" && (
                            <>
                              <DialogTitle className="text-xl">
                                Reset your password
                              </DialogTitle>
                              <DialogDescription>
                                Enter your email address to receive a
                                verification code.
                              </DialogDescription>
                            </>
                          )}
                          {forgotStep === "otp" && (
                            <>
                              <DialogTitle className="text-xl">
                                Enter verification code
                              </DialogTitle>
                              <DialogDescription>
                                We sent a 6-digit code to your email. Enter it
                                below to continue.
                              </DialogDescription>
                            </>
                          )}
                          {forgotStep === "reset" && (
                            <>
                              <DialogTitle className="text-xl">
                                Create a new password
                              </DialogTitle>
                              <DialogDescription>
                                Set a strong password you haven't used before.
                              </DialogDescription>
                            </>
                          )}
                        </DialogHeader>

                        {forgotStep === "email" && (
                          <form
                            onSubmit={(e) => {
                              e.stopPropagation();
                              handleForgotSubmit(onForgotSubmit)(e as any);
                            }}
                            className="space-y-4 pt-2 px-1 sm:px-0"
                          >
                            <div className="space-y-2">
                              <Label htmlFor="forgot-email">Email</Label>
                              <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                  id="forgot-email"
                                  type="email"
                                  placeholder="you@example.com"
                                  className="pl-10 h-11"
                                  {...register("email")}
                                />
                              </div>
                              {errors.email && (
                                <p className="text-sm text-destructive">
                                  {errors.email.message}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-3 pt-2 flex-wrap">
                              <Button
                                type="button"
                                variant="ghost"
                                onClick={() => {
                                  setForgotOpen(false);
                                  setForgotStep("email");
                                  reset();
                                }}
                                className="flex-1 min-w-[120px]"
                              >
                                Cancel
                              </Button>
                              <Button
                                type="submit"
                                disabled={isSubmitting || sendingOtp}
                                className="flex-1 min-w-[120px]"
                              >
                                {sendingOtp ? "Sending..." : "Send code"}
                              </Button>
                            </div>
                          </form>
                        )}

                        {forgotStep === "otp" && (
                          <form
                            onSubmit={(e) => {
                              e.stopPropagation();
                              onVerifyOtp(e);
                            }}
                            className="space-y-4 pt-2 px-1 sm:px-0"
                          >
                            <div className="flex justify-center py-2 sm:py-4">
                              <InputOTP
                                maxLength={6}
                                value={otp}
                                onChange={setOtp}
                                className="flex justify-center"
                              >
                                <div className="flex items-center justify-center flex-wrap gap-1 sm:gap-2">
                                  <InputOTPGroup className="flex gap-1 sm:gap-2">
                                    {[0, 1, 2].map((index) => (
                                      <InputOTPSlot
                                        key={index}
                                        index={index}
                                        className="w-10 h-12 sm:w-11 sm:h-12 md:w-12 md:h-14 border-2 text-lg sm:text-xl"
                                      />
                                    ))}
                                  </InputOTPGroup>
                                  <InputOTPSeparator className="mx-1 sm:mx-2" />
                                  <InputOTPGroup className="flex gap-1 sm:gap-2">
                                    {[3, 4, 5].map((index) => (
                                      <InputOTPSlot
                                        key={index}
                                        index={index}
                                        className="w-10 h-12 sm:w-11 sm:h-12 md:w-12 md:h-14 border-2 text-lg sm:text-xl"
                                      />
                                    ))}
                                  </InputOTPGroup>
                                </div>
                              </InputOTP>
                            </div>

                            <div className="text-center">
                              <p className="text-sm text-muted-foreground mb-2">
                                Enter the 6-digit code sent to your email
                              </p>
                            </div>

                            <div className="flex items-center justify-between text-sm text-muted-foreground flex-wrap gap-2">
                              <button
                                type="button"
                                className="underline underline-offset-4 hover:text-primary transition-colors px-1 py-1 text-sm"
                                onClick={handleResendCode}
                                disabled={
                                  sendingOtp ||
                                  !(forgotEmail || getValues("email") || email)
                                }
                              >
                                {sendingOtp ? "Resending..." : "Resend code"}
                              </button>
                              <button
                                type="button"
                                className="underline underline-offset-4 hover:text-primary transition-colors px-1 py-1 text-sm"
                                onClick={() => {
                                  setForgotStep("email");
                                  reset();
                                }}
                              >
                                Change email
                              </button>
                            </div>
                            <div className="flex items-center justify-between gap-3 pt-2 flex-wrap">
                              <Button
                                type="button"
                                variant="ghost"
                                onClick={() => setForgotStep("email")}
                                className="flex-1 min-w-[120px]"
                              >
                                Back
                              </Button>
                              <Button
                                type="submit"
                                className="flex-1 min-w-[120px]"
                              >
                                Verify code
                              </Button>
                            </div>
                          </form>
                        )}

                        {forgotStep === "reset" && (
                          <form
                            onSubmit={(e) => {
                              e.stopPropagation();
                              onResetPassword(e);
                            }}
                            className="space-y-4 pt-2 px-1 sm:px-0"
                          >
                            <div className="space-y-2">
                              <Label htmlFor="new-password">New password</Label>
                              <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                  id="new-password"
                                  type={showNewPassword ? "text" : "password"}
                                  placeholder="Enter new password"
                                  value={newPassword}
                                  onChange={(e) =>
                                    setNewPassword(e.target.value)
                                  }
                                  className="pl-10 pr-10 h-11"
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                                  onClick={() =>
                                    setShowNewPassword(!showNewPassword)
                                  }
                                >
                                  {showNewPassword ? (
                                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                                  ) : (
                                    <Eye className="h-4 w-4 text-muted-foreground" />
                                  )}
                                </Button>
                              </div>
                            </div>

                            <div className="space-y-2">
                              <Label htmlFor="confirm-new-password">
                                Confirm new password
                              </Label>
                              <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                  id="confirm-new-password"
                                  type={
                                    showConfirmNewPassword ? "text" : "password"
                                  }
                                  placeholder="Re-enter new password"
                                  value={confirmNewPassword}
                                  onChange={(e) =>
                                    setConfirmNewPassword(e.target.value)
                                  }
                                  className="pl-10 pr-10 h-11"
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                                  onClick={() =>
                                    setShowConfirmNewPassword(
                                      !showConfirmNewPassword
                                    )
                                  }
                                >
                                  {showConfirmNewPassword ? (
                                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                                  ) : (
                                    <Eye className="h-4 w-4 text-muted-foreground" />
                                  )}
                                </Button>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-3 pt-2 flex-wrap">
                              <Button
                                type="button"
                                variant="ghost"
                                onClick={() => setForgotStep("otp")}
                                className="flex-1 min-w-[120px]"
                              >
                                Back
                              </Button>
                              <Button
                                type="submit"
                                disabled={resettingPassword}
                                className="flex-1 min-w-[120px]"
                              >
                                {resettingPassword
                                  ? "Updating..."
                                  : "Update password"}
                              </Button>
                            </div>
                          </form>
                        )}
                      </DialogContent>
                    </Dialog>
                  </div>
                  <div className="relative group">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10 pr-10 h-12 bg-muted/50 border-muted-foreground/20 focus:border-primary focus:bg-background transition-all"
                      required
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3.5 hover:bg-transparent"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4 text-muted-foreground hover:text-foreground transition-colors" />
                      ) : (
                        <Eye className="h-4 w-4 text-muted-foreground hover:text-foreground transition-colors" />
                      )}
                    </Button>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full h-12 text-base font-semibold group"
                  disabled={isLoading}
                >
                  {isLoading ? "Signing in..." : "Sign In"}
                  <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Sign Up Link */}
          <p className="text-center text-muted-foreground">
            Don't have an account?{" "}
            <Link
              to="/register"
              className="text-primary hover:text-primary/80 font-semibold transition-colors"
            >
              Create account
            </Link>
          </p>

          {/* Trust Badges */}
          <div className="flex items-center justify-center gap-6 pt-4">
            <div className="flex items-center gap-2 text-muted-foreground/60">
              <Shield className="h-4 w-4" />
              <span className="text-xs">256-bit SSL</span>
            </div>
            <div className="w-px h-4 bg-muted-foreground/20" />
            <div className="flex items-center gap-2 text-muted-foreground/60">
              <Lock className="h-4 w-4" />
              <span className="text-xs">Secure Login</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
