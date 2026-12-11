import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { GraphQLError } from 'graphql';
import { ExecuteRestRequestUseCase } from '../../application/use-cases/execute-rest-request.use-case.js';
import { InvalidExecutionTimeoutError } from '../../application/errors/execution.errors.js';
import { ExecuteRestRequestInputModel } from './execute-rest-request.input.js';
import {
  HttpResponseHeaderModel,
  HttpResponseModel,
} from './http-response.model.js';

@Resolver()
export class ApiExecutionResolver {
  constructor(private readonly executeUseCase: ExecuteRestRequestUseCase) {}

  @Mutation(() => HttpResponseModel, { name: 'executeRestRequest' })
  async executeRestRequest(
    @Args('input') input: ExecuteRestRequestInputModel,
  ): Promise<HttpResponseModel> {
    try {
      const response = await this.executeUseCase.execute(input);
      return {
        ...response,
        headers: Object.entries(response.headers).map(
          ([name, value]): HttpResponseHeaderModel => ({ name, value }),
        ),
      };
    } catch (error) {
      if (error instanceof InvalidExecutionTimeoutError) {
        throw new GraphQLError(error.message, {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }
      throw error;
    }
  }
}
