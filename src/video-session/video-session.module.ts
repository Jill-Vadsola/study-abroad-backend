import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { VideoSessionController } from './video-session.controller';
import { VideoSessionService } from './video-session.service';
import { VideoSessionGateway } from './video-session.gateway';
import {
  VideoSession,
  VideoSessionSchema,
} from '../schemas/video-session.schema';
import { Mentorship, MentorshipSchema } from '../schemas/mentorship.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: VideoSession.name,
        schema: VideoSessionSchema,
      },
      {
        name: Mentorship.name,
        schema: MentorshipSchema,
      },
    ]),
  ],
  controllers: [VideoSessionController],
  providers: [VideoSessionService, VideoSessionGateway],
  exports: [VideoSessionService, VideoSessionGateway],
})
export class VideoSessionModule {}
