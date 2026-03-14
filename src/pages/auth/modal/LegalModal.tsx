import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

type LegalModalType = "terms" | "privacy";

interface LegalModalProps {
  type: LegalModalType;
  trigger: React.ReactNode;
}

const LegalModal: React.FC<LegalModalProps> = ({ type, trigger }) => {
  const isTerms = type === "terms";

  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            {isTerms ? "Terms & Conditions – SEAM LLC" : "Privacy Policy – SEAM LLC"}
          </DialogTitle>
          <DialogDescription>
            {isTerms
              ? "Please read these Terms & Conditions carefully before using our services."
              : "This Privacy Policy explains how we collect, use, and protect your personal information."}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 max-h-[60vh] space-y-4 overflow-y-auto text-sm text-muted-foreground">
          {isTerms ? (
            <>
              <h3 className="text-sm font-semibold text-foreground">
                1. Introduction
              </h3>
              <p>
                These Terms & Conditions (“Terms”) govern your access to and use of
                services provided by SEAM LLC. By creating an account or using our
                services, you agree to comply with these Terms.
              </p>

              <h3 className="text-sm font-semibold text-foreground">
                2. Eligibility
              </h3>
              <p>To use our services, you must:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Be 18 years or older</li>
                <li>Be legally capable of entering into an agreement</li>
                <li>Be the controller of your own funds</li>
              </ul>

              <h3 className="text-sm font-semibold text-foreground">
                3. Nature of Services
              </h3>
              <p>SEAM LLC provides the following services:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Asset Management & Portfolio Management</li>
                <li>Investment Advisory</li>
                <li>Market Research & Insights</li>
                <li>Financial Education & Learning Modules</li>
                <li>Cryptocurrency transfer facilitation (deposits/withdrawals)</li>
              </ul>

              <h3 className="text-sm font-semibold text-foreground">
                4. Investment Disclaimer
              </h3>
              <p>By investing with SEAM LLC, you acknowledge that:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Returns are market-dependent</li>
                <li>Past performance does not guarantee future results</li>
                <li>All investments involve inherent financial risk</li>
              </ul>
              <p>SEAM LLC does not guarantee any fixed rate of return.</p>

              <h3 className="text-sm font-semibold text-foreground">
                5. Deposits & Withdrawals
              </h3>
              <p className="font-medium text-foreground">Deposits</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Accepted only via cryptocurrency</li>
                <li>Minimum investment amount: USD 1,000</li>
              </ul>
              <p className="font-medium text-foreground mt-2">Withdrawals</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Processed within 30 business days</li>
                <li>
                  Subject to internal verification and security protocols
                </li>
              </ul>

              <h3 className="text-sm font-semibold text-foreground">
                6. Client Obligations
              </h3>
              <p>Clients must agree to:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Provide accurate and truthful information</li>
                <li>Avoid fraudulent, suspicious, or abusive activities</li>
                <li>Comply with all verification and compliance procedures</li>
                <li>Not misuse platform services in any manner</li>
              </ul>

              <h3 className="text-sm font-semibold text-foreground">
                7. Limitation of Liability
              </h3>
              <p>SEAM LLC is not liable for:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Losses arising from market fluctuations</li>
                <li>Delays caused by blockchain network congestion</li>
                <li>
                  Force majeure events including technical failures, cyber
                  incidents, or natural disasters
                </li>
              </ul>
              <p>
                Clients acknowledge and accept that investment risks are borne
                solely by them.
              </p>

              <h3 className="text-sm font-semibold text-foreground">
                8. Account Termination
              </h3>
              <p>
                SEAM LLC reserves the right to terminate or suspend an account due
                to prolonged inactivity, legal or compliance-related reasons, or
                threats to platform integrity or user safety.
              </p>

              <h3 className="text-sm font-semibold text-foreground">
                9. Governing Law
              </h3>
              <p>
                These Terms are governed by the laws of St. Vincent &amp; the
                Grenadines. Any disputes shall fall under the exclusive
                jurisdiction of its courts.
              </p>

              <h3 className="text-sm font-semibold text-foreground">
                10. Referral Program
              </h3>
              <p>
                Participation in any referral program requires compliance with
                all applicable rules and guidelines. SEAM LLC may modify or
                withdraw the program at any time without notice.
              </p>

              <h3 className="text-sm font-semibold text-foreground">
                11. Contact Information
              </h3>
              <p>Email: support@seamasset.com</p>
            </>
          ) : (
            <>
              <h3 className="text-sm font-semibold text-foreground">
                1. Introduction
              </h3>
              <p>
                SEAM LLC (“we”, “our”, or “us”) is committed to protecting your
                personal information. This Privacy Policy explains how we
                collect, store, use, and safeguard your data when you use our
                services.
              </p>

              <h3 className="text-sm font-semibold text-foreground">
                2. Company Information
              </h3>
              <p>
                Registered Name: SEAM LLC<br />
                Jurisdiction: St. Vincent &amp; the Grenadines<br />
                Registered Office: St. Vincent &amp; the Grenadines
              </p>

              <h3 className="text-sm font-semibold text-foreground">
                3. Information We Collect
              </h3>
              <p className="font-medium text-foreground">Personal Information</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Full Name</li>
                <li>Email Address</li>
                <li>Phone Number</li>
                <li>Date of Birth</li>
                <li>Residential Address</li>
              </ul>

              <p className="font-medium text-foreground mt-2">
                Financial Information
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Declared income range</li>
                <li>Investment amount</li>
                <li>Cryptocurrency wallet information</li>
              </ul>

              <p>
                We do not collect cookies, IP address data, analytics, or browsing
                behavior.
              </p>

              <h3 className="text-sm font-semibold text-foreground">
                4. How We Use Your Information
              </h3>
              <ul className="list-disc pl-5 space-y-1">
                <li>Client onboarding and verification</li>
                <li>Assessing investment suitability</li>
                <li>Sending in-app/platform notifications</li>
                <li>Improving service delivery and user experience</li>
              </ul>

              <h3 className="text-sm font-semibold text-foreground">
                5. Data Sharing
              </h3>
              <p>
                SEAM LLC does not share your personal or financial information
                with any external third parties.
              </p>

              <h3 className="text-sm font-semibold text-foreground">
                6. Data Storage
              </h3>
              <p>
                All data is stored securely using strict access control and
                encryption measures.
              </p>

              <h3 className="text-sm font-semibold text-foreground">
                7. Data Retention
              </h3>
              <p>
                Data is retained while your account remains active and deleted
                upon verified account closure request.
              </p>

              <h3 className="text-sm font-semibold text-foreground">
                8. User Rights
              </h3>
              <p>
                You may request deletion of your personal information by
                contacting support@seamassetmanagement.com.
              </p>

              <h3 className="text-sm font-semibold text-foreground">
                9. Communication Consent
              </h3>
              <p>
                You consent to receiving in-app/platform notifications only. No
                promotional emails, SMS, or WhatsApp messages are sent.
              </p>

              <h3 className="text-sm font-semibold text-foreground">
                10. Security Measures
              </h3>
              <p>
                We apply internal security protocols including restricted access,
                encryption, and secure storage systems.
              </p>

              <h3 className="text-sm font-semibold text-foreground">
                11. Contact Information
              </h3>
              <p>Email: support@seamasset.com</p>
            </>
          )}
        </div>

        <DialogFooter className="mt-4">
          <DialogClose asChild>
            <Button type="button" variant="default">
              Close
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LegalModal;
