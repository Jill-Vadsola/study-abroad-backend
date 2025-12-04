import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { ConnectionsModule } from './connections/connections.module';
import { MentorshipModule } from './mentorship/mentorship.module';
import { VideoSessionModule } from './video-session/video-session.module';
import { FeedModule } from './feed/feed.module';
import { UploadModule } from './upload/upload.module';
import { EventsModule } from './events/events.module';
import { JobsModule } from './jobs/jobs.module';
import { ResourcesModule } from './resources/resources.module';
import { ChatModule } from './chat/chat.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        uri:
          configService.get<string>('MONGODB_URI') ||
          'mongodb://localhost:27017/study-abroad-app',
      }),
      inject: [ConfigService],
    }),
    AuthModule,
    DashboardModule,
    ConnectionsModule,
    MentorshipModule,
    VideoSessionModule,
    FeedModule,
    UploadModule,
    EventsModule,
    JobsModule,
    ResourcesModule,
    ChatModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
