import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { Request } from 'express';

@Injectable()
export class PartnerApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const provided = req.header('X-Api-Key') ?? '';
    const expected = process.env.PARTNER_API_KEY ?? '';

    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    const matches =
      expected.length > 0 && a.length === b.length && timingSafeEqual(a, b);

    if (!matches) {
      throw new UnauthorizedException('unauthorized');
    }
    return true;
  }
}
