import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role, type AuthenticatedUser } from '../auth/roles.config';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CreateTeamMemberDto } from './dto/create-team-member.dto';
import { ListTeamQueryDto } from './dto/list-team.query.dto';
import {
  UpdateProfileDto,
  UpdateTeamMemberDto,
} from './dto/update-team-member.dto';
import { TeamService } from './team.service';

@Controller('team')
export class TeamController {
  constructor(private readonly teamService: TeamService) {}

  @Get()
  listMembers(
    @Query() query: ListTeamQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.teamService.listMembers(query, user);
  }

  @Get('me')
  getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.teamService.getMyProfile(user);
  }

  @Patch('me')
  updateMyProfile(
    @Body() dto: UpdateProfileDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.teamService.updateMyProfile(dto, user);
  }

  @Roles(Role.ADMIN)
  @Post()
  createMember(
    @Body() dto: CreateTeamMemberDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.teamService.createMember(dto, user);
  }

  @Roles(Role.ADMIN)
  @Patch(':id')
  updateMember(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateTeamMemberDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.teamService.updateMember(id, dto, user);
  }
}
