import { IsOptional, IsUUID } from 'class-validator';

export class DeleteServiceQueryDto {
  /** Required when the service is in use: everyone using it is switched to this service first. */
  @IsOptional()
  @IsUUID()
  reassignTo?: string;
}
