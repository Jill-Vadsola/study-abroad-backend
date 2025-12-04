import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  HttpStatus,
  HttpCode,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { IsString, IsOptional, IsObject } from 'class-validator';
import { ConnectionsService } from './connections.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ConnectionStatus } from '../schemas/connection.schema';
import { MentorshipApplyDto } from './dto/mentorship-apply.dto';
import { ConfirmPaymentDto } from './dto/confirm-payment.dto';
import { RefundMentorshipDto } from './dto/refund-mentorship.dto';

export class SendConnectionRequestDto {
  @IsString()
  toUserId: string;

  @IsOptional()
  @IsString()
  message?: string;

  @IsOptional()
  @IsObject()
  metadata?: any;
}

export class RespondToConnectionDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

@ApiTags('connections')
@Controller('connections')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class ConnectionsController {
  constructor(private readonly connectionsService: ConnectionsService) {}

  // Send connection request
  @Post('request')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Send a connection request to another user' })
  @ApiResponse({
    status: 201,
    description: 'Connection request sent successfully',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        fromUser: { type: 'string' },
        toUser: { type: 'string' },
        status: { type: 'string', enum: ['pending'] },
        message: { type: 'string' },
        createdAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - Invalid data or connection already exists',
  })
  @ApiResponse({ status: 404, description: 'Target user not found' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        toUserId: {
          type: 'string',
          description: 'ID of the user to connect with',
        },
        message: {
          type: 'string',
          description: 'Optional message with the connection request',
        },
        metadata: { type: 'object', description: 'Optional metadata' },
      },
      required: ['toUserId'],
    },
  })
  async sendConnectionRequest(
    @Request() req,
    @Body() sendConnectionDto: SendConnectionRequestDto,
  ) {
    const userId = req.user.id || req.user._id;
    return this.connectionsService.sendConnectionRequest(
      userId.toString(),
      sendConnectionDto.toUserId,
      sendConnectionDto.message,
      sendConnectionDto.metadata,
    );
  }

  // Get user's connections
  @Get()
  @ApiOperation({ summary: 'Get user connections with optional status filter' })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['pending', 'accepted', 'rejected', 'blocked'],
    description: 'Filter connections by status',
  })
  @ApiResponse({
    status: 200,
    description: 'List of user connections',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          otherUser: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              firstName: { type: 'string' },
              lastName: { type: 'string' },
              entityType: { type: 'string' },
              profileImageUrl: { type: 'string' },
            },
          },
          status: { type: 'string' },
          connectedAt: { type: 'string', format: 'date-time' },
          message: { type: 'string' },
        },
      },
    },
  })
  async getUserConnections(@Request() req, @Query('status') status?: string) {
    const connectionStatus = status ? (status as ConnectionStatus) : undefined;
    const userId = req.user.id || req.user._id;
    return this.connectionsService.getUserConnections(
      userId.toString(),
      connectionStatus,
    );
  }

  // Get pending requests received by user
  @Get('requests/received')
  @ApiOperation({
    summary: 'Get pending connection requests received by the user',
  })
  @ApiResponse({
    status: 200,
    description: 'List of pending connection requests received',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          fromUser: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              firstName: { type: 'string' },
              lastName: { type: 'string' },
              entityType: { type: 'string' },
              profileImageUrl: { type: 'string' },
            },
          },
          message: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
    },
  })
  async getPendingRequests(@Request() req) {
    const userId = req.user.id || req.user._id;
    return this.connectionsService.getPendingRequests(userId.toString());
  }

  // Get requests sent by user
  @Get('requests/sent')
  @ApiOperation({ summary: 'Get connection requests sent by the user' })
  @ApiResponse({
    status: 200,
    description: 'List of connection requests sent by the user',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          toUser: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              firstName: { type: 'string' },
              lastName: { type: 'string' },
              entityType: { type: 'string' },
              profileImageUrl: { type: 'string' },
            },
          },
          status: { type: 'string', enum: ['pending', 'accepted', 'rejected'] },
          message: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
    },
  })
  async getSentRequests(@Request() req) {
    const userId = req.user.id || req.user._id;
    return this.connectionsService.getSentRequests(userId.toString());
  }

  // Get potential connections (recommendations)
  @Get('potential')
  @ApiOperation({
    summary: 'Get potential connection recommendations for the user',
  })
  @ApiQuery({
    name: 'entityType',
    required: false,
    enum: ['student', 'mentor', 'university'],
    description: 'Filter recommendations by entity type',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: 'number',
    description: 'Maximum number of recommendations to return (default: 10)',
  })
  @ApiResponse({
    status: 200,
    description: 'List of potential connections',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          entityType: { type: 'string' },
          profileImageUrl: { type: 'string' },
          bio: { type: 'string' },
          location: { type: 'string' },
        },
      },
    },
  })
  async getPotentialConnections(
    @Request() req,
    @Query('entityType') entityType?: string,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit?: number,
  ) {
    const userId = req.user.id || req.user._id;
    return this.connectionsService.getPotentialConnections(
      userId.toString(),
      entityType,
      limit,
    );
  }

  // Get connection statistics
  @Get('stats')
  @ApiOperation({ summary: 'Get connection statistics for the user' })
  @ApiResponse({
    status: 200,
    description: 'User connection statistics',
    schema: {
      type: 'object',
      properties: {
        totalConnections: { type: 'number' },
        pendingRequests: { type: 'number' },
        sentRequests: { type: 'number' },
        acceptedConnections: { type: 'number' },
        connectionsByType: {
          type: 'object',
          properties: {
            student: { type: 'number' },
            mentor: { type: 'number' },
            university: { type: 'number' },
          },
        },
      },
    },
  })
  async getConnectionStats(@Request() req) {
    return this.connectionsService.getConnectionStats(req.user._id.toString());
  }

  // Accept connection request
  @Put(':connectionId/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept a connection request' })
  @ApiParam({
    name: 'connectionId',
    description: 'ID of the connection to accept',
  })
  @ApiResponse({
    status: 200,
    description: 'Connection request accepted successfully',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        status: { type: 'string', enum: ['accepted'] },
        acceptedAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Connection not found' })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to accept this connection',
  })
  async acceptConnection(
    @Request() req,
    @Param('connectionId') connectionId: string,
  ) {
    const userId = req.user.id || req.user._id;
    console.log('Accepting connection for userId:', userId);
    return this.connectionsService.acceptConnection(
      connectionId,
      userId.toString(),
    );
  }

  // Reject connection request
  @Put(':connectionId/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject a connection request' })
  @ApiParam({
    name: 'connectionId',
    description: 'ID of the connection to reject',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        reason: {
          type: 'string',
          description: 'Optional reason for rejection',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Connection request rejected successfully',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        status: { type: 'string', enum: ['rejected'] },
        rejectedAt: { type: 'string', format: 'date-time' },
        reason: { type: 'string' },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Connection not found' })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to reject this connection',
  })
  async rejectConnection(
    @Request() req,
    @Param('connectionId') connectionId: string,
    @Body() rejectDto: RespondToConnectionDto,
  ) {
    return this.connectionsService.rejectConnection(
      connectionId,
      req.user._id.toString(),
      rejectDto.reason,
    );
  }

  // Cancel sent connection request
  @Delete(':connectionId/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a sent connection request' })
  @ApiParam({
    name: 'connectionId',
    description: 'ID of the connection request to cancel',
  })
  @ApiResponse({
    status: 200,
    description: 'Connection request cancelled successfully',
    schema: {
      type: 'object',
      properties: {
        message: {
          type: 'string',
          example: 'Connection request cancelled successfully',
        },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Connection not found' })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to cancel this connection',
  })
  async cancelConnection(
    @Request() req,
    @Param('connectionId') connectionId: string,
  ) {
    return this.connectionsService.cancelConnection(
      connectionId,
      req.user._id.toString(),
    );
  }

  // Block connection
  @Put(':connectionId/block')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Block a connection or connection request' })
  @ApiParam({
    name: 'connectionId',
    description: 'ID of the connection to block',
  })
  @ApiResponse({
    status: 200,
    description: 'Connection blocked successfully',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        status: { type: 'string', enum: ['blocked'] },
        blockedAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Connection not found' })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to block this connection',
  })
  async blockConnection(
    @Request() req,
    @Param('connectionId') connectionId: string,
  ) {
    return this.connectionsService.blockConnection(
      connectionId,
      req.user._id.toString(),
    );
  }

  // Remove connection
  @Delete(':connectionId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove/delete a connection' })
  @ApiParam({
    name: 'connectionId',
    description: 'ID of the connection to remove',
  })
  @ApiResponse({
    status: 200,
    description: 'Connection removed successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Connection removed successfully' },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Connection not found' })
  @ApiResponse({
    status: 403,
    description: 'Not authorized to remove this connection',
  })
  async removeConnection(
    @Request() req,
    @Param('connectionId') connectionId: string,
  ) {
    return this.connectionsService.removeConnection(
      connectionId,
      req.user._id.toString(),
    );
  }

  // ============== MENTORSHIP PAYMENT ENDPOINTS ==============

  /**
   * Student applies for mentorship with payment pre-authorization
   */
  @Post('mentorship/apply')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Student applies for mentorship (with payment pre-auth if paid)' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        toUserId: { type: 'string', description: 'Mentor ID' },
        message: { type: 'string', description: 'Application message' },
        goals: { type: 'string', description: 'Optional mentorship goals' },
        availability: { type: 'string', description: 'Optional availability preferences' },
      },
      required: ['toUserId', 'message'],
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Mentorship application sent with payment pre-authorized (if paid)',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        message: { type: 'string' },
        connectionId: { type: 'string' },
        isPaid: { type: 'boolean' },
        mentorshipPrice: { type: 'number' },
        paymentIntentClientSecret: { type: 'string' },
        paymentId: { type: 'string' },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Bad request or invalid mentorship type' })
  @ApiResponse({ status: 404, description: 'Mentor not found' })
  async applyForMentorship(
    @Request() req,
    @Body() mentorshipApplyDto: MentorshipApplyDto,
  ) {
    const studentId = req.user.id || req.user._id;
    return this.connectionsService.applyForMentorship(
      studentId.toString(),
      mentorshipApplyDto.toUserId,
      mentorshipApplyDto.message,
      {
        goals: mentorshipApplyDto.goals,
        availability: mentorshipApplyDto.availability,
      },
    );
  }

  /**
   * Mentor accepts mentorship request and confirms payment
   */
  @Put(':connectionId/accept-mentorship')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mentor accepts mentorship request (charges student if paid)' })
  @ApiParam({
    name: 'connectionId',
    description: 'Mentorship connection ID',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        paymentMethodId: {
          type: 'string',
          description: 'Stripe payment method ID (required for paid mentorships)',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Mentorship request accepted (payment processed if applicable)',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        message: { type: 'string' },
        connectionId: { type: 'string' },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Bad request or payment failed' })
  @ApiResponse({ status: 404, description: 'Connection not found' })
  async acceptMentorshipRequest(
    @Request() req,
    @Param('connectionId') connectionId: string,
    @Body() confirmPaymentDto?: ConfirmPaymentDto,
  ) {
    const mentorId = req.user.id || req.user._id;
    return this.connectionsService.acceptMentorshipRequest(
      connectionId,
      mentorId.toString(),
      confirmPaymentDto?.paymentMethodId,
    );
  }

  /**
   * Mentor rejects mentorship request
   */
  @Put(':connectionId/reject-mentorship')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mentor rejects mentorship request (cancels payment intent)' })
  @ApiParam({
    name: 'connectionId',
    description: 'Mentorship connection ID',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        reason: { type: 'string', description: 'Optional reason for rejection' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Mentorship request rejected',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        message: { type: 'string' },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Connection not found' })
  async rejectMentorshipRequest(
    @Request() req,
    @Param('connectionId') connectionId: string,
    @Body() rejectDto?: RespondToConnectionDto,
  ) {
    const mentorId = req.user.id || req.user._id;
    return this.connectionsService.rejectMentorshipRequest(
      connectionId,
      mentorId.toString(),
      rejectDto?.reason,
    );
  }

  /**
   * Student requests refund for paid mentorship
   */
  @Post(':connectionId/refund')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request refund for paid mentorship (within 30 days)' })
  @ApiParam({
    name: 'connectionId',
    description: 'Mentorship connection ID',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        reason: { type: 'string', description: 'Reason for refund' },
      },
      required: ['reason'],
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Refund processed successfully or reason for failure',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        message: { type: 'string' },
        refundId: { type: 'string' },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Bad request or refund window expired' })
  @ApiResponse({ status: 404, description: 'Connection not found' })
  async requestRefundForMentorship(
    @Request() req,
    @Param('connectionId') connectionId: string,
    @Body() refundDto: RefundMentorshipDto,
  ) {
    const studentId = req.user.id || req.user._id;
    return this.connectionsService.requestRefundForMentorship(
      connectionId,
      studentId.toString(),
      refundDto.reason,
    );
  }

  /**
   * Get mentorship payment details
   */
  @Get(':connectionId/payment-details')
  @ApiOperation({ summary: 'Get payment details for a mentorship connection' })
  @ApiParam({
    name: 'connectionId',
    description: 'Mentorship connection ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Payment details for the mentorship',
    schema: {
      type: 'object',
      properties: {
        isPaid: { type: 'boolean' },
        message: { type: 'string' },
        paymentStatus: { type: 'string' },
        amount: { type: 'number' },
        currency: { type: 'string' },
        chargedAt: { type: 'string', format: 'date-time' },
        refundedAt: { type: 'string', format: 'date-time' },
        refundStatus: { type: 'string' },
        refundedAmount: { type: 'number' },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Connection or payment not found' })
  async getMentorshipPaymentDetails(
    @Request() req,
    @Param('connectionId') connectionId: string,
  ) {
    const userId = req.user.id || req.user._id;
    return this.connectionsService.getMentorshipPaymentDetails(
      connectionId,
      userId.toString(),
    );
  }
}
