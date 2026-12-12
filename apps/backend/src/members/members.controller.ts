import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/auth.types';
import { optionalUserId } from '../auth/optional-user-id';
import {
  MemberCountryCountDto,
  MemberServiceCountDto,
  MemberDto,
  MemberListItemDto,
  MyMemberProfileDto,
  UploadResponse,
} from '@shared/member';
import type { MemberEditSection } from '@shared/member';
import type { SaveMemberSectionResponse } from '@shared/member-verification';
import { MembersService } from './members.service';
import { MEMBER_EDIT_SECTION_ENUM, SaveMemberSectionDto } from './dto/save-section.dto';
import { CreateUploadDto } from './dto/create-upload.dto';
import { UpdateMemberDto } from './dto/update-member.dto';
import { ListMembersQueryDto } from './dto/list-members-query.dto';
import { RATE_LIMITS, RateLimit } from '../common/rate-limit/rate-limit.decorator';

@Controller('members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  // 🌐 Public — the member directory, one page at a time (pageSize ≤ 50).
  @Public()
  @Get()
  async list(
    @Query() query: ListMembersQueryDto,
    @Res({ passthrough: true }) reply: FastifyReply
  ): Promise<MemberListItemDto[]> {
    const { items, total } = await this.membersService.list(query);
    // Total matches across all pages (as GET /v1/events does); the body stays a plain array.
    reply.header('X-Total-Count', String(total));
    return items;
  }

  // 🌐 Public — listed members per country, for the home page globe. Two segments, so it never
  // collides with a slug read.
  @Public()
  @Get('stats/countries')
  countByCountry(): Promise<MemberCountryCountDto[]> {
    return this.membersService.countByCountry();
  }

  // 🌐 Public — the services listed members offer and how many offer each (home page services count).
  @Public()
  @Get('stats/services')
  countByService(): Promise<MemberServiceCountDto[]> {
    return this.membersService.countByService();
  }

  @Public()
  @Get(':slug/preview')
  findPreview(@Param('slug') slug: string): Promise<MemberListItemDto> {
    return this.membersService.findPreviewBySlug(slug);
  }

  // 🌐 Public — counts one view of a member's profile (the profile page calls it once per visit,
  // signed in or not). Always 204, even for an unknown slug or the member viewing themself, which
  // simply don't count — so the response says nothing about either.
  @Public()
  @HttpCode(204)
  @Post(':slug/views')
  async recordView(@Param('slug') slug: string, @Headers('authorization') authorization?: string): Promise<void> {
    await this.membersService.recordProfileView(slug, await optionalUserId(authorization));
  }

  // 👤 Member — the caller's own profile id + slug. Two segments, so it never collides with a
  // single-segment slug read below.
  @Roles('member')
  @Get('me/profile')
  findMine(@CurrentUser() user: AuthenticatedUser): Promise<MyMemberProfileDto> {
    return this.membersService.findMine(user);
  }

  // Profile read is by slug (e.g. /v1/members/priya-menon), not UUID — the slug is what shows in
  // the browser's address bar. Owner/admin write routes below stay keyed on the UUID.
  @Get(':slug')
  findOne(@Param('slug') slug: string, @CurrentUser() user: AuthenticatedUser): Promise<MemberDto> {
    return this.membersService.findOneBySlug(slug, user);
  }

  @Roles('member')
  @RateLimit('upload', ...RATE_LIMITS.upload)
  @Post(':id/uploads')
  requestUpload(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateUploadDto
  ): Promise<UploadResponse> {
    return this.membersService.requestUpload(id, user, dto);
  }

  // 🔑 member, owner-only — replaces one profile section and applies it at once. An admin verifies
  // afterwards; new/materially changed items show "Pending Verification" until then.
  @Roles('member')
  @RateLimit('write', ...RATE_LIMITS.write)
  @Put(':id/sections/:section')
  saveSection(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('section', new ParseEnumPipe(MEMBER_EDIT_SECTION_ENUM)) section: MemberEditSection,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SaveMemberSectionDto
  ): Promise<SaveMemberSectionResponse> {
    return this.membersService.saveSection(id, user, section, dto.payload);
  }

  // 🔑 member, owner-only — the member's directly-editable fields (availability switch + note,
  // profile photo), any combination in one request. Applies immediately, no moderation queue.
  @Roles('member')
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateMemberDto
  ): Promise<MemberDto> {
    return this.membersService.updateOwnProfile(id, user, dto);
  }
}
