import { IsString } from 'class-validator';

export class RegisterEventDto {
  @IsString()
  eventId: string;
}
