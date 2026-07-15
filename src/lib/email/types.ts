/** Email seam — console/journal in demo, Resend in production. */
export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
}

export interface EmailProvider {
  readonly isDemo: boolean;
  send(message: EmailMessage): Promise<void>;
}
