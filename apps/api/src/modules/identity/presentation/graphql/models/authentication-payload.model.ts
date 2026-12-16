import { Field, ObjectType } from '@nestjs/graphql';
import { AuthenticatedUserModel } from './authenticated-user.model.js';

@ObjectType()
export class AuthenticationPayloadModel {
  @Field(() => String)
  accessToken!: string;

  @Field(() => AuthenticatedUserModel)
  user!: AuthenticatedUserModel;
}
