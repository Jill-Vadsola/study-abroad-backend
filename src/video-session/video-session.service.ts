import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  VideoSession,
  VideoSessionStatus,
} from '../schemas/video-session.schema';
import { Mentorship, MentorshipStatus } from '../schemas/mentorship.schema';

/**
 * VideoSessionService
 *
 * Handles video conference session management:
 * - Validate mentorship status
 * - Check one-call-per-day limit
 * - Create video sessions
 * - Track active sessions
 * - End sessions with duration tracking
 */
@Injectable()
export class VideoSessionService {
  constructor(
    @InjectModel(VideoSession.name)
    private videoSessionModel: Model<VideoSession>,
    @InjectModel(Mentorship.name)
    private mentorshipModel: Model<Mentorship>,
  ) {}

  /**
   * Initiate a video call between student and mentor
   * Validates:
   * 1. Mentorship exists and is ACTIVE
   * 2. Student hasn't already called today (last 24 hours)
   * 3. No active session already exists
   */
  async initiateVideoCall(
    studentId: string,
    mentorshipId: string,
  ): Promise<VideoSession> {
    // Validate mentorship exists and is active
    const mentorship = await this.mentorshipModel.findById(mentorshipId);
    if (!mentorship) {
      throw new NotFoundException(`Mentorship not found: ${mentorshipId}`);
    }

    if (mentorship.status !== MentorshipStatus.ACTIVE) {
      throw new BadRequestException(
        `Cannot initiate call. Mentorship status is ${mentorship.status}, must be ${MentorshipStatus.ACTIVE}`,
      );
    }

    // Verify student is part of this mentorship
    if (mentorship.studentId.toString() !== studentId) {
      throw new BadRequestException(
        'Student is not part of this mentorship',
      );
    }

    // Check for active session
    const activeSession = await this.videoSessionModel.findOne({
      mentorshipId: new Types.ObjectId(mentorshipId),
      status: VideoSessionStatus.ACTIVE,
    });

    if (activeSession) {
      throw new BadRequestException(
        'An active video call session already exists for this mentorship',
      );
    }

    // Check if student already called today (last 24 hours)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const todayCall = await this.videoSessionModel.findOne({
      mentorshipId: new Types.ObjectId(mentorshipId),
      studentId: new Types.ObjectId(studentId),
      status: { $in: [VideoSessionStatus.ACTIVE, VideoSessionStatus.COMPLETED] },
      startTime: { $gte: oneDayAgo },
    });

    if (todayCall) {
      const nextCallTime = new Date(todayCall.startTime.getTime() + 24 * 60 * 60 * 1000);
      throw new BadRequestException(
        `Student has already called today. Next call available at ${nextCallTime.toISOString()}`,
      );
    }

    // Generate unique room name (format: mentorship_id_timestamp)
    const roomName = `mentoring_${mentorshipId}_${Date.now()}`;

    // Create video session
    const videoSession = new this.videoSessionModel({
      mentorshipId: new Types.ObjectId(mentorshipId),
      studentId: new Types.ObjectId(studentId),
      mentorId: mentorship.mentorId,
      roomName,
      startTime: new Date(),
      status: VideoSessionStatus.ACTIVE,
    });

    return videoSession.save();
  }

  /**
   * Get active video session for a mentorship
   */
  async getActiveSession(mentorshipId: string): Promise<VideoSession | null> {
    return this.videoSessionModel.findOne({
      mentorshipId: new Types.ObjectId(mentorshipId),
      status: VideoSessionStatus.ACTIVE,
    });
  }

  /**
   * Get video session details
   */
  async getSessionDetails(sessionId: string): Promise<VideoSession> {
    const session = await this.videoSessionModel.findById(sessionId);
    if (!session) {
      throw new NotFoundException(`Video session not found: ${sessionId}`);
    }
    return session;
  }

  /**
   * End a video call session
   */
  async endVideoSession(
    sessionId: string,
    endedBy: string,
  ): Promise<VideoSession> {
    const session = await this.videoSessionModel.findById(sessionId);
    if (!session) {
      throw new NotFoundException(`Video session not found: ${sessionId}`);
    }

    if (session.status !== VideoSessionStatus.ACTIVE) {
      throw new BadRequestException(
        `Cannot end session with status: ${session.status}`,
      );
    }

    const endTime = new Date();
    const durationSeconds = Math.floor(
      (endTime.getTime() - session.startTime.getTime()) / 1000,
    );

    session.endTime = endTime;
    session.status = VideoSessionStatus.COMPLETED;
    session.endedBy = endedBy;

    // Cap duration at max (1 hour)
    if (durationSeconds > session.maxDuration) {
      throw new BadRequestException(
        `Session duration exceeded maximum of ${session.maxDuration} seconds`,
      );
    }

    return session.save();
  }

  /**
   * Get video session history for a mentorship
   */
  async getSessionHistory(
    mentorshipId: string,
    limit: number = 10,
  ): Promise<VideoSession[]> {
    return this.videoSessionModel
      .find({
        mentorshipId: new Types.ObjectId(mentorshipId),
        status: { $in: [VideoSessionStatus.COMPLETED, VideoSessionStatus.CANCELLED] },
      })
      .sort({ startTime: -1 })
      .limit(limit)
      .exec();
  }

  /**
   * Get all sessions for a student (across all mentorships)
   */
  async getStudentSessions(studentId: string): Promise<VideoSession[]> {
    return this.videoSessionModel
      .find({
        studentId: new Types.ObjectId(studentId),
      })
      .sort({ startTime: -1 })
      .exec();
  }

  /**
   * Check if student can call mentor (one-per-day validation)
   */
  async canStudentCall(
    studentId: string,
    mentorshipId: string,
  ): Promise<{ canCall: boolean; nextCallTime?: Date; reason?: string }> {
    // Check for active session
    const activeSession = await this.videoSessionModel.findOne({
      mentorshipId: new Types.ObjectId(mentorshipId),
      status: VideoSessionStatus.ACTIVE,
    });

    if (activeSession) {
      return {
        canCall: false,
        reason: 'Active video call session already in progress',
      };
    }

    // Check for today's call
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const todayCall = await this.videoSessionModel.findOne({
      mentorshipId: new Types.ObjectId(mentorshipId),
      studentId: new Types.ObjectId(studentId),
      status: { $in: [VideoSessionStatus.ACTIVE, VideoSessionStatus.COMPLETED] },
      startTime: { $gte: oneDayAgo },
    });

    if (todayCall) {
      const nextCallTime = new Date(
        todayCall.startTime.getTime() + 24 * 60 * 60 * 1000,
      );
      return {
        canCall: false,
        nextCallTime,
        reason: 'Already called today. One call per 24 hours allowed.',
      };
    }

    return { canCall: true };
  }

  /**
   * Get remaining time for active session (in seconds)
   */
  getRemainingTime(session: VideoSession): number {
    if (session.status !== VideoSessionStatus.ACTIVE) {
      return 0;
    }

    const elapsedSeconds = Math.floor(
      (Date.now() - session.startTime.getTime()) / 1000,
    );
    const remaining = Math.max(0, session.maxDuration - elapsedSeconds);

    return remaining;
  }

  /**
   * Auto-end sessions that exceed max duration (called by scheduler/cron)
   */
  async autoEndExpiredSessions(): Promise<number> {
    const activeSessions = await this.videoSessionModel.find({
      status: VideoSessionStatus.ACTIVE,
    });

    let endedCount = 0;

    for (const session of activeSessions) {
      const elapsedSeconds = Math.floor(
        (Date.now() - session.startTime.getTime()) / 1000,
      );

      if (elapsedSeconds > session.maxDuration) {
        session.endTime = new Date();
        session.status = VideoSessionStatus.COMPLETED;
        await session.save();
        endedCount++;
      }
    }

    return endedCount;
  }

  /**
   * Get mentorship details with populated mentor
   */
  async getMentorshipDetails(mentorshipId: string) {
    return this.mentorshipModel
      .findById(mentorshipId)
      .populate('mentorId', '_id firstName lastName email')
      .populate('studentId', '_id firstName lastName email')
      .exec();
  }
}
