import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ConsentPoliciesService } from './consent-policies.service';
import { ConsentPoliciesRepository } from './consent-policies.repository';

// No routes: the documents themselves are frontend pages (apps/frontend/lib/legal/). This module
// only resolves which version of each is current, for recording consent on an application.
@Module({
  imports: [AuthModule],
  providers: [ConsentPoliciesService, ConsentPoliciesRepository],
  exports: [ConsentPoliciesService],
})
export class ConsentPoliciesModule {}
