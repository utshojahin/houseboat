import {
  Body,
  Controller,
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
import { CreateTaskDto } from './dto/create-task.dto';
import { ListTasksQueryDto } from './dto/list-tasks.query.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TasksService } from './tasks.service';

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  listTasks(@Query() query: ListTasksQueryDto) {
    return this.tasksService.listTasks(query);
  }

  @Get(':id')
  getTask(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.tasksService.getTaskById(id);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post()
  createTask(
    @Body() dto: CreateTaskDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tasksService.createTask(dto, user);
  }

  @Patch(':id')
  updateTask(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateTaskDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tasksService.updateTask(id, dto, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  archiveTask(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tasksService.archiveTask(id, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  restoreTask(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tasksService.restoreTask(id, user);
  }
}
