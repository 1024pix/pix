import type { Type } from '@warp-drive/core/types/symbols';
import Model, { attr } from '@warp-drive/legacy/model';
import type { DateTransform, NumberTransform, StringTransform } from '@warp-drive/legacy/serializer/transform';

export const STATUSES = {
  PENDING: 'PENDING',
  EXPIRED: 'EXPIRED',
  ACTIVE: 'ACTIVE',
} as const;

export type CreditsLotStatus = (typeof STATUSES)[keyof typeof STATUSES];

export default class OrganizationCreditsLot extends Model {
  declare [Type]: 'organization-credits-lot';

  @attr<NumberTransform>('number') declare count: number | null;
  @attr<NumberTransform>('number') declare consumedCount: number | null;
  @attr<NumberTransform>('number') declare availableCount: number | null;
  @attr<DateTransform>('date') declare activationDate: Date | null;
  @attr<DateTransform>('date') declare expirationDate: Date | null;
  @attr<StringTransform>('string') declare reference: string | null;
  @attr<StringTransform>('string') declare status: CreditsLotStatus | null;
}
