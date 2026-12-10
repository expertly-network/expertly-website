import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ServiceDto {
  @ApiProperty() id!: string;
  @ApiProperty() categoryId!: string;
  @ApiProperty() name!: string;
  @ApiProperty() sortOrder!: number;
  @ApiProperty() isCustom!: boolean;
  @ApiProperty() isActive!: boolean;
}

export class CreateServiceRequest {
  @ApiProperty() name!: string;
  @ApiPropertyOptional() isCustom?: boolean;
}

export type UpdateServiceRequest = Partial<
  CreateServiceRequest & {
    sortOrder: number;
    isActive: boolean;
    /** Move the service to this category (and so its service line). */
    categoryId: string;
    /**
     * Only with `categoryId`: "members stay". Everyone using this service (members, articles,
     * applications, Peer Connect, consultations) is switched to this service first, then the
     * service moves with no one on it. Omitted: everyone moves with the service.
     */
    reassignToServiceId: string;
  }
>;

// 🛡️ GET /v1/admin/services/:id/usage — who would be affected by moving or deleting a service.
export class ServiceUsageMemberDto {
  @ApiProperty() memberId!: string;
  @ApiProperty() name!: string;
  @ApiProperty() slug!: string;
}

export class ServiceUsageDto {
  @ApiProperty() serviceId!: string;
  @ApiProperty() memberCount!: number;
  /** At most 200, by name. `memberCount` is the full number. */
  @ApiProperty({ type: () => ServiceUsageMemberDto, isArray: true }) members!: ServiceUsageMemberDto[];
  @ApiProperty() articleCount!: number;
  @ApiProperty() applicationCount!: number;
  @ApiProperty() peerConnectCount!: number;
  /** Not blocking: a deleted service's consultation requests would keep a null service otherwise. */
  @ApiProperty() consultationCount!: number;
  /** True when anything but consultations uses it: delete needs `reassignTo`. */
  @ApiProperty() inUse!: boolean;
}
