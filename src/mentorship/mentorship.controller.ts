import {
  Controller,
  Post,
  Get,
  Put,
  Body,
  Param,
  Request,
  UseGuards,
  HttpStatus,
  HttpCode,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { MentorshipService } from './mentorship.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('mentorship')
@Controller('mentorship')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class MentorshipController {
  constructor(private readonly mentorshipService: MentorshipService) {}

  /**
   * Student applies for mentorship
   */
  @Post('apply')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Apply for mentorship with a mentor' })
  @ApiResponse({
    status: 201,
    description: 'Mentorship application created',
  })
  async applyForMentorship(
    @Request() req,
    @Body()
    body: {
      mentorId: string;
      applicationMessage: string;
      goals?: string;
      availability?: string;
      mentorshipPrice?: number;
      paymentCurrency?: string;
    },
  ) {
    const studentId = req.user.id || req.user._id;
    return this.mentorshipService.applyForMentorship(
      studentId,
      body.mentorId,
      body.applicationMessage,
      body.goals,
      body.availability,
      body.mentorshipPrice,
      body.paymentCurrency,
    );
  }

  /**
   * Get pending mentorship applications for current mentor
   */
  @Get('pending-applications')
  @ApiOperation({ summary: 'Get pending mentorship applications' })
  async getPendingApplications(@Request() req) {
    const mentorId = req.user.id || req.user._id;
    return this.mentorshipService.getPendingApplications(mentorId);
  }

  /**
   * Get active mentorships for current mentor
   */
  @Get('my-mentees')
  @ApiOperation({ summary: 'Get active mentees' })
  async getActiveMentorships(@Request() req) {
    const mentorId = req.user.id || req.user._id;
    return this.mentorshipService.getActiveMentorships(mentorId);
  }

  /**
   * Get student's mentorships
   */
  @Get('my-mentors')
  @ApiOperation({ summary: 'Get my mentorships' })
  async getStudentMentorships(@Request() req) {
    const studentId = req.user.id || req.user._id;
    return this.mentorshipService.getStudentMentorships(studentId);
  }

  /**
   * Accept mentorship application
   */
  @Put(':mentorshipId/accept')
  @ApiOperation({ summary: 'Accept a mentorship application' })
  async acceptMentorshipApplication(
    @Request() req,
    @Param('mentorshipId') mentorshipId: string,
  ) {
    const mentorId = req.user.id || req.user._id;
    return this.mentorshipService.acceptMentorshipApplication(
      mentorshipId,
      mentorId,
    );
  }

  /**
   * Reject mentorship application
   */
  @Put(':mentorshipId/reject')
  @ApiOperation({ summary: 'Reject a mentorship application' })
  async rejectMentorshipApplication(
    @Request() req,
    @Param('mentorshipId') mentorshipId: string,
    @Body() body: { rejectionReason?: string },
  ) {
    const mentorId = req.user.id || req.user._id;
    return this.mentorshipService.rejectMentorshipApplication(
      mentorshipId,
      mentorId,
      body.rejectionReason,
    );
  }

  /**
   * Check mentorship status between student and mentor
   */
  @Get('check-status/:mentorId')
  @ApiOperation({ summary: 'Check if mentorship application exists' })
  async getMentorshipStatus(
    @Request() req,
    @Param('mentorId') mentorId: string,
  ) {
    const studentId = req.user.id || req.user._id;
    return this.mentorshipService.getMentorshipStatus(studentId, mentorId);
  }

  /**
   * Get mentorship statistics
   */
  @Get('stats/mentor')
  @ApiOperation({ summary: 'Get mentorship statistics' })
  async getMentorshipStats(@Request() req) {
    const mentorId = req.user.id || req.user._id;
    return this.mentorshipService.getMentorshipStats(mentorId);
  }
}
