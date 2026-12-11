import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

@InputType()
export class ExecuteRestRequestInputModel {
  @Field(() => ID)
  @IsUUID()
  endpointId!: string;

  @Field(() => ID)
  @IsUUID()
  environmentId!: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60000)
  timeoutMs?: number;
}
