import { z } from 'zod';

const EmailSchema = z.strictObject({
  template: z.string().min(1).optional(), // Should be required but empty on local env
  subject: z.string().min(1),
  to: z.string().min(1),
  from: z.string().min(1),
  fromName: z.string().min(1),
  variables: z.record(z.string(), z.unknown()).optional(),
  tags: z.array(z.string().min(1)).optional(),
});

export type EmailProps = z.infer<typeof EmailSchema>;

export class Email {
  readonly template?: string;
  readonly subject: string;
  readonly to: string;
  readonly from: string;
  readonly fromName: string;
  readonly variables: Record<string, unknown>;
  readonly tags?: string[];

  constructor({ template, subject, to, from, fromName, variables, tags }: EmailProps) {
    this.template = template;
    this.subject = subject;
    this.to = to;
    this.from = from;
    this.fromName = fromName;
    this.variables = variables || {};
    this.tags = tags;

    EmailSchema.parse(this);
  }

  get payload(): EmailProps {
    return {
      template: this.template,
      subject: this.subject,
      to: this.to,
      from: this.from,
      fromName: this.fromName,
      variables: this.variables,
      tags: this.tags,
    };
  }
}
