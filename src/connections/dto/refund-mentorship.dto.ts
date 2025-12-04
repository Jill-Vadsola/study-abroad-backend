import { IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';

export class RefundMentorshipDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string; // Reason for refund request
}
