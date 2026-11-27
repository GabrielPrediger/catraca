import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { AuthService } from './auth.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const token = req.cookies?.[this.auth.cookieName()];
    if (!token) {
      throw new UnauthorizedException('Sessão ausente');
    }
    try {
      req.user = this.auth.verify(token);
    } catch {
      throw new UnauthorizedException('Sessão inválida');
    }
    return true;
  }
}
