import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/auth.types';
import {
  ConsultationEligibilityResponse,
  ConsultationMessageDto,
  ConsultationQuotaResponse,
  ConsultationRequestDto,
} from '@shared/consultation-request';
import { ConsultationsService } from './consultations.service';
import { CreateConsultationRequestDto } from './dto/create-consultation-request.dto';
import { CreateConsultationMessageDto } from './dto/create-consultation-message.dto';
import { UpdateConsultationDto } from './dto/update-consultation.dto';
import { RATE_LIMITS, RateLimit } from '../common/rate-limit/rate-limit.decorator';

// 🔑 Auth on create; 🔒 Owner on the rest — ownership/role checks live in ConsultationsService,
// not here.
@Controller('consultations')
export class ConsultationsController {
  constructor(private readonly service: ConsultationsService) {}

  @RateLimit('write', ...RATE_LIMITS.write)
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateConsultationRequestDto
  ): Promise<ConsultationRequestDto> {
    return this.service.create(user, dto);
  }

  // Read-only probe the frontend calls before opening the request form, so a requester who's
  // already blocked (a pending request to this member, or the daily rate limit) finds out before
  // filling the form out, not after submitting. Literal 'can-request' segment, not ':id' — never
  // collides with the ':id/...' routes below (those require a second literal segment this path
  // doesn't have).
  @Get('can-request/:memberId')
  checkEligibility(
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @CurrentUser() user: AuthenticatedUser
  ): Promise<ConsultationEligibilityResponse> {
    return this.service.checkEligibility(user, memberId);
  }

  // The caller's daily request allowance (limit / used / remaining / resetAt), for showing
  // "2 of 3 left today". Literal segment; no ':id' GET route can collide with it.
  @Get('quota')
  quota(@CurrentUser() user: AuthenticatedUser): Promise<ConsultationQuotaResponse> {
    return this.service.quota(user);
  }

  @Get('mine')
  findMine(@CurrentUser() user: AuthenticatedUser): Promise<ConsultationRequestDto[]> {
    return this.service.findMine(user.id);
  }

  @Get('received')
  findReceived(@CurrentUser() user: AuthenticatedUser): Promise<ConsultationRequestDto[]> {
    return this.service.findReceived(user);
  }

  // 🔒 Owner — either participant, authorized per field in the service: the member sends
  // `status` + `responseMessage` to decide, the requester sends `rating` once it's completed.
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateConsultationDto
  ): Promise<ConsultationRequestDto> {
    return this.service.update(id, user, dto);
  }

  // 🔒 Owner — either participant (requester or member) on this request, checked in the service.
  @Get(':id/messages')
  listMessages(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser
  ): Promise<ConsultationMessageDto[]> {
    return this.service.listMessages(id, user);
  }

  @RateLimit('write', ...RATE_LIMITS.write)
  @Post(':id/messages')
  postMessage(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateConsultationMessageDto
  ): Promise<ConsultationMessageDto> {
    return this.service.postMessage(id, user, dto);
  }
}
