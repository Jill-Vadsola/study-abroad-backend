import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type JobDocument = Job & Document;

export enum JobType {
  FULL_TIME = 'Full-time',
  PART_TIME = 'Part-time',
  INTERNSHIP = 'Internship',
  CONTRACT = 'Contract',
  FREELANCE = 'Freelance',
}

export enum WorkType {
  ON_SITE = 'On-site',
  REMOTE = 'Remote',
  HYBRID = 'Hybrid',
}

export enum ExperienceLevel {
  ENTRY_LEVEL = 'Entry Level',
  INTERMEDIATE = 'Intermediate',
  SENIOR = 'Senior',
  LEAD = 'Lead',
}

@Schema({ timestamps: true })
export class Job {
  _id?: Types.ObjectId;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true })
  company: string;

  @Prop()
  location: string;

  @Prop({ required: true, enum: JobType })
  jobType: JobType;

  @Prop({ required: true, enum: WorkType })
  workType: WorkType;

  @Prop({ required: true, enum: ExperienceLevel })
  experienceLevel: ExperienceLevel;

  @Prop()
  salary: string;

  @Prop({ required: true })
  description: string;

  @Prop([String])
  requirements: string[];

  @Prop([String])
  responsibilities: string[];

  @Prop([String])
  benefits: string[];

  @Prop([String])
  skills: string[];

  @Prop()
  companySize?: string;

  @Prop()
  industry?: string;

  @Prop()
  companyWebsite?: string;

  @Prop()
  companyDescription?: string;

  @Prop()
  applicationDeadline?: Date;

  @Prop({ default: false })
  sponsorsVisa: boolean;

  @Prop()
  applicationUrl?: string;

  @Prop([String])
  tags: string[];

  @Prop({ type: Types.ObjectId, ref: 'User' })
  posterId?: Types.ObjectId;

  @Prop([{ type: Types.ObjectId, ref: 'User' }])
  applicants: Types.ObjectId[];

  @Prop({ default: true })
  isActive: boolean;

  @Prop()
  imageUrl?: string;

  @Prop({ default: 0 })
  viewCount: number;

  @Prop({ default: 0 })
  applicationCount: number;
}

export const JobSchema = SchemaFactory.createForClass(Job);

// Indexes for efficient queries
JobSchema.index({ jobType: 1 });
JobSchema.index({ workType: 1 });
JobSchema.index({ experienceLevel: 1 });
JobSchema.index({ location: 1 });
JobSchema.index({ company: 1 });
JobSchema.index({ isActive: 1 });
JobSchema.index({ createdAt: -1 });
JobSchema.index({ applicationDeadline: 1 });

// Text index for full-text search
JobSchema.index({ title: 'text', description: 'text', company: 'text' });
