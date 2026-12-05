import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role, type AuthenticatedUser } from '../auth/roles.config';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ApproveSuggestionDto } from './dto/approve-suggestion.dto';
import { ListSuggestionsQueryDto } from './dto/list-suggestions.query.dto';
import { RejectSuggestionDto } from './dto/reject-suggestion.dto';
import { SuggestionsService } from './suggestions.service';

@Controller('suggestions')
export class SuggestionsController {
  constructor(private readonly suggestionsService: SuggestionsService) {}

  @Roles(Role.ADMIN, Role.MANAGER)
  @Get()
  listSuggestions(@Query() query: ListSuggestionsQueryDto) {
    return this.suggestionsService.listSuggestions(query);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Get(':id')
  getSuggestion(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.suggestionsService.getSuggestion(id);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  approveSuggestion(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ApproveSuggestionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.suggestionsService.approveSuggestion(id, dto, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  rejectSuggestion(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RejectSuggestionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.suggestionsService.rejectSuggestion(id, dto, user);
  }
}
