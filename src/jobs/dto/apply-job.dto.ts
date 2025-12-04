import { IsString, IsOptional } from 'class-validator';

export class ApplyJobDto {
  @IsString()
  jobId: string;

  @IsOptional()
  @IsString()
  resumeUrl?: string;

  @IsOptional()
  @IsString()
  coverLetter?: string;
}
