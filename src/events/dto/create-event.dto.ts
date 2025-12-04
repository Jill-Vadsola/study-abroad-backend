import { IsString, IsEnum, IsDate, IsNumber, IsArray, IsOptional, IsUrl, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { EventType } from '../event.schema';

export class EventSpeakerDto {
  @IsString()
  name: string;

  @IsString()
  title: string;

  @IsString()
  bio: string;

  @IsOptional()
  @IsUrl()
  imageUrl?: string;
}

export class CreateEventDto {
  @IsString()
  @MinLength(3)
  title: string;

  @IsEnum(EventType)
  type: EventType;

  @IsString()
  @MinLength(10)
  description: string;

  @IsDate()
  @Type(() => Date)
  date: Date;

  @IsString()
  time: string;

  @IsString()
  duration: string;

  @IsString()
  location: string;

  @IsString()
  organizer: string;

  @IsNumber()
  maxAttendees: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsArray()
  speakers?: EventSpeakerDto[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  agenda?: string[];

  @IsOptional()
  @IsUrl()
  imageUrl?: string;

  @IsOptional()
  @IsDate()
  @Type(() => Date)
  registrationDeadline?: Date;

  @IsOptional()
  @IsUrl()
  eventUrl?: string;
}
