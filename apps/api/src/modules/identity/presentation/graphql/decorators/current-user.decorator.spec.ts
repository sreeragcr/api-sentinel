import { describe, expect, it, vi } from 'vitest';
import { GqlExecutionContext } from '@nestjs/graphql';

import { currentUserFactory } from './current-user.decorator.js';

describe('CurrentUser', () => {
  it('retrieves the principal from GraphQL context', () => {
    const principal = { userId: 'user-123' };
    vi.spyOn(GqlExecutionContext, 'create').mockReturnValue({
      getContext: () => ({ req: { principal } }),
    } as never);
    expect(currentUserFactory(undefined, {} as never)).toBe(principal);
  });

  it('returns undefined when no principal is attached', () => {
    vi.spyOn(GqlExecutionContext, 'create').mockReturnValue({
      getContext: () => ({ req: {} }),
    } as never);
    expect(currentUserFactory(undefined, {} as never)).toBeUndefined();
  });
});
