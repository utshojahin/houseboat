import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role, type AuthenticatedUser } from '../auth/roles.config';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CreateMilestoneDto } from './dto/create-milestone.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { ListProjectsQueryDto } from './dto/list-projects.query.dto';
import { UpdateMilestoneDto } from './dto/update-milestone.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectsService } from './projects.service';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get('owners')
  listOwners() {
    return this.projectsService.listOwners();
  }

  @Get()
  listProjects(@Query() query: ListProjectsQueryDto) {
    return this.projectsService.listProjects(query);
  }

  @Get(':id')
  getProject(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.projectsService.getProjectById(id);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post()
  createProject(
    @Body() dto: CreateProjectDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.projectsService.createProject(dto, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Patch(':id')
  updateProject(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateProjectDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.projectsService.updateProject(id, dto, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  archiveProject(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.projectsService.archiveProject(id, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  restoreProject(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.projectsService.restoreProject(id, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post(':id/milestones')
  createMilestone(
    @Param('id', new ParseUUIDPipe()) projectId: string,
    @Body() dto: CreateMilestoneDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.projectsService.createMilestone(projectId, dto, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Patch(':id/milestones/:milestoneId')
  updateMilestone(
    @Param('id', new ParseUUIDPipe()) projectId: string,
    @Param('milestoneId', new ParseUUIDPipe()) milestoneId: string,
    @Body() dto: UpdateMilestoneDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.projectsService.updateMilestone(projectId, milestoneId, dto, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Delete(':id/milestones/:milestoneId')
  deleteMilestone(
    @Param('id', new ParseUUIDPipe()) projectId: string,
    @Param('milestoneId', new ParseUUIDPipe()) milestoneId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.projectsService.deleteMilestone(projectId, milestoneId, user);
  }
}
