export const TOKEN_PROVIDER = Symbol('TOKEN_PROVIDER');

export interface AccessTokenClaims {
  sub: string;
  iss: string;
  aud: string;
  iat: number;
  exp: number;
}

export interface TokenProvider {
  signAccessToken(userId: string): Promise<string>;
  verifyAccessToken(token: string): Promise<AccessTokenClaims>;
}
