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
import { ResourcesService } from './resources.service';
import { CreateResourceDto, UpdateResourceDto } from './dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('resources')
@Controller('resources')
export class ResourcesController {
  constructor(private readonly resourcesService: ResourcesService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new resource guide (admin only)' })
  @ApiResponse({
    status: 201,
    description: 'Resource created successfully',
  })
  async create(@Body(ValidationPipe) createResourceDto: CreateResourceDto) {
    const resource = await this.resourcesService.create(createResourceDto);
    return {
      success: true,
      message: 'Resource created successfully',
      resource,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all resources with filters and pagination' })
  @ApiResponse({
    status: 200,
    description: 'Resources retrieved successfully',
  })
  async findAll(
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('category') category?: string,
    @Query('search') search?: string,
  ) {
    const result = await this.resourcesService.findAll(page, limit, category, search);
    return {
      success: true,
      data: result.resources,
      pagination: {
        page,
        limit,
        total: result.total,
        pages: result.pages,
      },
    };
  }

  @Get('popular')
  @ApiOperation({ summary: 'Get popular resources' })
  @ApiResponse({
    status: 200,
    description: 'Popular resources retrieved successfully',
  })
  async getPopularResources(@Query('limit') limit: number = 5) {
    const resources = await this.resourcesService.getPopularResources(limit);
    return {
      success: true,
      data: resources,
    };
  }

  @Get('latest')
  @ApiOperation({ summary: 'Get latest resources' })
  @ApiResponse({
    status: 200,
    description: 'Latest resources retrieved successfully',
  })
  async getLatestResources(@Query('limit') limit: number = 5) {
    const resources = await this.resourcesService.getLatestResources(limit);
    return {
      success: true,
      data: resources,
    };
  }

  @Get('category/:category')
  @ApiOperation({ summary: 'Get resources by category' })
  @ApiResponse({
    status: 200,
    description: 'Resources retrieved by category',
  })
  async getByCategory(
    @Param('category') category: string,
    @Query('limit') limit: number = 10,
  ) {
    const resources = await this.resourcesService.getByCategory(category, limit);
    return {
      success: true,
      data: resources,
    };
  }

  @Get('search/:query')
  @ApiOperation({ summary: 'Search resources' })
  @ApiResponse({
    status: 200,
    description: 'Resource search results',
  })
  async searchResources(
    @Param('query') query: string,
    @Query('limit') limit: number = 10,
  ) {
    const resources = await this.resourcesService.searchResources(query, limit);
    return {
      success: true,
      data: resources,
    };
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get resource statistics' })
  @ApiResponse({
    status: 200,
    description: 'Resource stats retrieved successfully',
  })
  async getResourceStats() {
    const stats = await this.resourcesService.getResourceStats();
    return {
      success: true,
      data: stats,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get resource details' })
  @ApiResponse({
    status: 200,
    description: 'Resource retrieved successfully',
  })
  async findById(@Param('id') id: string) {
    const resource = await this.resourcesService.findById(id);
    return {
      success: true,
      resource,
    };
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update resource (admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Resource updated successfully',
  })
  async update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateResourceDto: UpdateResourceDto,
  ) {
    const resource = await this.resourcesService.update(id, updateResourceDto);
    return {
      success: true,
      message: 'Resource updated successfully',
      resource,
    };
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete resource (admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Resource deleted successfully',
  })
  async remove(@Param('id') id: string) {
    return await this.resourcesService.remove(id);
  }

  @Post(':id/like')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Like/unlike a resource' })
  @ApiResponse({
    status: 200,
    description: 'Resource like updated',
  })
  async likeResource(@Param('id') id: string, @Request() req) {
    return await this.resourcesService.likeResource(id, req.user.id);
  }
}
