import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  Connection,
  ConnectionDocument,
  ConnectionStatus,
  ConnectionType,
} from '../schemas/connection.schema';
import { User, UserDocument, EntityType } from '../schemas/user.schema';
import { StripeService } from '../stripe/stripe.service';

@Injectable()
export class ConnectionsService {
  constructor(
    @InjectModel(Connection.name)
    private connectionModel: Model<ConnectionDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private stripeService: StripeService,
  ) {}

  // Send connection request
  async sendConnectionRequest(
    fromUserId: string,
    toUserId: string,
    message?: string,
    metadata?: any,
  ) {
    // Validate users exist
    const fromUser = await this.userModel.findById(fromUserId);
    const toUser = await this.userModel.findById(toUserId);

    if (!fromUser || !toUser) {
      throw new NotFoundException('User not found');
    }

    if (fromUserId === toUserId) {
      throw new BadRequestException('Cannot connect to yourself');
    }

    // Check if connection already exists
    const existingConnection = await this.connectionModel.findOne({
      $or: [
        {
          fromUserId: new Types.ObjectId(fromUserId),
          toUserId: new Types.ObjectId(toUserId),
        },
        {
          fromUserId: new Types.ObjectId(toUserId),
          toUserId: new Types.ObjectId(fromUserId),
        },
      ],
    });

    if (existingConnection) {
      throw new ConflictException('Connection already exists');
    }

    // Determine connection type
    const connectionType = this.determineConnectionType(
      fromUser.entityType,
      toUser.entityType,
    );

    // Create connection request
    const connection = new this.connectionModel({
      fromUserId: new Types.ObjectId(fromUserId),
      toUserId: new Types.ObjectId(toUserId),
      connectionType,
      status: ConnectionStatus.PENDING,
      message,
      metadata,
    });

    await connection.save();

    return {
      success: true,
      message: `Connection request sent to ${toUser.firstName} ${toUser.lastName}`,
      connectionId: connection._id,
    };
  }

  // Get user's connections
  async getUserConnections(userId: string, status?: ConnectionStatus) {
    const query: any = {
      $or: [
        { fromUserId: new Types.ObjectId(userId) },
        { toUserId: new Types.ObjectId(userId) },
      ],
    };

    if (status) {
      query.status = status;
    }

    const connections = await this.connectionModel
      .find(query)
      .populate(
        'fromUserId',
        'firstName lastName email entityType studentProfile mentorProfile universityProfile profileImageUrl',
      )
      .populate(
        'toUserId',
        'firstName lastName email entityType studentProfile mentorProfile universityProfile profileImageUrl',
      )
      .sort({ createdAt: -1 });

    return connections.map((connection) => {
      const isFromUser = connection.fromUserId._id.toString() === userId;
      const otherUser = isFromUser
        ? connection.toUserId
        : connection.fromUserId;

      // Extract mentor pricing if applicable
      const extractedProfile = this.extractUserProfile(otherUser);
      const otherUserData: any = {
        id: (otherUser as any)._id,
        firstName: (otherUser as any).firstName,
        lastName: (otherUser as any).lastName,
        email: (otherUser as any).email,
        entityType: (otherUser as any).entityType,
        profileImageUrl: (otherUser as any).profileImageUrl,
        profile: extractedProfile,
      };

      // Add top-level mentor fields if it's a mentor
      if ((otherUser as any).entityType === 'mentor') {
        otherUserData.mentorshipPrice = (otherUser as any).mentorProfile?.mentorshipPrice || 0;
        otherUserData.paymentCurrency = (otherUser as any).mentorProfile?.paymentCurrency || 'usd';
      }

      return {
        id: connection._id,
        connectionType: connection.connectionType,
        status: connection.status,
        message: connection.message,
        requestedAt: connection.requestedAt,
        respondedAt: connection.respondedAt,
        lastMessageAt: connection.lastMessageAt,
        unreadCount: connection.unreadCount,
        metadata: connection.metadata,
        isFromUser,
        otherUser: otherUserData,
      };
    });
  }

  // Get pending requests (received by user)
  async getPendingRequests(userId: string) {
    const requests = await this.connectionModel
      .find({
        toUserId: new Types.ObjectId(userId),
        status: ConnectionStatus.PENDING,
      })
      .populate(
        'fromUserId',
        'firstName lastName email entityType studentProfile mentorProfile universityProfile profileImageUrl',
      )
      .sort({ createdAt: -1 });

    return requests.map((request) => {
      const fromUserData: any = {
        id: (request.fromUserId as any)._id,
        firstName: (request.fromUserId as any).firstName,
        lastName: (request.fromUserId as any).lastName,
        email: (request.fromUserId as any).email,
        entityType: (request.fromUserId as any).entityType,
        profileImageUrl: (request.fromUserId as any).profileImageUrl,
        profile: this.extractUserProfile(request.fromUserId),
      };

      // Add top-level mentor fields if it's a mentor
      if ((request.fromUserId as any).entityType === 'mentor') {
        fromUserData.mentorshipPrice = (request.fromUserId as any).mentorProfile?.mentorshipPrice || 0;
        fromUserData.paymentCurrency = (request.fromUserId as any).mentorProfile?.paymentCurrency || 'usd';
      }

      return {
        id: request._id,
        connectionType: request.connectionType,
        message: request.message,
        requestedAt: request.requestedAt,
        metadata: request.metadata,
        fromUser: fromUserData,
      };
    });
  }

  // Get sent requests (sent by user)
  async getSentRequests(userId: string) {
    const requests = await this.connectionModel
      .find({
        fromUserId: new Types.ObjectId(userId),
        status: ConnectionStatus.PENDING,
      })
      .populate(
        'toUserId',
        'firstName lastName email entityType studentProfile mentorProfile universityProfile profileImageUrl',
      )
      .sort({ createdAt: -1 });

    return requests.map((request) => {
      const toUserData: any = {
        id: (request.toUserId as any)._id,
        firstName: (request.toUserId as any).firstName,
        lastName: (request.toUserId as any).lastName,
        email: (request.toUserId as any).email,
        entityType: (request.toUserId as any).entityType,
        profileImageUrl: (request.toUserId as any).profileImageUrl,
        profile: this.extractUserProfile(request.toUserId),
      };

      // Add top-level mentor fields if it's a mentor
      if ((request.toUserId as any).entityType === 'mentor') {
        toUserData.mentorshipPrice = (request.toUserId as any).mentorProfile?.mentorshipPrice || 0;
        toUserData.paymentCurrency = (request.toUserId as any).mentorProfile?.paymentCurrency || 'usd';
      }

      return {
        id: request._id,
        connectionType: request.connectionType,
        message: request.message,
        requestedAt: request.requestedAt,
        metadata: request.metadata,
        toUser: toUserData,
      };
    });
  }

  // Accept connection request
  async acceptConnection(connectionId: string, userId: string) {
    console.log('Accepting connection for userId:', userId);
    const connection = await this.connectionModel.findById(connectionId);

    if (!connection) {
      throw new NotFoundException('Connection request not found');
    }

    if (connection.toUserId.toString() !== userId) {
      throw new BadRequestException('You can only accept requests sent to you');
    }

    if (connection.status !== ConnectionStatus.PENDING) {
      throw new BadRequestException('Connection request is no longer pending');
    }

    connection.status = ConnectionStatus.ACCEPTED;
    connection.respondedAt = new Date();
    await connection.save();

    return {
      success: true,
      message: 'Connection request accepted',
    };
  }

  // Reject connection request
  async rejectConnection(
    connectionId: string,
    userId: string,
    reason?: string,
  ) {
    const connection = await this.connectionModel.findById(connectionId);

    if (!connection) {
      throw new NotFoundException('Connection request not found');
    }

    if (connection.toUserId.toString() !== userId) {
      throw new BadRequestException('You can only reject requests sent to you');
    }

    if (connection.status !== ConnectionStatus.PENDING) {
      throw new BadRequestException('Connection request is no longer pending');
    }

    connection.status = ConnectionStatus.REJECTED;
    if (reason) {
      connection.rejectionReason = reason;
    }
    connection.respondedAt = new Date();
    await connection.save();

    return {
      success: true,
      message: 'Connection request rejected',
    };
  }

  // Cancel sent connection request
  async cancelConnection(connectionId: string, userId: string) {
    const connection = await this.connectionModel.findById(connectionId);

    if (!connection) {
      throw new NotFoundException('Connection request not found');
    }

    if (connection.fromUserId.toString() !== userId) {
      throw new BadRequestException('You can only cancel requests you sent');
    }

    if (connection.status !== ConnectionStatus.PENDING) {
      throw new BadRequestException('Can only cancel pending requests');
    }

    await this.connectionModel.findByIdAndDelete(connectionId);

    return {
      success: true,
      message: 'Connection request cancelled',
    };
  }

  // Block/Unblock connection
  async blockConnection(connectionId: string, userId: string) {
    const connection = await this.connectionModel.findById(connectionId);

    if (!connection) {
      throw new NotFoundException('Connection not found');
    }

    const isParticipant =
      connection.fromUserId.toString() === userId ||
      connection.toUserId.toString() === userId;

    if (!isParticipant) {
      throw new BadRequestException('You are not part of this connection');
    }

    connection.status = ConnectionStatus.BLOCKED;
    await connection.save();

    return {
      success: true,
      message: 'Connection blocked',
    };
  }

  // Remove connection
  async removeConnection(connectionId: string, userId: string) {
    const connection = await this.connectionModel.findById(connectionId);

    if (!connection) {
      throw new NotFoundException('Connection not found');
    }

    const isParticipant =
      connection.fromUserId.toString() === userId ||
      connection.toUserId.toString() === userId;

    if (!isParticipant) {
      throw new BadRequestException('You are not part of this connection');
    }

    await this.connectionModel.findByIdAndDelete(connectionId);

    return {
      success: true,
      message: 'Connection removed',
    };
  }

  // Get connection statistics
  async getConnectionStats(userId: string) {
    const [
      totalConnections,
      pendingReceived,
      pendingSent,
      acceptedConnections,
    ] = await Promise.all([
      this.connectionModel.countDocuments({
        $or: [
          { fromUserId: new Types.ObjectId(userId) },
          { toUserId: new Types.ObjectId(userId) },
        ],
      }),
      this.connectionModel.countDocuments({
        toUserId: new Types.ObjectId(userId),
        status: ConnectionStatus.PENDING,
      }),
      this.connectionModel.countDocuments({
        fromUserId: new Types.ObjectId(userId),
        status: ConnectionStatus.PENDING,
      }),
      this.connectionModel.countDocuments({
        $or: [
          { fromUserId: new Types.ObjectId(userId) },
          { toUserId: new Types.ObjectId(userId) },
        ],
        status: ConnectionStatus.ACCEPTED,
      }),
    ]);

    return {
      totalConnections,
      pendingReceived,
      pendingSent,
      acceptedConnections,
    };
  }

  // Get potential connections for user (recommendations)
  async getPotentialConnections(
    userId: string,
    entityType?: string,
    limit = 10,
  ) {
    // Validate ObjectId format
    if (!Types.ObjectId.isValid(userId)) {
      console.error('Invalid ObjectId format:', userId);
      throw new BadRequestException('Invalid user ID format');
    }

    const user = await this.userModel.findById(userId);
    console.log(
      'User found:',
      user ? `${user.firstName} ${user.lastName}` : 'No user found',
    );

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Get already connected user IDs
    const existingConnections = await this.connectionModel.find({
      $or: [
        { fromUserId: new Types.ObjectId(userId) },
        { toUserId: new Types.ObjectId(userId) },
      ],
    });

    const connectedUserIds = existingConnections
      .flatMap((conn) => [conn.fromUserId.toString(), conn.toUserId.toString()])
      .filter((id) => id !== userId);

    // Build query for potential connections
    const query: any = {
      _id: {
        $nin: [
          new Types.ObjectId(userId),
          ...connectedUserIds.map((id) => new Types.ObjectId(id)),
        ],
      },
      isActive: true,
    };

    if (entityType) {
      query.entityType = entityType;
    }

    // Add entity-specific filtering based on user type
    if (user.entityType === 'student') {
      // Students can connect to mentors and universities
      query.entityType = { $in: ['mentor', 'university'] };

      // Prefer mentors with matching expertise
      if (user.studentProfile?.interests?.length) {
        query.$or = [
          { 'mentorProfile.expertise': { $in: user.studentProfile.interests } },
          {
            'mentorProfile.mentorshipAreas': {
              $in: user.studentProfile.interests,
            },
          },
          {
            'universityProfile.academicPrograms': {
              $in: user.studentProfile.interests,
            },
          },
          { entityType: { $in: ['mentor', 'university'] } }, // Fallback
        ];
      }
    } else if (user.entityType === 'mentor') {
      // Mentors can connect to students and other mentors
      query.entityType = { $in: ['student', 'mentor'] };
    } else if (user.entityType === 'university') {
      // Universities can connect to students and mentors
      query.entityType = { $in: ['student', 'mentor'] };
    }

    const potentialConnections = await this.userModel
      .find(query)
      .select(
        'firstName lastName email entityType studentProfile mentorProfile universityProfile profileImageUrl country',
      )
      .limit(limit);

    return potentialConnections.map((potentialUser) => {
      const potentialUserData: any = {
        id: potentialUser._id,
        firstName: potentialUser.firstName,
        lastName: potentialUser.lastName,
        email: potentialUser.email,
        entityType: potentialUser.entityType,
        profileImageUrl: potentialUser.profileImageUrl,
        country: potentialUser.country,
        profile: this.extractUserProfile(potentialUser),
        matchScore: this.calculateMatchScore(user, potentialUser),
      };

      // Add top-level mentor fields if it's a mentor
      if (potentialUser.entityType === 'mentor') {
        potentialUserData.mentorshipPrice = potentialUser.mentorProfile?.mentorshipPrice || 0;
        potentialUserData.paymentCurrency = potentialUser.mentorProfile?.paymentCurrency || 'usd';
      }

      return potentialUserData;
    });
  }

  // Helper methods
  private getAllowedEntityTypes(userEntityType: string): string[] {
    switch (userEntityType) {
      case 'student':
        return ['mentor', 'university'];
      case 'mentor':
        return ['student', 'mentor'];
      case 'university':
        return ['student', 'mentor'];
      default:
        return [];
    }
  }

  private determineConnectionType(
    fromEntityType: string,
    toEntityType: string,
  ): ConnectionType {
    const connectionKey = `${fromEntityType}_to_${toEntityType}`;

    const connectionTypeMap = {
      student_to_mentor: ConnectionType.STUDENT_TO_MENTOR,
      student_to_university: ConnectionType.STUDENT_TO_UNIVERSITY,
      mentor_to_student: ConnectionType.MENTOR_TO_STUDENT,
      mentor_to_mentor: ConnectionType.MENTOR_TO_MENTOR,
      university_to_student: ConnectionType.UNIVERSITY_TO_STUDENT,
      university_to_mentor: ConnectionType.UNIVERSITY_TO_MENTOR,
    };

    return connectionTypeMap[connectionKey] || ConnectionType.STUDENT_TO_MENTOR;
  }

  private extractUserProfile(user: any) {
    if (user.entityType === 'student') {
      return {
        university: user.studentProfile?.university,
        major: user.studentProfile?.major,
        academicLevel: user.studentProfile?.academicLevel,
        interests: user.studentProfile?.interests,
      };
    } else if (user.entityType === 'mentor') {
      return {
        currentPosition: user.mentorProfile?.currentPosition,
        company: user.mentorProfile?.company,
        expertise: user.mentorProfile?.expertise,
        yearsOfExperience: user.mentorProfile?.yearsOfExperience,
        availableForMentoring: user.mentorProfile?.availableForMentoring,
        mentorshipPrice: user.mentorProfile?.mentorshipPrice,
        paymentCurrency: user.mentorProfile?.paymentCurrency,
        mentorshipAreas: user.mentorProfile?.mentorshipAreas,
        linkedInProfile: user.mentorProfile?.linkedInProfile,
      };
    } else if (user.entityType === 'university') {
      return {
        universityName: user.universityProfile?.universityName,
        department: user.universityProfile?.department,
        academicPrograms: user.universityProfile?.academicPrograms,
        acceptingStudents: user.universityProfile?.acceptingStudents,
      };
    }
    return {};
  }

  private calculateMatchScore(user1: any, user2: any): number {
    let score = 50; // Base score

    if (user1.entityType === 'student' && user2.entityType === 'mentor') {
      // Check interest-expertise overlap
      const interests = user1.studentProfile?.interests || [];
      const expertise = user2.mentorProfile?.expertise || [];
      const mentorshipAreas = user2.mentorProfile?.mentorshipAreas || [];

      const overlap = interests.filter(
        (interest) =>
          expertise.includes(interest) || mentorshipAreas.includes(interest),
      ).length;

      score += overlap * 15; // +15 points per matching area

      // Bonus for availability
      if (user2.mentorProfile?.availableForMentoring) {
        score += 10;
      }
    } else if (
      user1.entityType === 'student' &&
      user2.entityType === 'university'
    ) {
      // Check program matching
      const interests = user1.studentProfile?.interests || [];
      const programs = user2.universityProfile?.academicPrograms || [];

      const overlap = interests.filter((interest) =>
        programs.includes(interest),
      ).length;
      score += overlap * 20; // +20 points per matching program

      // Bonus for accepting students
      if (user2.universityProfile?.acceptingStudents) {
        score += 15;
      }
    }

    // Country proximity bonus
    if (user1.country === user2.country) {
      score += 10;
    }

    return Math.min(score, 99); // Cap at 99%
  }

  // ============== MENTORSHIP PAYMENT METHODS ==============

  /**
   * Student applies for mentorship with payment pre-authorization
   */
  async applyForMentorship(
    studentId: string,
    mentorId: string,
    message: string,
    metadata?: any,
  ) {
    // Validate both users exist
    const student = await this.userModel.findById(studentId);
    const mentor = await this.userModel.findById(mentorId);

    if (!student || !mentor) {
      throw new NotFoundException('User not found');
    }

    if (studentId === mentorId) {
      throw new BadRequestException('Cannot apply for mentorship to yourself');
    }

    if (student.entityType !== EntityType.STUDENT) {
      throw new BadRequestException('Only students can apply for mentorship');
    }

    if (mentor.entityType !== EntityType.MENTOR) {
      throw new BadRequestException('Mentorship can only be applied to mentors');
    }

    // Check if connection already exists
    const existingConnection = await this.connectionModel.findOne({
      $or: [
        { fromUserId: new Types.ObjectId(studentId), toUserId: new Types.ObjectId(mentorId) },
        { fromUserId: new Types.ObjectId(mentorId), toUserId: new Types.ObjectId(studentId) },
      ],
    });

    console.log('Existing connection found:', existingConnection ? `Status: ${existingConnection.status}` : 'None');

    // Determine if paid mentorship
    const mentorshipPrice = mentor.mentorProfile?.mentorshipPrice || 0;
    const isPaid = mentorshipPrice > 0;

    let connection;

    if (existingConnection) {
      // Use existing connection (should be accepted)
      console.log('Using existing connection with status:', existingConnection.status);
      if (existingConnection.status !== ConnectionStatus.ACCEPTED) {
        console.error('Connection not accepted. Current status:', existingConnection.status);
        throw new BadRequestException(`Connection must be accepted before applying for mentorship. Current status: ${existingConnection.status}`);
      }

      // Update existing connection with mentorship details
      connection = existingConnection;
      connection.isPaid = isPaid;
      connection.mentorshipPrice = mentorshipPrice;
      connection.message = message;
      if (metadata) {
        connection.metadata = { ...connection.metadata, ...metadata };
      }
    } else {
      // Create new connection for mentorship
      connection = new this.connectionModel({
        fromUserId: new Types.ObjectId(studentId),
        toUserId: new Types.ObjectId(mentorId),
        connectionType: ConnectionType.STUDENT_TO_MENTOR,
        status: ConnectionStatus.ACCEPTED, // Mentorship applications start as accepted
        message,
        metadata,
        isPaid,
        mentorshipPrice,
        respondedAt: new Date(), // Set responded time
      });
    }

    await connection.save();

    // If paid, create payment intent for pre-authorization
    let paymentIntentClientSecret: string | null = null;
    let paymentId: any = null;

    if (isPaid) {
      try {
        const payment = await this.stripeService.createPaymentIntent(
          studentId,
          mentorId,
          (connection._id as Types.ObjectId).toString(),
          mentorshipPrice,
          mentorshipPrice,
          mentor.mentorProfile?.paymentCurrency || 'usd',
        );

        // Update connection with payment reference
        const paymentDoc = payment as any;
        connection.paymentId = new Types.ObjectId(paymentDoc._id.toString());
        await connection.save();

        // Get the payment intent to return client secret
        const paymentIntent = await this.stripeService.getPaymentIntent(
          payment.stripePaymentIntentId,
        );
        paymentIntentClientSecret = (paymentIntent.client_secret as string) || null;
        paymentId = paymentDoc._id;
      } catch (error) {
        // Delete connection if payment intent creation fails
        await this.connectionModel.findByIdAndDelete(connection._id);
        throw error;
      }
    }

    return {
      success: true,
      message: isPaid
        ? `Application sent to ${mentor.firstName}. Payment pre-authorized.`
        : `Application sent to ${mentor.firstName}`,
      connectionId: connection._id,
      isPaid,
      mentorshipPrice,
      paymentIntentClientSecret, // For frontend to complete payment form if needed
      paymentId,
    };
  }

  /**
   * Mentor accepts mentorship request and charges the student
   */
  async acceptMentorshipRequest(
    connectionId: string,
    mentorId: string,
    paymentMethodId?: string,
  ) {
    const connection = await this.connectionModel.findById(connectionId);

    if (!connection) {
      throw new NotFoundException('Mentorship request not found');
    }

    if (connection.toUserId.toString() !== mentorId) {
      throw new BadRequestException('You can only accept requests sent to you');
    }

    if (connection.status !== ConnectionStatus.PENDING) {
      throw new BadRequestException('Request is no longer pending');
    }

    // Handle payment if mentorship is paid
    if (connection.isPaid && connection.paymentId) {
      if (!paymentMethodId) {
        throw new BadRequestException('Payment method is required for paid mentorship');
      }

      try {
        // Confirm payment intent
        const payment = await this.stripeService.getPaymentRecord(
          connection.paymentId.toString(),
        );

        await this.stripeService.confirmPaymentIntent(
          payment.stripePaymentIntentId,
          paymentMethodId,
        );

        // Update connection status
        connection.status = ConnectionStatus.ACCEPTED;
        connection.respondedAt = new Date();
        await connection.save();

        return {
          success: true,
          message: 'Mentorship request accepted and payment processed',
          connectionId: connection._id,
        };
      } catch (error) {
        // Reject connection if payment fails
        connection.status = ConnectionStatus.REJECTED;
        connection.rejectionReason = 'Payment processing failed';
        connection.respondedAt = new Date();
        await connection.save();

        throw new BadRequestException(`Payment failed: ${error.message}`);
      }
    } else {
      // Free mentorship, just accept
      connection.status = ConnectionStatus.ACCEPTED;
      connection.respondedAt = new Date();
      await connection.save();

      return {
        success: true,
        message: 'Mentorship request accepted',
        connectionId: connection._id,
      };
    }
  }

  /**
   * Mentor rejects mentorship request and cancels payment intent
   */
  async rejectMentorshipRequest(
    connectionId: string,
    mentorId: string,
    reason?: string,
  ) {
    const connection = await this.connectionModel.findById(connectionId);

    if (!connection) {
      throw new NotFoundException('Mentorship request not found');
    }

    if (connection.toUserId.toString() !== mentorId) {
      throw new BadRequestException('You can only reject requests sent to you');
    }

    if (connection.status !== ConnectionStatus.PENDING) {
      throw new BadRequestException('Request is no longer pending');
    }

    // Cancel payment intent if it exists
    if (connection.isPaid && connection.paymentId) {
      try {
        const payment = await this.stripeService.getPaymentRecord(
          connection.paymentId.toString(),
        );
        await this.stripeService.cancelPaymentIntent(payment.stripePaymentIntentId);
      } catch (error) {
        // Log but don't fail the rejection if payment cancellation fails
        console.error('Failed to cancel payment intent:', error.message);
      }
    }

    connection.status = ConnectionStatus.REJECTED;
    if (reason) {
      connection.rejectionReason = reason;
    }
    connection.respondedAt = new Date();
    await connection.save();

    return {
      success: true,
      message: 'Mentorship request rejected',
    };
  }

  /**
   * Student requests refund for paid mentorship (within 30 days)
   */
  async requestRefundForMentorship(
    connectionId: string,
    studentId: string,
    reason: string,
  ) {
    const connection = await this.connectionModel.findById(connectionId);

    if (!connection) {
      throw new NotFoundException('Mentorship connection not found');
    }

    if (connection.fromUserId.toString() !== studentId) {
      throw new BadRequestException('You can only request refunds for your own mentorships');
    }

    if (connection.status !== ConnectionStatus.ACCEPTED) {
      throw new BadRequestException('Only accepted mentorships can be refunded');
    }

    if (!connection.isPaid || !connection.paymentId) {
      throw new BadRequestException('This is not a paid mentorship');
    }

    try {
      const payment = await this.stripeService.getPaymentRecord(
        connection.paymentId.toString(),
      );

      const refundResult = await this.stripeService.createRefund(
        payment.stripePaymentIntentId,
        reason,
      );

      if (!refundResult.success) {
        throw new BadRequestException(refundResult.error);
      }

      // Optionally, revert connection to pending or mark as refunded
      // For now, we'll keep it accepted but with refund info in payment table
      return {
        success: true,
        message: 'Refund processed successfully',
        refundId: refundResult.refundId,
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(`Refund request failed: ${error.message}`);
    }
  }

  /**
   * Get mentorship payment details
   */
  async getMentorshipPaymentDetails(connectionId: string, userId: string) {
    const connection = await this.connectionModel.findById(connectionId);

    if (!connection) {
      throw new NotFoundException('Mentorship connection not found');
    }

    // Check if user is part of this connection
    const isParticipant =
      connection.fromUserId.toString() === userId || connection.toUserId.toString() === userId;

    if (!isParticipant) {
      throw new BadRequestException('You are not part of this mentorship');
    }

    if (!connection.isPaid || !connection.paymentId) {
      return {
        isPaid: false,
        message: 'This is a free mentorship',
      };
    }

    try {
      const payment = await this.stripeService.getPaymentRecord(
        connection.paymentId.toString(),
      );

      return {
        isPaid: true,
        paymentStatus: payment.status,
        amount: payment.amount,
        currency: payment.currency,
        chargedAt: payment.chargedAt,
        refundedAt: payment.refundedAt,
        refundStatus: payment.refundStatus,
        refundedAmount: payment.refundedAmount,
      };
    } catch (error) {
      throw new NotFoundException('Payment details not found');
    }
  }
}
