export type MailOptions = {
  from: string;
  fromName: string;
  to: string;
  subject?: string;
  template?: string;
  variables?: Record<string, unknown>;
  tags?: string[] | null;
};

export interface MailingProvider {
  sendEmail(options: MailOptions): Promise<void>;
}
