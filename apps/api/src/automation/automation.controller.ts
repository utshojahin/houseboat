import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role, type AuthenticatedUser } from '../auth/roles.config';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AutomationService } from './automation.service';
import { BriefJobCallbackDto } from './dto/brief-job-callback.dto';
import { SubmitBriefJobDto } from './dto/submit-brief-job.dto';

@Controller('automation')
export class AutomationController {
  constructor(private readonly automationService: AutomationService) {}

  @Roles(Role.ADMIN, Role.MANAGER)
  @Get('brief-jobs')
  listBriefJobs() {
    return this.automationService.listBriefJobs();
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Get('brief-jobs/:id')
  getBriefJob(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.automationService.getBriefJob(id);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post('brief-jobs')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  submitBriefJob(
    @Body() dto: SubmitBriefJobDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.automationService.submitBriefJob(dto, user);
  }

  @Public()
  @Post('callbacks/brief-job')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  handleCallback(
    @Body() dto: BriefJobCallbackDto,
    @Headers('x-houseboat-webhook-secret') webhookSecret: string | undefined,
  ) {
    return this.automationService.handleCallback(dto, webhookSecret);
  }
}
