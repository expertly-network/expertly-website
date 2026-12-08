import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/types/auth.types';
import type {
  ConsultationEligibilityResponse,
  ConsultationQuotaResponse,
  ConsultationMessageDto,
  ConsultationRequestDto,
} from '@shared/consultation-request';
import { ConsultationsRepository, type ConsultationMessageRow } from './consultations.repository';
import { CreateConsultationRequestDto } from './dto/create-consultation-request.dto';
import { UpdateConsultationStatusDto } from './dto/update-consultation-status.dto';
import { CreateConsultationMessageDto } from './dto/create-consultation-message.dto';
import { UpdateConsultationDto } from './dto/update-consultation.dto';

const DEFAULT_LIMIT = 3;
const DEFAULT_WINDOW_DAYS = 1;
const DEFAULT_PENDING_COOLDOWN_DAYS = 15;
const WINDOW_EPOCH_MS = Date.parse('1970-01-01T08:00:00.000Z');

@Injectable()
export class ConsultationsService {
  constructor(private readonly repository: ConsultationsRepository) {}

  private rateLimit(): number {
    const parsed = Number(process.env.CONSULTATION_REQUEST_LIMIT);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_LIMIT;
  }

  private windowDays(): number {
    const parsed = Number(process.env.CONSULTATION_REQUEST_WINDOW_DAYS);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_WINDOW_DAYS;
  }

  // How long a still-pending request to the same member blocks a new one — not the same knob as
  // the rate limit above (that's a global count across all members; this is per-member, keyed off
  // an unanswered request specifically). Expires on its own after this many days so a member who
  // never responds doesn't block the requester forever.
  private pendingCooldownDays(): number {
    const parsed = Number(process.env.CONSULTATION_PENDING_COOLDOWN_DAYS);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_PENDING_COOLDOWN_DAYS;
  }

  // Fixed-size windows of `windowDays` days, anchored to 08:00 UTC against a fixed epoch — not a
  // rolling clock. See docs/superpowers/specs/2026-10-01-consultations-backend-design.md §4.
  private currentWindow(): { startIso: string; resetAt: string } {
    const windowMs = this.windowDays() * 24 * 60 * 60 * 1000;
    const now = Date.now();
    const elapsed = now - WINDOW_EPOCH_MS;
    const windowStart = WINDOW_EPOCH_MS + Math.floor(elapsed / windowMs) * windowMs;
    return {
      startIso: new Date(windowStart).toISOString(),
      resetAt: new Date(windowStart + windowMs).toISOString(),
    };
  }

  private async pendingCooldownStatus(
    requesterId: string,
    memberId: string
  ): Promise<{ blocked: boolean; retryAfter: string | null }> {
    const existingPending = await this.repository.findLatestPendingToMember(requesterId, memberId);
    if (!existingPending) return { blocked: false, retryAfter: null };

    const cooldownMs = this.pendingCooldownDays() * 24 * 60 * 60 * 1000;
    const pendingSinceMs = new Date(existingPending.createdAt).getTime();
    const retryAfter = new Date(pendingSinceMs + cooldownMs);
    return { blocked: Date.now() < retryAfter.getTime(), retryAfter: retryAfter.toISOString() };
  }

  // Both gates a new request to this member can hit — pending-duplicate cooldown (per-member)
  // checked first, then the daily rate limit (global across all members). Shared by create()
  // (enforces it) and checkEligibility() (reports it ahead of time, before the requester has
  // filled out the form at all) — one source of truth so the two can't drift.
  private async eligibility(requesterId: string, memberId: string): Promise<ConsultationEligibilityResponse> {
    const cooldown = await this.pendingCooldownStatus(requesterId, memberId);
    if (cooldown.blocked) {
      return { blocked: true, reason: 'pending', retryAfter: cooldown.retryAfter };
    }

    const { startIso, resetAt } = this.currentWindow();
    const count = await this.repository.countByRequesterSince(requesterId, startIso);
    if (count >= this.rateLimit()) {
      return { blocked: true, reason: 'rate_limited', retryAfter: resetAt };
    }

    return { blocked: false, reason: null, retryAfter: null };
  }

  // The caller's allowance in the current window — the same count and window eligibility() checks,
  // reported as numbers so the UI can show "2 of 3 left today".
  async quota(requester: AuthenticatedUser): Promise<ConsultationQuotaResponse> {
    const { startIso, resetAt } = this.currentWindow();
    const limit = this.rateLimit();
    const used = await this.repository.countByRequesterSince(requester.id, startIso);
    return { limit, used, remaining: Math.max(0, limit - used), resetAt };
  }

  // Read-only probe for the frontend to call before even opening the request form — same rules
  // create() enforces, just reported instead of thrown, so the user finds out without filling
  // out the whole form first.
  async checkEligibility(requester: AuthenticatedUser, memberId: string): Promise<ConsultationEligibilityResponse> {
    return this.eligibility(requester.id, memberId);
  }

  async create(requester: AuthenticatedUser, dto: CreateConsultationRequestDto): Promise<ConsultationRequestDto> {
    if (dto.memberId === requester.id) {
      throw new BadRequestException({
        code: 'CONSULTATION_SELF',
        message: 'You cannot request a consultation with yourself.',
      });
    }

    if (!dto.serviceId && !dto.customServiceLabel?.trim()) {
      throw new BadRequestException({
        code: 'CONSULTATION_SERVICE_REQUIRED',
        message: 'Please select a service, or describe it under "Other".',
      });
    }

    // Independent reads — run together, then evaluate in order.
    const [target, memberActive, offersService, eligibility] = await Promise.all([
      this.repository.findProfileRole(dto.memberId),
      this.repository.isMemberProfileActive(dto.memberId),
      dto.serviceId ? this.repository.isMemberService(dto.memberId, dto.serviceId) : Promise.resolve(true),
      this.eligibility(requester.id, dto.memberId),
    ]);
    // One error for "no such member" and "member deactivated" — don't leak which.
    if (!target || target.role !== 'member' || target.status !== 'active' || !memberActive) {
      throw new BadRequestException({ code: 'CONSULTATION_MEMBER_NOT_FOUND', message: 'No such member.' });
    }
    // A provided serviceId must actually be one of this member's own offered services — never
    // trust an arbitrary services.id from the client.
    if (!offersService) {
      throw new BadRequestException({
        code: 'CONSULTATION_SERVICE_NOT_OFFERED',
        message: 'Selected service is not offered by this member.',
      });
    }

    if (eligibility.blocked && eligibility.reason === 'pending') {
      throw new HttpException(
        {
          code: 'CONSULTATION_PENDING_EXISTS',
          message: 'You already have a pending request with this member.',
          retryAfter: eligibility.retryAfter,
        },
        HttpStatus.CONFLICT
      );
    }
    if (eligibility.blocked && eligibility.reason === 'rate_limited') {
      throw new HttpException(
        {
          code: 'CONSULTATION_RATE_LIMITED',
          message: 'Too many consultation requests — try again later.',
          resetAt: eligibility.retryAfter,
        },
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    return this.repository.insert({
      requester_id: requester.id,
      member_id: dto.memberId,
      requester_name: dto.name,
      requester_contact_email: dto.email,
      requester_phone: dto.phone,
      message: dto.message,
      service_id: dto.serviceId ?? null,
      custom_service_label: dto.serviceId ? null : (dto.customServiceLabel?.trim() ?? null),
    });
  }

  async findMine(requesterId: string): Promise<ConsultationRequestDto[]> {
    const requests = await this.repository.findByRequesterId(requesterId);
    const withMember = await this.enrichWithMemberInfo(requests);
    return this.enrichWithServiceInfo(withMember);
  }

  async findReceived(member: AuthenticatedUser): Promise<ConsultationRequestDto[]> {
    if (member.role !== 'member') {
      throw new ForbiddenException({
        code: 'CONSULTATION_MEMBERS_ONLY',
        message: 'Only members receive consultation requests.',
      });
    }
    const requests = await this.repository.findByMemberId(member.id);
    const withRequester = await this.enrichWithRequesterInfo(requests);
    return this.enrichWithServiceInfo(withRequester);
  }

  // PATCH :id — one endpoint, two participants, authorized per field. A request carries either the
  // member's decision (status + responseMessage) or the requester's rating, never both — they're
  // different people, so a mixed body is a client bug, not a partial success.
  async update(id: string, user: AuthenticatedUser, dto: UpdateConsultationDto): Promise<ConsultationRequestDto> {
    const deciding = dto.status !== undefined || dto.responseMessage !== undefined;
    const rating = dto.rating !== undefined;
    if (!deciding && !rating) {
      throw new BadRequestException({
        code: 'NOTHING_TO_UPDATE',
        message: 'Send a decision (status + responseMessage) or a rating.',
      });
    }
    if (deciding && rating) {
      throw new BadRequestException({
        code: 'MIXED_UPDATE',
        message: 'A decision and a rating come from different participants — send them separately.',
      });
    }
    return deciding ? this.decide(id, user, dto) : this.rate(id, user, dto.rating as number);
  }

  // Member-only — the member the request was sent to.
  private async decide(
    id: string,
    member: AuthenticatedUser,
    dto: UpdateConsultationDto
  ): Promise<ConsultationRequestDto> {
    if (dto.status === undefined || dto.responseMessage === undefined) {
      throw new BadRequestException({
        code: 'DECISION_INCOMPLETE',
        message: 'status and responseMessage must be sent together.',
      });
    }
    const existing = await this.repository.findById(id);
    if (existing.memberId !== member.id) {
      throw new ForbiddenException({
        code: 'CONSULTATION_NOT_PARTICIPANT',
        message: 'You can only update your own consultation requests.',
      });
    }
    // Claim-based like RolesGuard: a deactivated member keeps their history but can't act on it.
    if (member.memberStatus === 'deactivated') throw this.memberDeactivated();
    const updated = await this.repository.updateStatus(id, dto.status, dto.responseMessage);
    if (!updated) {
      throw new ConflictException({
        code: 'CONSULTATION_ALREADY_DECIDED',
        message: 'This consultation request has already been decided.',
      });
    }
    return updated;
  }

  // Requester-only — once the member has completed the request; the message thread closes on the
  // requester's side at that point and the rating replaces it.
  private async rate(id: string, requester: AuthenticatedUser, rating: number): Promise<ConsultationRequestDto> {
    const existing = await this.repository.findById(id);
    if (existing.requesterId !== requester.id) {
      throw new ForbiddenException({
        code: 'CONSULTATION_NOT_PARTICIPANT',
        message: 'You can only rate your own consultation requests.',
      });
    }
    // Only a completed consultation is a conversation worth rating — a declined one never happened.
    if (existing.status !== 'completed') {
      throw new ConflictException({
        code: 'CONSULTATION_NOT_COMPLETED',
        message: 'Only completed consultations can be rated.',
      });
    }
    if (existing.rating !== null && existing.rating !== undefined) throw this.ratingAlreadySet();
    const updated = await this.repository.updateRating(id, requester.id, rating);
    if (!updated) {
      // Lost a race with a concurrent rating (or the status changed under us) — re-read to say which.
      const current = await this.repository.findById(id);
      if (current.rating !== null && current.rating !== undefined) throw this.ratingAlreadySet();
      throw new ConflictException({
        code: 'CONSULTATION_NOT_COMPLETED',
        message: 'Only completed consultations can be rated.',
      });
    }
    return updated;
  }

  private ratingAlreadySet(): ConflictException {
    return new ConflictException({
      code: 'RATING_ALREADY_SET',
      message: 'This consultation has already been rated.',
    });
  }

  async adminList(): Promise<ConsultationRequestDto[]> {
    const requests = await this.repository.findAll();
    const withMember = await this.enrichWithMemberInfo(requests);
    const withRequester = await this.enrichWithRequesterInfo(withMember);
    return this.enrichWithServiceInfo(withRequester);
  }

  async adminUpdateStatus(id: string, dto: UpdateConsultationStatusDto): Promise<ConsultationRequestDto> {
    await this.repository.findById(id);
    const updated = await this.repository.updateStatus(id, dto.status, dto.responseMessage);
    if (!updated) {
      throw new ConflictException({
        code: 'CONSULTATION_ALREADY_DECIDED',
        message: 'This consultation request has already been decided.',
      });
    }
    return updated;
  }

  private memberDeactivated(): ForbiddenException {
    return new ForbiddenException({ code: 'MEMBER_DEACTIVATED', message: 'Your member profile is deactivated.' });
  }

  // Either participant can read/post — not gated by the request's current status, so the thread
  // stays open for follow-up after a decision.
  private async assertParticipant(requestId: string, user: AuthenticatedUser): Promise<ConsultationRequestDto> {
    const request = await this.repository.findById(requestId);
    if (request.requesterId !== user.id && request.memberId !== user.id) {
      throw new ForbiddenException({
        code: 'CONSULTATION_NOT_PARTICIPANT',
        message: 'You do not have access to this consultation request.',
      });
    }
    return request;
  }

  async listMessages(requestId: string, user: AuthenticatedUser): Promise<ConsultationMessageDto[]> {
    await this.assertParticipant(requestId, user);
    const messages = await this.repository.findMessagesByRequestId(requestId);
    return this.enrichMessages(messages);
  }

  async postMessage(
    requestId: string,
    user: AuthenticatedUser,
    dto: CreateConsultationMessageDto
  ): Promise<ConsultationMessageDto> {
    const request = await this.assertParticipant(requestId, user);
    if (request.memberId === user.id && user.memberStatus === 'deactivated') throw this.memberDeactivated();
    if (request.status !== 'pending') {
      throw new ConflictException({
        code: 'CONSULTATION_ALREADY_DECIDED',
        message: 'This conversation has ended — the request has already been decided.',
      });
    }
    const inserted = await this.repository.insertMessage(requestId, user.id, dto.body);
    const [enriched] = await this.enrichMessages([inserted]);
    return enriched;
  }

  private async enrichMessages(messages: ConsultationMessageRow[]): Promise<ConsultationMessageDto[]> {
    const senderIds = [...new Set(messages.map((m) => m.senderId))];
    const profiles = await this.repository.findProfilesByIds(senderIds);
    return messages.map((m) => {
      const profile = profiles.get(m.senderId);
      return {
        ...m,
        senderName: profile ? `${profile.firstName} ${profile.lastName}`.trim() : 'Unknown',
        senderAvatarUrl: profile?.avatarUrl ?? null,
      };
    });
  }

  private async enrichWithMemberInfo(requests: ConsultationRequestDto[]): Promise<ConsultationRequestDto[]> {
    const memberIds = [...new Set(requests.map((r) => r.memberId))];
    const [profiles, firms] = await Promise.all([
      this.repository.findProfilesByIds(memberIds),
      this.repository.findMemberFirmsByProfileIds(memberIds),
    ]);
    return requests.map((r) => {
      const profile = profiles.get(r.memberId);
      const firm = firms.get(r.memberId);
      return {
        ...r,
        memberName: profile ? `${profile.firstName} ${profile.lastName}`.trim() : null,
        memberFirmName: firm?.firmName ?? null,
        memberHeadline: firm?.headline ?? null,
        // member_profiles.photo_path (the member's real uploaded photo) takes priority over
        // profiles.avatar_url, same as MembersRepository's own resolution — avatar_url is empty
        // for most members.
        memberAvatarUrl: firm?.photoPath ? this.repository.buildPhotoUrl(firm.photoPath) : (profile?.avatarUrl ?? null),
        memberCity: firm?.city ?? null,
        memberCountry: firm?.country ?? null,
        memberSlug: firm?.slug ?? null,
      };
    });
  }

  private async enrichWithServiceInfo(requests: ConsultationRequestDto[]): Promise<ConsultationRequestDto[]> {
    const serviceIds = [...new Set(requests.map((r) => r.serviceId).filter((id): id is string => Boolean(id)))];
    const serviceNames = await this.repository.findServiceNamesByIds(serviceIds);
    return requests.map((r) => ({
      ...r,
      serviceName: r.serviceId ? (serviceNames.get(r.serviceId) ?? null) : null,
    }));
  }

  private async enrichWithRequesterInfo(requests: ConsultationRequestDto[]): Promise<ConsultationRequestDto[]> {
    const requesterIds = [...new Set(requests.map((r) => r.requesterId))];
    const [profiles, firms] = await Promise.all([
      this.repository.findProfilesByIds(requesterIds),
      this.repository.findMemberFirmsByProfileIds(requesterIds),
    ]);
    return requests.map((r) => {
      const profile = profiles.get(r.requesterId);
      const isMember = profile?.role === 'member';
      const firm = isMember ? firms.get(r.requesterId) : undefined;
      return {
        ...r,
        requesterIsVerifiedMember: isMember,
        requesterFirmName: firm?.firmName ?? null,
        requesterAvatarUrl: firm?.photoPath
          ? this.repository.buildPhotoUrl(firm.photoPath)
          : (profile?.avatarUrl ?? null),
        requesterCity: firm?.city ?? null,
        requesterCountry: firm?.country ?? null,
      };
    });
  }
}
