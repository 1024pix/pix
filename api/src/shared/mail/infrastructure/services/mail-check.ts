import { Resolver } from 'node:dns/promises';

type ResolveMx = (domainName: string) => Promise<unknown>;

const resolver = new Resolver();

let resolveMx: ResolveMx = resolver.resolveMx.bind(resolver);

const assertEmailDomainHasMx = function (emailAddress: string): Promise<boolean> {
  const domainName = emailAddress.replace(/.*@/g, '');
  return resolveMx(domainName).then(() => true);
};

const setResolveMx = function (resolveMxFn: ResolveMx): void {
  resolveMx = resolveMxFn;
};

const clearResolveMx = function (): void {
  resolveMx = resolver.resolveMx.bind(resolver);
};

export const mailCheck = { assertEmailDomainHasMx, clearResolveMx, setResolveMx };
