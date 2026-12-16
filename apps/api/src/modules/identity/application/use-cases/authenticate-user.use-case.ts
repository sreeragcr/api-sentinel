import type { TokenProvider } from '../ports/token-provider.port.js';
import {
  LoginUserUseCase,
  type LoggedInUser,
  type LoginUserInput,
} from './login-user.use-case.js';

export interface AuthenticationResult {
  accessToken: string;
  user: LoggedInUser;
}

export class AuthenticateUserUseCase {
  constructor(
    private readonly loginUser: LoginUserUseCase,
    private readonly tokenProvider: TokenProvider,
  ) {}

  async execute(input: LoginUserInput): Promise<AuthenticationResult> {
    const user = await this.loginUser.execute(input);
    const accessToken = await this.tokenProvider.signAccessToken(user.id);

    return { accessToken, user };
  }
}
