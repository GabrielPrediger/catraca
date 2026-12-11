import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Response } from 'express';
import { PartnerApiError } from './partner.errors';

/**
 * O contrato da API de parceiros exige o corpo exato {"error": "<codigo>"} — sem os campos
 * padrão do Nest (statusCode/message). Este filtro garante isso em toda a superfície /api/partner.
 *
 * Achado da avaliação independente de F05: um `@Catch()` cego demais faria até um erro de
 * infraestrutura de verdade (banco fora do ar, por exemplo) virar `422 invalid_request` —
 * mascarando uma falha real como se fosse erro do cliente. Por isso a distinção abaixo: qualquer
 * `HttpException` (que é o que o `ValidationPipe`/guards do Nest lançam para erros ESPERADOS de
 * validação/entrada) ainda vira `422 invalid_request` per o contrato; qualquer OUTRA coisa
 * (um erro não tratado, de verdade inesperado) é logada e devolve 500 — fora do contrato fixo
 * (que não define nenhum corpo pra esse caso), mas não finge ser um erro do cliente que não foi.
 */
@Catch()
export class PartnerExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PartnerExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof PartnerApiError) {
      res.status(exception.statusCode).json({ error: exception.code });
      return;
    }
    if (exception instanceof UnauthorizedException) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    if (exception instanceof HttpException) {
      // Ex.: falha de validação do class-validator (ValidationPipe) -> invalid_request.
      res.status(422).json({ error: 'invalid_request' });
      return;
    }
    this.logger.error('Erro não tratado na API de parceiros', exception as Error);
    res.status(500).json({ error: 'internal_error' });
  }
}
