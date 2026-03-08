export declare function sendEmail(to: string, subject: string, html: string): Promise<void>;
export declare function buildOtpEmail(name: string, otp: string, purpose: string): string;
export declare function buildWelcomeEmail(name: string): string;
export declare function buildPasswordResetEmail(name: string, resetUrl: string): string;
//# sourceMappingURL=email.d.ts.map