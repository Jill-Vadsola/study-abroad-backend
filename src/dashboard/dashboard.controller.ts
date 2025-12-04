import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  UseGuards,
  Request,
  HttpStatus,
  HttpCode,
} from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('dashboard')
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  // Student Dashboard Endpoints
  @Get('student')
  async getStudentDashboard(@Request() req) {
    console.log('Dashboard controller - req.user:', req.user);
    console.log(
      'Dashboard controller - user keys:',
      Object.keys(req.user || {}),
    );

    const userId = req.user.id || req.user._id;
    console.log('Dashboard controller - extracted userId:', userId);

    return this.dashboardService.getStudentDashboard(userId.toString());
  }

  @Get('student/connections')
  async getStudentConnections(@Request() req) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.getStudentConnections(userId.toString());
  }

  @Get('student/recommendations')
  async getStudentRecommendations(@Request() req) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.getStudentRecommendations(userId.toString());
  }

  @Get('student/activity')
  async getStudentActivity(@Request() req) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.getStudentActivity(userId.toString());
  }

  // Mentor Dashboard Endpoints
  @Get('mentor')
  async getMentorDashboard(@Request() req) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.getMentorDashboard(userId.toString());
  }

  @Get('mentor/mentees')
  async getMentorMentees(@Request() req) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.getMentorMentees(userId.toString());
  }

  @Get('mentor/requests')
  async getMentorRequests(@Request() req) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.getMentorRequests(userId.toString());
  }

  @Get('mentor/stats')
  async getMentorStats(@Request() req) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.getMentorStats(userId.toString());
  }

  // University Dashboard Endpoints
  @Get('university')
  async getUniversityDashboard(@Request() req) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.getUniversityDashboard(userId.toString());
  }

  @Get('university/students')
  async getUniversityStudents(@Request() req) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.getUniversityStudents(userId.toString());
  }

  @Get('university/applications')
  async getUniversityApplications(@Request() req) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.getUniversityApplications(userId.toString());
  }

  @Get('university/stats')
  async getUniversityStats(@Request() req) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.getUniversityStats(userId.toString());
  }

  // Connection Management Endpoints
  @Post('connect/:entityId/:entityType')
  @HttpCode(HttpStatus.OK)
  async sendConnectionRequest(
    @Request() req,
    @Param('entityId') entityId: string,
    @Param('entityType') entityType: string,
  ) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.sendConnectionRequest(
      userId.toString(),
      entityId,
      entityType,
    );
  }

  // Mentor Action Endpoints
  @Post('mentor/requests/:requestId/accept')
  @HttpCode(HttpStatus.OK)
  async acceptMentorshipRequest(
    @Request() req,
    @Param('requestId') requestId: string,
  ) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.acceptMentorshipRequest(
      userId.toString(),
      requestId,
    );
  }

  @Post('mentor/requests/:requestId/reject')
  @HttpCode(HttpStatus.OK)
  async rejectMentorshipRequest(
    @Request() req,
    @Param('requestId') requestId: string,
  ) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.rejectMentorshipRequest(
      userId.toString(),
      requestId,
    );
  }

  @Put('mentor/availability')
  async updateMentorAvailability(
    @Request() req,
    @Body('available') available: boolean,
  ) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.updateAvailability(
      userId.toString(),
      available,
    );
  }

  // University Action Endpoints
  @Post('university/applications/:applicationId/accept')
  @HttpCode(HttpStatus.OK)
  async acceptApplication(
    @Request() req,
    @Param('applicationId') applicationId: string,
  ) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.acceptApplication(
      userId.toString(),
      applicationId,
    );
  }

  @Post('university/applications/:applicationId/reject')
  @HttpCode(HttpStatus.OK)
  async rejectApplication(
    @Request() req,
    @Param('applicationId') applicationId: string,
  ) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.rejectApplication(
      userId.toString(),
      applicationId,
    );
  }

  @Put('university/accepting-students')
  async updateAcceptingStudents(
    @Request() req,
    @Body('accepting') accepting: boolean,
  ) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.updateAcceptingStudents(
      userId.toString(),
      accepting,
    );
  }

  // Common Profile Update Endpoint
  @Put('profile')
  async updateProfile(@Request() req, @Body() profileData: any) {
    const userId = req.user.id || req.user._id;
    return this.dashboardService.updateProfile(userId.toString(), profileData);
  }
}
