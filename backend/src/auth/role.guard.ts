import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Request } from 'express';
import { SessionUser } from './auth.types';

function guardFor(role: SessionUser['role']): new () => CanActivate {
  @Injectable()
  class RoleGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
      const req = context.switchToHttp().getRequest<Request>();
      if (req.user?.role !== role) {
        throw new ForbiddenException(`Rota exclusiva de ${role.toLowerCase()}`);
      }
      return true;
    }
  }
  return RoleGuard;
}

// Precisam rodar depois do AuthGuard (que popula req.user).
export const OrganizerGuard = guardFor('ORGANIZER');
export const ParticipantGuard = guardFor('PARTICIPANT');
