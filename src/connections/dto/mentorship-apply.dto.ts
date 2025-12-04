import { IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';

export class MentorshipApplyDto {
  @IsString()
  @IsNotEmpty()
  toUserId: string; // Mentor ID

  @IsString()
  @IsNotEmpty()
  message: string; // Student's application message

  @IsOptional()
  @IsString()
  @MaxLength(500)
  goals?: string; // Student's mentorship goals

  @IsOptional()
  @IsString()
  @MaxLength(500)
  availability?: string; // Student's availability preferences
}
