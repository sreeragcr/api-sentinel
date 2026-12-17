import { CanActivate, Injectable, type ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { GraphQLError } from 'graphql';

import { InvalidAccessTokenError } from '../../../application/errors/invalid-access-token.error.js';
import { InvalidCredentialsError } from '../../../application/errors/invalid-credentials.error.js';
import { UserNotFoundError } from '../../../application/errors/user-not-found.error.js';
import { GetCurrentUserUseCase } from '../../../application/use-cases/get-current-user.use-case.js';
import { TOKEN_PROVIDER, type TokenProvider } from '../../../application/ports/token-provider.port.js';
import type { AuthenticatedPrincipal } from '../types/authenticated-principal.js';
import { Inject } from '@nestjs/common';

interface GraphQLRequest {
  headers?: { authorization?: string };
  principal?: AuthenticatedPrincipal;
}

interface GraphQLContext {
  req: GraphQLRequest;
}

@Injectable()
export class GqlJwtAuthGuard implements CanActivate {
  constructor(
    @Inject(TOKEN_PROVIDER) private readonly tokenProvider: TokenProvider,
    private readonly getCurrentUserUseCase: GetCurrentUserUseCase,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const gqlContext = GqlExecutionContext.create(context).getContext<GraphQLContext>();
    delete gqlContext.req?.principal;
    const authorization = gqlContext.req?.headers?.authorization;
    const token = this.extractBearerToken(authorization);

    if (!token) {
      throw this.unauthenticatedError();
    }

    try {
      const claims = await this.tokenProvider.verifyAccessToken(token);
      await this.getCurrentUserUseCase.execute(claims.sub);
      gqlContext.req.principal = { userId: claims.sub };
      return true;
    } catch (error: unknown) {
      if (
        error instanceof InvalidAccessTokenError ||
        error instanceof InvalidCredentialsError ||
        error instanceof UserNotFoundError
      ) {
        throw this.unauthenticatedError();
      }
      throw error;
    }
  }

  private extractBearerToken(header: string | undefined): string | null {
    if (!header) return null;
    const match = /^Bearer\s+([^\s]+)$/i.exec(header);
    return match?.[1] ?? null;
  }

  private unauthenticatedError(): GraphQLError {
    return new GraphQLError('Authentication required', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
}
