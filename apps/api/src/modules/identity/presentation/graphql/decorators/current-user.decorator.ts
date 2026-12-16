import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

import type { AuthenticatedPrincipal } from '../types/authenticated-principal.js';

interface GraphQLContext {
  req?: { principal?: AuthenticatedPrincipal };
}

export const currentUserFactory = (
  _data: unknown,
  context: ExecutionContext,
): AuthenticatedPrincipal | undefined => {
  const gqlContext = GqlExecutionContext.create(context).getContext<GraphQLContext>();
  return gqlContext.req?.principal;
};

export const CurrentUser = createParamDecorator(currentUserFactory);
