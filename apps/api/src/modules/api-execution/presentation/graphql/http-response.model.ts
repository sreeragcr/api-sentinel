import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class HttpResponseModel {
  @Field(() => Int) statusCode!: number;
  @Field(() => String) body!: string;
  @Field(() => Int) durationMs!: number;
  @Field(() => [HttpResponseHeaderModel]) headers!: HttpResponseHeaderModel[];
}

@ObjectType()
export class HttpResponseHeaderModel {
  @Field(() => String) name!: string;
  @Field(() => String) value!: string;
}
