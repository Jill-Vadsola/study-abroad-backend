import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Request,
  ValidationPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { EventsService } from './events.service';
import { CreateEventDto, UpdateEventDto, RegisterEventDto } from './dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('events')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new event (admin only)' })
  @ApiResponse({
    status: 201,
    description: 'Event created successfully',
  })
  async create(@Body(ValidationPipe) createEventDto: CreateEventDto) {
    const event = await this.eventsService.create(createEventDto);
    return {
      success: true,
      message: 'Event created successfully',
      event,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all events with pagination and filters' })
  @ApiResponse({
    status: 200,
    description: 'Events retrieved successfully',
  })
  async findAll(
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('type') type?: string,
    @Query('search') search?: string,
  ) {
    const result = await this.eventsService.findAll(page, limit, type, search);
    return {
      success: true,
      data: result.events,
      pagination: {
        page,
        limit,
        total: result.total,
        pages: result.pages,
      },
    };
  }

  @Get('upcoming')
  @ApiOperation({ summary: 'Get upcoming events' })
  @ApiResponse({
    status: 200,
    description: 'Upcoming events retrieved successfully',
  })
  async getUpcomingEvents(@Query('limit') limit: number = 5) {
    const events = await this.eventsService.getUpcomingEvents(limit);
    return {
      success: true,
      data: events,
    };
  }

  @Get('type/:type')
  @ApiOperation({ summary: 'Get events by type' })
  @ApiResponse({
    status: 200,
    description: 'Events retrieved by type',
  })
  async getEventsByType(
    @Param('type') type: string,
    @Query('limit') limit: number = 10,
  ) {
    const events = await this.eventsService.getEventsByType(type, limit);
    return {
      success: true,
      data: events,
    };
  }

  @Get('my-registrations')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get user registered events' })
  @ApiResponse({
    status: 200,
    description: 'User registrations retrieved successfully',
  })
  async getUserRegistrations(@Request() req) {
    const events = await this.eventsService.getUserRegistrations(req.user.id);
    return {
      success: true,
      data: events,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get event details' })
  @ApiResponse({
    status: 200,
    description: 'Event retrieved successfully',
  })
  async findById(@Param('id') id: string) {
    const event = await this.eventsService.findById(id);
    return {
      success: true,
      event,
    };
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update event (admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Event updated successfully',
  })
  async update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateEventDto: UpdateEventDto,
  ) {
    const event = await this.eventsService.update(id, updateEventDto);
    return {
      success: true,
      message: 'Event updated successfully',
      event,
    };
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete event (admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Event deleted successfully',
  })
  async remove(@Param('id') id: string) {
    return await this.eventsService.remove(id);
  }

  @Post(':id/register')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Register for an event' })
  @ApiResponse({
    status: 200,
    description: 'Registered for event successfully',
  })
  async registerForEvent(@Param('id') id: string, @Request() req) {
    return await this.eventsService.registerForEvent(id, req.user.id);
  }

  @Post(':id/unregister')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unregister from an event' })
  @ApiResponse({
    status: 200,
    description: 'Unregistered from event successfully',
  })
  async unregisterFromEvent(@Param('id') id: string, @Request() req) {
    return await this.eventsService.unregisterFromEvent(id, req.user.id);
  }
}
