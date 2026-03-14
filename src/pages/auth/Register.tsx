import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  User,
  Phone,
  ArrowLeft,
  Check,
  Loader2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  useRegisterRequestMutation,
  useVerifyOtpMutation,
} from "@/API/register.api";
import LegalModal from "./modal/LegalModal";

// ---------- helpers ----------
const validateEmail = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email.trim());

const normalizePhone = (raw: string) => raw.replace(/\D/g, "").slice(0, 10);
const validatePhone = (phone: string) => /^\d{10}$/.test(phone);

const maskEmail = (email: string) => {
  const [name, domain] = email.split("@");
  if (!name || !domain) return email;
  const masked =
    name.length <= 2
      ? (name[0] ?? "") + "*"
      : name[0] + "*".repeat(Math.max(1, name.length - 2)) + name.at(-1);
  return `${masked}@${domain}`;
};

const friendlyApiError = (err: unknown): string => {
  const anyErr = err as any;
  const raw =
    anyErr?.data?.message ||
    anyErr?.error ||
    anyErr?.message ||
    "Something went wrong";
  if (typeof raw === "string" && /prisma/i.test(raw))
    return "Server error while creating your account. Please try again.";
  return String(raw);
};

// ---------- component ----------
const Register = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [otp, setOtp] = useState("");

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    acceptTerms: false,
  });

  const [touched, setTouched] = useState({
    email: false,
    phone: false,
    confirmPassword: false,
  });

  const [registerRequest, { isLoading: isRegistering }] =
    useRegisterRequestMutation();
  const [verifyOtp, { isLoading: isVerifying }] = useVerifyOtpMutation();

  // derived validation
  const emailValid = useMemo(
    () => (formData.email ? validateEmail(formData.email) : false),
    [formData.email]
  );
  const phoneValid = useMemo(
    () => (formData.phone ? validatePhone(formData.phone) : false),
    [formData.phone]
  );
  const confirmPasswordError = useMemo(() => {
    if (!formData.confirmPassword) return "";
    return formData.password === formData.confirmPassword
      ? ""
      : "Passwords do not match";
  }, [formData.password, formData.confirmPassword]);

  const canSubmit =
    !!formData.firstName &&
    !!formData.lastName &&
    emailValid &&
    phoneValid &&
    !!formData.password &&
    !confirmPasswordError &&
    formData.acceptTerms &&
    !isRegistering;

  // handlers
  const handleInputChange = (field: string, value: string | boolean) => {
    if (field === "phone" && typeof value === "string") {
      value = normalizePhone(value);
    }
    setFormData((prev) => ({ ...prev, [field]: value } as any));
  };

  const handleBlur = (field: "email" | "phone" | "confirmPassword") => {
    setTouched((t) => ({ ...t, [field]: true }));
  };

  const buildPayload = () => ({
    firstName: formData.firstName.trim(),
    lastName: formData.lastName.trim(),
    email: formData.email.trim(),
    password: formData.password,
    phoneNumber: formData.phone,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // confirm password: inline-only, so just block submit
    if (confirmPasswordError) return;

    // keep inline-only for fields, but guard submit with simple checks
    if (!emailValid || !phoneValid || !formData.acceptTerms) return;

    try {
      await registerRequest(buildPayload()).unwrap();
      toast({
        title: "Verification code sent",
        description: `A 6-digit code has been sent to ${maskEmail(
          formData.email
        )}`,
      });
      setStep(2);
    } catch (err) {
      toast({
        title: "Registration failed",
        description: friendlyApiError(err),
        variant: "destructive",
      });
    }
  };

  const handleOtpSubmit = async () => {
    if (otp.length !== 6) {
      // keep this as toast (action feedback)
      toast({
        title: "Invalid code",
        description: "Please enter the 6-digit verification code.",
        variant: "destructive",
      });
      return;
    }

    try {
      await verifyOtp({ token: otp }).unwrap();
      toast({
        title: "Account created successfully!",
        description: "Welcome! You can now sign in to your account.",
      });
      navigate("/login");
    } catch (err) {
      toast({
        title: "Verification failed",
        description: friendlyApiError(err),
        variant: "destructive",
      });
    }
  };

  const handleResendOtp = async () => {
    try {
      await registerRequest(buildPayload()).unwrap();
      toast({
        title: "Code sent",
        description: `A new verification code has been sent to ${maskEmail(
          formData.email
        )}`,
      });
    } catch (err) {
      toast({
        title: "Resend failed",
        description: friendlyApiError(err),
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">
            {step === 1 ? "Create Account" : "Verify Your Email"}
          </CardTitle>
          <CardDescription>
            {step === 1
              ? "Join us and start your investment journey"
              : `Enter the 6-digit code sent to ${maskEmail(formData.email)}`}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {step === 1 ? (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First Name</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="firstName"
                      type="text"
                      placeholder="First name"
                      value={formData.firstName}
                      onChange={(e) =>
                        handleInputChange("firstName", e.target.value)
                      }
                      className="pl-10"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="lastName">Last Name</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="lastName"
                      type="text"
                      placeholder="Last name"
                      value={formData.lastName}
                      onChange={(e) =>
                        handleInputChange("lastName", e.target.value)
                      }
                      className="pl-10"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="Enter your email"
                    value={formData.email}
                    onChange={(e) => handleInputChange("email", e.target.value)}
                    onBlur={() => handleBlur("email")}
                    aria-invalid={touched.email && !emailValid}
                    className={`pl-10 ${
                      touched.email && !emailValid
                        ? "border-destructive focus-visible:ring-destructive"
                        : ""
                    }`}
                    required
                  />
                </div>
                {touched.email && !emailValid && (
                  <p role="alert" className="text-xs text-destructive">
                    Please enter a valid email address (e.g. name@example.com).
                  </p>
                )}
              </div>

              {/* Phone */}
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    placeholder="10-digit mobile number"
                    value={formData.phone}
                    onChange={(e) => handleInputChange("phone", e.target.value)}
                    onBlur={() => handleBlur("phone")}
                    aria-invalid={touched.phone && !phoneValid}
                    className={`pl-10 ${
                      touched.phone && !phoneValid
                        ? "border-destructive focus-visible:ring-destructive"
                        : ""
                    }`}
                    required
                  />
                </div>
                {touched.phone && !phoneValid && (
                  <p role="alert" className="text-xs text-destructive">
                    Enter a 10-digit mobile number (numbers only).
                  </p>
                )}
              </div>

              {/* Password */}
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Create a password"
                    value={formData.password}
                    onChange={(e) =>
                      handleInputChange("password", e.target.value)
                    }
                    className="pl-10 pr-10"
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <Eye className="h-4 w-4 text-muted-foreground" />
                    )}
                  </Button>
                </div>
              </div>

              {/* Confirm Password (inline-only errors) */}
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm your password"
                    value={formData.confirmPassword}
                    onChange={(e) =>
                      handleInputChange("confirmPassword", e.target.value)
                    }
                    onBlur={() => handleBlur("confirmPassword")}
                    aria-invalid={!!confirmPasswordError}
                    className={`pl-10 pr-10 ${
                      confirmPasswordError
                        ? "border-destructive focus-visible:ring-destructive"
                        : ""
                    }`}
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowConfirmPassword((s) => !s)}
                    aria-label={
                      showConfirmPassword
                        ? "Hide confirm password"
                        : "Show confirm password"
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <Eye className="h-4 w-4 text-muted-foreground" />
                    )}
                  </Button>
                </div>
                {confirmPasswordError && (
                  <p role="alert" className="text-xs text-destructive">
                    {confirmPasswordError}
                  </p>
                )}
              </div>

              {/* 🔹 Updated: Terms & Privacy using modal triggers */}
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="terms"
                  checked={formData.acceptTerms}
                  onCheckedChange={(checked) =>
                    handleInputChange("acceptTerms", checked as boolean)
                  }
                />
                <Label
                  htmlFor="terms"
                  className="text-sm leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  I agree to the{" "}
                  <LegalModal
                    type="terms"
                    trigger={
                      <button
                        type="button"
                        className="text-primary hover:underline font-medium"
                      >
                        Terms of Service
                      </button>
                    }
                  />{" "}
                  and{" "}
                  <LegalModal
                    type="privacy"
                    trigger={
                      <button
                        type="button"
                        className="text-primary hover:underline font-medium"
                      >
                        Privacy Policy
                      </button>
                    }
                  />
                </Label>
              </div>

              <Button type="submit" className="w-full" disabled={!canSubmit}>
                {isRegistering ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Account"
                )}
              </Button>

              <div className="text-center text-sm text-muted-foreground">
                Already have an account?{" "}
                <Link
                  to="/login"
                  className="text-primary hover:underline font-medium"
                >
                  Sign in
                </Link>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-center">
                <div className="bg-primary/10 p-4 rounded-full">
                  <Mail className="h-8 w-8 text-primary" />
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-center block">
                    Enter verification code
                  </Label>
                  <div className="flex justify-center">
                    <InputOTP value={otp} onChange={setOtp} maxLength={6}>
                      <InputOTPGroup>
                        <InputOTPSlot index={0} />
                        <InputOTPSlot index={1} />
                        <InputOTPSlot index={2} />
                        <InputOTPSlot index={3} />
                        <InputOTPSlot index={4} />
                        <InputOTPSlot index={5} />
                      </InputOTPGroup>
                    </InputOTP>
                  </div>
                </div>

                <Button
                  onClick={handleOtpSubmit}
                  className="w-full"
                  disabled={otp.length !== 6 || isVerifying}
                >
                  {isVerifying ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4 mr-2" />
                  )}
                  Verify & Create Account
                </Button>

                <div className="text-center space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Didn't receive the code?
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleResendOtp}
                    className="text-primary hover:text-primary/90"
                    disabled={isRegistering}
                  >
                    Resend Code
                  </Button>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setStep(1)}
                  className="w-full"
                >
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Registration
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Register;
