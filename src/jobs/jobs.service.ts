import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Job, JobDocument } from './job.schema';
import { CreateJobDto, UpdateJobDto, ApplyJobDto } from './dto';

@Injectable()
export class JobsService {
  constructor(
    @InjectModel(Job.name) private jobModel: Model<JobDocument>,
  ) {}

  async create(createJobDto: CreateJobDto): Promise<Job> {
    const job = new this.jobModel({
      ...createJobDto,
      applicants: [],
      applicationCount: 0,
      viewCount: 0,
    });
    return job.save();
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
    filters?: {
      jobType?: string;
      workType?: string;
      experienceLevel?: string;
      location?: string;
      search?: string;
    },
  ): Promise<{ jobs: Job[]; total: number; pages: number }> {
    const query: any = { isActive: true };

    if (filters?.jobType && filters.jobType !== 'All Types') {
      query.jobType = filters.jobType;
    }

    if (filters?.workType && filters.workType !== 'All Work Types') {
      query.workType = filters.workType;
    }

    if (filters?.experienceLevel && filters.experienceLevel !== 'All Levels') {
      query.experienceLevel = filters.experienceLevel;
    }

    if (filters?.location && filters.location !== 'All Locations') {
      if (filters.location === 'Remote') {
        query.workType = 'Remote';
      } else {
        query.location = { $regex: filters.location, $options: 'i' };
      }
    }

    if (filters?.search) {
      query.$or = [
        { title: { $regex: filters.search, $options: 'i' } },
        { company: { $regex: filters.search, $options: 'i' } },
        { description: { $regex: filters.search, $options: 'i' } },
        { skills: { $regex: filters.search, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;
    const total = await this.jobModel.countDocuments(query);
    const jobs = await this.jobModel
      .find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .exec();

    return {
      jobs,
      total,
      pages: Math.ceil(total / limit),
    };
  }

  async findById(id: string): Promise<Job> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid job ID');
    }

    // Increment view count atomically and fetch updated job
    const job = await this.jobModel
      .findByIdAndUpdate(
        id,
        { $inc: { viewCount: 1 } },
        { new: true },
      )
      .exec();

    if (!job) {
      throw new NotFoundException(`Job with ID ${id} not found`);
    }

    return job;
  }

  async update(id: string, updateJobDto: UpdateJobDto): Promise<Job> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid job ID');
    }

    const job = await this.jobModel
      .findByIdAndUpdate(id, updateJobDto, { new: true })
      .exec();

    if (!job) {
      throw new NotFoundException(`Job with ID ${id} not found`);
    }

    return job;
  }

  async remove(id: string): Promise<{ success: boolean; message: string }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid job ID');
    }

    const job = await this.jobModel
      .findByIdAndUpdate(id, { isActive: false }, { new: true })
      .exec();

    if (!job) {
      throw new NotFoundException(`Job with ID ${id} not found`);
    }

    return { success: true, message: 'Job deleted successfully' };
  }

  async applyForJob(
    jobId: string,
    userId: string,
    applyJobDto?: ApplyJobDto,
  ): Promise<{ success: boolean; message: string }> {
    if (!Types.ObjectId.isValid(jobId)) {
      throw new BadRequestException('Invalid job ID');
    }

    const job = await this.jobModel.findById(jobId).exec();
    if (!job) {
      throw new NotFoundException(`Job with ID ${jobId} not found`);
    }

    const userObjectId = new Types.ObjectId(userId);

    // Check if already applied
    if (job.applicants.includes(userObjectId)) {
      throw new BadRequestException('You have already applied for this job');
    }

    // Add applicant
    job.applicants.push(userObjectId);
    job.applicationCount += 1;
    await job.save();

    return { success: true, message: 'Successfully applied for job' };
  }

  async getJobsByType(
    jobType: string,
    limit: number = 10,
  ): Promise<Job[]> {
    const jobs = await this.jobModel
      .find({ jobType, isActive: true })
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();

    return jobs;
  }

  async getRecentJobs(limit: number = 5): Promise<Job[]> {
    const jobs = await this.jobModel
      .find({ isActive: true })
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();

    return jobs;
  }

  async searchJobs(
    query: string,
    limit: number = 10,
  ): Promise<Job[]> {
    const jobs = await this.jobModel
      .find(
        {
          $text: { $search: query },
          isActive: true,
        },
        { score: { $meta: 'textScore' } },
      )
      .sort({ score: { $meta: 'textScore' } })
      .limit(limit)
      .exec();

    return jobs;
  }

  async getUserApplications(userId: string): Promise<Job[]> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('Invalid user ID');
    }

    const userObjectId = new Types.ObjectId(userId);
    const jobs = await this.jobModel
      .find({ applicants: userObjectId, isActive: true })
      .sort({ createdAt: -1 })
      .exec();

    return jobs;
  }

  async getVisaSponsorsJobs(limit: number = 10): Promise<Job[]> {
    const jobs = await this.jobModel
      .find({ sponsorsVisa: true, isActive: true })
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();

    return jobs;
  }
}
