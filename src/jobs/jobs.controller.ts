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
import { JobsService } from './jobs.service';
import { CreateJobDto, UpdateJobDto, ApplyJobDto } from './dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('jobs')
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new job posting (admin only)' })
  @ApiResponse({
    status: 201,
    description: 'Job created successfully',
  })
  async create(@Body(ValidationPipe) createJobDto: CreateJobDto) {
    const job = await this.jobsService.create(createJobDto);
    return {
      success: true,
      message: 'Job created successfully',
      job,
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all jobs with filters and pagination' })
  @ApiResponse({
    status: 200,
    description: 'Jobs retrieved successfully',
  })
  async findAll(
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('jobType') jobType?: string,
    @Query('workType') workType?: string,
    @Query('experienceLevel') experienceLevel?: string,
    @Query('location') location?: string,
    @Query('search') search?: string,
  ) {
    const result = await this.jobsService.findAll(page, limit, {
      jobType,
      workType,
      experienceLevel,
      location,
      search,
    });
    return {
      success: true,
      data: result.jobs,
      pagination: {
        page,
        limit,
        total: result.total,
        pages: result.pages,
      },
    };
  }

  @Get('recent')
  @ApiOperation({ summary: 'Get recently posted jobs' })
  @ApiResponse({
    status: 200,
    description: 'Recent jobs retrieved successfully',
  })
  async getRecentJobs(@Query('limit') limit: number = 5) {
    const jobs = await this.jobsService.getRecentJobs(limit);
    return {
      success: true,
      data: jobs,
    };
  }

  @Get('visa-sponsors')
  @ApiOperation({ summary: 'Get jobs that sponsor visas' })
  @ApiResponse({
    status: 200,
    description: 'Visa sponsor jobs retrieved successfully',
  })
  async getVisaSponsorJobs(@Query('limit') limit: number = 10) {
    const jobs = await this.jobsService.getVisaSponsorsJobs(limit);
    return {
      success: true,
      data: jobs,
    };
  }

  @Get('type/:type')
  @ApiOperation({ summary: 'Get jobs by type' })
  @ApiResponse({
    status: 200,
    description: 'Jobs retrieved by type',
  })
  async getJobsByType(
    @Param('type') type: string,
    @Query('limit') limit: number = 10,
  ) {
    const jobs = await this.jobsService.getJobsByType(type, limit);
    return {
      success: true,
      data: jobs,
    };
  }

  @Get('search/:query')
  @ApiOperation({ summary: 'Search jobs' })
  @ApiResponse({
    status: 200,
    description: 'Jobs search results',
  })
  async searchJobs(
    @Param('query') query: string,
    @Query('limit') limit: number = 10,
  ) {
    const jobs = await this.jobsService.searchJobs(query, limit);
    return {
      success: true,
      data: jobs,
    };
  }

  @Get('my-applications')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get user job applications' })
  @ApiResponse({
    status: 200,
    description: 'User applications retrieved successfully',
  })
  async getUserApplications(@Request() req) {
    const jobs = await this.jobsService.getUserApplications(req.user.id);
    return {
      success: true,
      data: jobs,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get job details' })
  @ApiResponse({
    status: 200,
    description: 'Job retrieved successfully',
  })
  async findById(@Param('id') id: string) {
    const job = await this.jobsService.findById(id);
    return {
      success: true,
      job,
    };
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update job posting (admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Job updated successfully',
  })
  async update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateJobDto: UpdateJobDto,
  ) {
    const job = await this.jobsService.update(id, updateJobDto);
    return {
      success: true,
      message: 'Job updated successfully',
      job,
    };
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete job posting (admin only)' })
  @ApiResponse({
    status: 200,
    description: 'Job deleted successfully',
  })
  async remove(@Param('id') id: string) {
    return await this.jobsService.remove(id);
  }

  @Post(':id/apply')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Apply for a job' })
  @ApiResponse({
    status: 200,
    description: 'Applied to job successfully',
  })
  async applyForJob(
    @Param('id') id: string,
    @Request() req,
    @Body(ValidationPipe) applyJobDto?: ApplyJobDto,
  ) {
    return await this.jobsService.applyForJob(id, req.user.id, applyJobDto);
  }
}
