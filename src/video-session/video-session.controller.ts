import {
  Controller,
  Post,
  Get,
  Put,
  Param,
  Request,
  UseGuards,
  HttpStatus,
  HttpCode,
  Body,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { VideoSessionService } from './video-session.service';
import { VideoSessionGateway } from './video-session.gateway';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('video-session')
@Controller('video-session')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class VideoSessionController {
  constructor(
    private readonly videoSessionService: VideoSessionService,
    private readonly videoSessionGateway: VideoSessionGateway,
  ) {}

  /**
   * Student initiates a video call with their mentor
   */
  @Post('start/:mentorshipId')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Start a video call session' })
  @ApiResponse({
    status: 201,
    description: 'Video session created successfully',
  })
  async initiateVideoCall(
    @Request() req,
    @Param('mentorshipId') mentorshipId: string,
  ) {
    const studentId = req.user.id || req.user._id;
    console.log('[START_CALL] User object:', req.user);
    const studentName = `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() || 'Student';
    console.log('[START_CALL] Student name:', studentName);

    // Create video session
    const session = await this.videoSessionService.initiateVideoCall(studentId, mentorshipId);

    // Get mentorship details to find mentor ID
    const mentorship = await this.videoSessionService.getMentorshipDetails(mentorshipId);
    console.log('[START_CALL] Mentorship details:', mentorship);

    if (mentorship && mentorship.mentorId) {
      const mentorId = mentorship.mentorId._id || mentorship.mentorId;
      console.log('[START_CALL] Extracted mentor ID:', mentorId);
      console.log('[START_CALL] Mentor ID as string:', mentorId.toString());

      // Notify mentor of incoming call
      this.videoSessionGateway.notifyMentorOfIncomingCall(
        mentorId.toString(),
        mentorshipId,
        studentId,
        studentName,
        session.roomName,
      );
    } else {
      console.warn('[START_CALL] Could not find mentorship or mentor ID');
    }

    return session;
  }

  /**
   * Get active video session for a mentorship
   */
  @Get('active/:mentorshipId')
  @ApiOperation({ summary: 'Get active video session' })
  async getActiveSession(@Param('mentorshipId') mentorshipId: string) {
    return this.videoSessionService.getActiveSession(mentorshipId);
  }

  /**
   * Get video session details
   */
  @Get(':sessionId')
  @ApiOperation({ summary: 'Get video session details' })
  async getSessionDetails(@Param('sessionId') sessionId: string) {
    return this.videoSessionService.getSessionDetails(sessionId);
  }

  /**
   * End a video call session
   */
  @Put(':sessionId/end')
  @ApiOperation({ summary: 'End a video call session' })
  async endVideoSession(
    @Request() req,
    @Param('sessionId') sessionId: string,
    @Body() body?: { endedBy?: string },
  ) {
    const endedBy = body?.endedBy || (req.user.entityType === 'mentor' ? 'mentor' : 'student');
    const result = await this.videoSessionService.endVideoSession(sessionId, endedBy);

    // Notify mentor that call has ended
    if (result && result.mentorshipId) {
      const mentorship = await this.videoSessionService.getMentorshipDetails(
        result.mentorshipId.toString(),
      );
      if (mentorship && mentorship.mentorId) {
        const mentorId = mentorship.mentorId._id || mentorship.mentorId;
        this.videoSessionGateway.notifyCallEnded(
          mentorId.toString(),
          result.mentorshipId.toString(),
        );
      }
    }

    return result;
  }

  /**
   * Get video session history for a mentorship
   */
  @Get('history/:mentorshipId')
  @ApiOperation({ summary: 'Get video session history' })
  async getSessionHistory(@Param('mentorshipId') mentorshipId: string) {
    return this.videoSessionService.getSessionHistory(mentorshipId);
  }

  /**
   * Check if student can initiate a call
   */
  @Get('can-call/:mentorshipId')
  @ApiOperation({ summary: 'Check if student can call mentor' })
  async canStudentCall(
    @Request() req,
    @Param('mentorshipId') mentorshipId: string,
  ) {
    const studentId = req.user.id || req.user._id;
    return this.videoSessionService.canStudentCall(studentId, mentorshipId);
  }

  /**
   * Get all student's video sessions
   */
  @Get('student/all-sessions')
  @ApiOperation({ summary: 'Get all student video sessions' })
  async getStudentSessions(@Request() req) {
    const studentId = req.user.id || req.user._id;
    return this.videoSessionService.getStudentSessions(studentId);
  }
}
