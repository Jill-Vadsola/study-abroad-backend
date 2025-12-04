import {
  Injectable,
  NotFoundException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../schemas/user.schema';
import { ConnectionsService } from '../connections/connections.service';
import { ConnectionStatus } from '../schemas/connection.schema';

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @Inject(forwardRef(() => ConnectionsService))
    private connectionsService: ConnectionsService,
  ) {}

  // Student Dashboard Services
  async getStudentDashboard(userId: string) {
    const user = await this.userModel.findById(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        entityType: user.entityType,
        university: user.studentProfile?.university,
        major: user.studentProfile?.major,
        academicLevel: user.studentProfile?.academicLevel,
        country: user.country,
        destinationCountry: user.studentProfile?.destinationCountry,
        interests: user.studentProfile?.interests,
        bio: user.bio,
        profileImageUrl: user.profileImageUrl,
      },
    };
  }

  async getStudentConnections(userId: string) {
    try {
      const connections = await this.connectionsService.getUserConnections(
        userId,
        ConnectionStatus.ACCEPTED,
      );
      return {
        connections: connections.map((connection) => ({
          id: connection.id,
          name: `${connection.otherUser.firstName} ${connection.otherUser.lastName}`,
          type: connection.otherUser.entityType,
          role: this.getUserRole(connection.otherUser),
          avatar:
            connection.otherUser.profileImageUrl || '/api/placeholder/40/40',
          lastMessage:
            connection.message || 'Connected via Study Abroad Platform',
          unread: connection.unreadCount || 0,
          connectedAt: connection.respondedAt || connection.requestedAt,
        })),
      };
    } catch (error) {
      console.error('Error fetching student connections:', error);
      return {
        connections: [],
      };
    }
  }

  async getStudentRecommendations(userId: string) {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Find mentors with similar interests/expertise
    const mentorRecommendations = await this.userModel
      .find({
        entityType: 'mentor',
        _id: { $ne: userId },
        $or: [
          {
            'mentorProfile.expertise': {
              $in: user.studentProfile?.interests || [],
            },
          },
          {
            'mentorProfile.mentorshipAreas': {
              $in: user.studentProfile?.interests || [],
            },
          },
        ],
      })
      .limit(3)
      .select(
        'firstName lastName mentorProfile.currentPosition mentorProfile.company mentorProfile.expertise mentorProfile.mentorshipAreas',
      );

    // Find universities with relevant programs
    const universityRecommendations = await this.userModel
      .find({
        entityType: 'university',
        _id: { $ne: userId },
        'universityProfile.academicPrograms': {
          $in: user.studentProfile?.interests || [user.studentProfile?.major],
        },
      })
      .limit(2)
      .select(
        'universityProfile.universityName universityProfile.department universityProfile.academicPrograms country',
      );

    const recommendations = [
      ...mentorRecommendations.map((mentor) => ({
        id: mentor._id,
        name: `${mentor.firstName} ${mentor.lastName}`,
        type: 'mentor',
        role: mentor.mentorProfile?.currentPosition,
        company: mentor.mentorProfile?.company,
        expertise: mentor.mentorProfile?.expertise,
        matchScore: Math.floor(Math.random() * 20) + 80, // 80-99% match
      })),
      ...universityRecommendations.map((university) => ({
        id: university._id,
        name: university.universityProfile?.universityName,
        type: 'university',
        department: university.universityProfile?.department,
        programs: university.universityProfile?.academicPrograms,
        location: university.country,
        matchScore: Math.floor(Math.random() * 15) + 85, // 85-99% match
      })),
    ];

    return { recommendations };
  }

  async getStudentActivity(userId: string) {
    try {
      // Get recent connections and requests for activity feed
      const [recentConnections, pendingRequests, sentRequests] =
        await Promise.all([
          this.connectionsService.getUserConnections(userId),
          this.connectionsService.getPendingRequests(userId),
          this.connectionsService.getSentRequests(userId),
        ]);

      const activities: any[] = [];

      // Add recent connection activities
      recentConnections.slice(0, 3).forEach((connection, index) => {
        if (connection.status === ConnectionStatus.ACCEPTED) {
          activities.push({
            id: `conn_${connection.id}`,
            type: 'connection',
            description: `Connected with ${connection.otherUser.firstName} ${connection.otherUser.lastName}`,
            time: this.formatTimeAgo(
              connection.respondedAt || connection.requestedAt,
            ),
            entityType: connection.otherUser.entityType,
          });
        }
      });

      // Add recent pending requests
      pendingRequests.slice(0, 2).forEach((request) => {
        activities.push({
          id: `req_${request.id}`,
          type: 'request',
          description: `New connection request from ${request.fromUser.firstName} ${request.fromUser.lastName}`,
          time: this.formatTimeAgo(request.requestedAt),
          entityType: request.fromUser.entityType,
        });
      });

      // Sort by most recent first (reverse chronological)
      activities.sort((a, b) => {
        const timeA = new Date(a.time).getTime();
        const timeB = new Date(b.time).getTime();
        return timeB - timeA;
      });

      return {
        activities: activities.slice(0, 5), // Return top 5 activities
      };
    } catch (error) {
      console.error('Error fetching student activity:', error);
      return {
        activities: [],
      };
    }
  }

  // Mentor Dashboard Services
  async getMentorDashboard(userId: string) {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        entityType: user.entityType,
        currentPosition: user.mentorProfile?.currentPosition,
        company: user.mentorProfile?.company,
        yearsOfExperience: user.mentorProfile?.yearsOfExperience,
        expertise: user.mentorProfile?.expertise,
        mentorshipAreas: user.mentorProfile?.mentorshipAreas,
        availableForMentoring: user.mentorProfile?.availableForMentoring,
        mentorshipPrice: user.mentorProfile?.mentorshipPrice || 0,
        paymentCurrency: user.mentorProfile?.paymentCurrency || 'usd',
        country: user.country,
        bio: user.bio,
        profileImageUrl: user.profileImageUrl,
      },
    };
  }

  async getMentorMentees(userId: string) {
    try {
      const connections = await this.connectionsService.getUserConnections(
        userId,
        ConnectionStatus.ACCEPTED,
      );

      // Filter for student connections (mentees)
      const mentees = connections
        .filter((conn) => conn.otherUser.entityType === 'student')
        .map((connection) => ({
          id: connection.otherUser.id,
          name: `${connection.otherUser.firstName} ${connection.otherUser.lastName}`,
          university:
            connection.otherUser.profile?.university || 'Not specified',
          major: connection.otherUser.profile?.major || 'Not specified',
          academicLevel:
            connection.otherUser.profile?.academicLevel || 'Not specified',
          interests: connection.otherUser.profile?.interests || [],
          avatar:
            connection.otherUser.profileImageUrl || '/api/placeholder/40/40',
          connectionDate: this.formatTimeAgo(
            connection.respondedAt || connection.requestedAt,
          ),
          lastMessage: connection.message || 'No recent messages',
        }));

      return {
        mentees,
      };
    } catch (error) {
      console.error('Error fetching mentor mentees:', error);
      return {
        mentees: [],
      };
    }
  }

  async getMentorRequests(userId: string) {
    try {
      const pendingRequests =
        await this.connectionsService.getPendingRequests(userId);

      const requests = pendingRequests
        .filter((request) => request.fromUser.entityType === 'student')
        .map((request) => ({
          id: request.id,
          name: `${request.fromUser.firstName} ${request.fromUser.lastName}`,
          university: request.fromUser.profile?.university || 'Not specified',
          major: request.fromUser.profile?.major || 'Not specified',
          academicLevel:
            request.fromUser.profile?.academicLevel || 'Not specified',
          message: request.message || 'No message provided',
          requestDate: this.formatTimeAgo(request.requestedAt),
          avatar: request.fromUser.profileImageUrl || '/api/placeholder/40/40',
          interests: request.fromUser.profile?.interests || [],
        }));

      return {
        requests,
      };
    } catch (error) {
      console.error('Error fetching mentor requests:', error);
      return {
        requests: [],
      };
    }
  }

  async getMentorStats(userId: string) {
    try {
      // Calculate real stats from connections
      const [allConnections, connectionStats] = await Promise.all([
        this.connectionsService.getUserConnections(userId),
        this.connectionsService.getConnectionStats(userId),
      ]);

      // Filter connections where this user is the mentor
      const mentorConnections = allConnections.filter(
        (conn) =>
          conn.otherUser.entityType === 'student' &&
          conn.status === ConnectionStatus.ACCEPTED,
      );

      // Count active vs completed mentorships (for now, all accepted are active)
      const activeMentorships = mentorConnections.length;

      return {
        stats: {
          totalMentees: connectionStats.acceptedConnections || 0,
          activeConnections: activeMentorships,
          pendingRequests: connectionStats.pendingReceived || 0,
          totalConnections: connectionStats.totalConnections || 0,
          responseRate:
            connectionStats.pendingReceived > 0
              ? Math.round(
                  (connectionStats.acceptedConnections /
                    (connectionStats.acceptedConnections +
                      connectionStats.pendingReceived)) *
                    100,
                )
              : 100,
        },
      };
    } catch (error) {
      console.error('Error calculating mentor stats:', error);
      return {
        stats: {
          totalMentees: 0,
          activeConnections: 0,
          pendingRequests: 0,
          totalConnections: 0,
          responseRate: 100,
        },
      };
    }
  }

  // University Dashboard Services
  async getUniversityDashboard(userId: string) {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      user: {
        id: user._id,
        universityName: user.universityProfile?.universityName,
        department: user.universityProfile?.department,
        contactPerson: user.universityProfile?.contactPerson,
        contactTitle: user.universityProfile?.contactTitle,
        academicPrograms: user.universityProfile?.academicPrograms,
        websiteUrl: user.universityProfile?.websiteUrl,
        acceptingStudents: user.universityProfile?.acceptingStudents,
        country: user.country,
        bio: user.bio,
        profileImageUrl: user.profileImageUrl,
      },
    };
  }

  async getUniversityStudents(userId: string) {
    try {
      const connections = await this.connectionsService.getUserConnections(
        userId,
        ConnectionStatus.ACCEPTED,
      );

      // Filter for student connections
      const students = connections
        .filter((conn) => conn.otherUser.entityType === 'student')
        .map((connection) => ({
          id: connection.otherUser.id,
          name: `${connection.otherUser.firstName} ${connection.otherUser.lastName}`,
          currentUniversity:
            connection.otherUser.profile?.university || 'Not specified',
          major: connection.otherUser.profile?.major || 'Not specified',
          academicLevel:
            connection.otherUser.profile?.academicLevel || 'Not specified',
          interests: connection.otherUser.profile?.interests || [],
          avatar:
            connection.otherUser.profileImageUrl || '/api/placeholder/40/40',
          connectionDate: this.formatTimeAgo(
            connection.respondedAt || connection.requestedAt,
          ),
        }));

      return {
        students,
      };
    } catch (error) {
      console.error('Error fetching university students:', error);
      return {
        students: [],
      };
    }
  }

  async getUniversityApplications(userId: string) {
    try {
      // For now, return pending connection requests from students as "applications"
      const pendingRequests =
        await this.connectionsService.getPendingRequests(userId);

      const applications = pendingRequests
        .filter((request) => request.fromUser.entityType === 'student')
        .map((request) => ({
          id: request.id,
          name: `${request.fromUser.firstName} ${request.fromUser.lastName}`,
          currentUniversity:
            request.fromUser.profile?.university || 'Not specified',
          major: request.fromUser.profile?.major || 'Not specified',
          academicLevel:
            request.fromUser.profile?.academicLevel || 'Not specified',
          interests: request.fromUser.profile?.interests || [],
          message: request.message || 'No message provided',
          applicationDate: this.formatTimeAgo(request.requestedAt),
          avatar: request.fromUser.profileImageUrl || '/api/placeholder/40/40',
        }));

      return {
        applications,
      };
    } catch (error) {
      console.error('Error fetching university applications:', error);
      return {
        applications: [],
      };
    }
  }

  async getUniversityStats(userId: string) {
    try {
      // Calculate real stats from connections
      const [allConnections, connectionStats, pendingRequests] =
        await Promise.all([
          this.connectionsService.getUserConnections(userId),
          this.connectionsService.getConnectionStats(userId),
          this.connectionsService.getPendingRequests(userId),
        ]);

      // Filter for student connections
      const studentConnections = allConnections.filter(
        (conn) =>
          conn.otherUser.entityType === 'student' &&
          conn.status === ConnectionStatus.ACCEPTED,
      );

      const pendingApplications = pendingRequests.filter(
        (req) => req.fromUser.entityType === 'student',
      );

      return {
        stats: {
          totalStudents: studentConnections.length,
          activeApplications: pendingApplications.length,
          acceptedStudents: studentConnections.length,
          totalConnections: connectionStats.totalConnections || 0,
          responseRate:
            connectionStats.pendingReceived > 0
              ? Math.round(
                  (connectionStats.acceptedConnections /
                    (connectionStats.acceptedConnections +
                      connectionStats.pendingReceived)) *
                    100,
                )
              : 100,
        },
      };
    } catch (error) {
      console.error('Error calculating university stats:', error);
      return {
        stats: {
          totalStudents: 0,
          activeApplications: 0,
          acceptedStudents: 0,
          totalConnections: 0,
          responseRate: 100,
        },
      };
    }
  }

  // Common Services
  async sendConnectionRequest(
    fromUserId: string,
    toEntityId: string,
    entityType: string,
  ) {
    try {
      // Use the connections service to send the actual request
      const result = await this.connectionsService.sendConnectionRequest(
        fromUserId,
        toEntityId,
        `Hello! I'd like to connect with you through StudyConnect.`,
        { source: 'dashboard', entityType },
      );
      
      return {
        success: true,
        message: result.message,
        connectionId: result.connectionId,
      };
    } catch (error) {
      console.error('Error sending connection request:', error);
      throw error;
    }
  }

  async acceptMentorshipRequest(mentorId: string, requestId: string) {
    try {
      // Accept the connection request
      await this.connectionsService.acceptConnection(requestId, mentorId);
      
      return {
        success: true,
        message: 'Mentorship request accepted successfully!',
      };
    } catch (error) {
      console.error('Error accepting mentorship request:', error);
      throw error;
    }
  }

  async rejectMentorshipRequest(mentorId: string, requestId: string) {
    try {
      // Reject the connection request
      await this.connectionsService.rejectConnection(
        requestId,
        mentorId,
        'Not a good fit at this time',
      );
      
      return {
        success: true,
        message: 'Mentorship request declined',
      };
    } catch (error) {
      console.error('Error rejecting mentorship request:', error);
      throw error;
    }
  }

  async acceptApplication(universityId: string, applicationId: string) {
    try {
      // Accept the connection request (treating as application)
      await this.connectionsService.acceptConnection(
        applicationId,
        universityId,
      );
      
      return {
        success: true,
        message: 'Application accepted successfully!',
      };
    } catch (error) {
      console.error('Error accepting application:', error);
      throw error;
    }
  }

  async rejectApplication(universityId: string, applicationId: string) {
    try {
      // Reject the connection request (treating as application)
      await this.connectionsService.rejectConnection(
        applicationId,
        universityId,
        'Application does not meet current requirements',
      );
      
      return {
        success: true,
        message: 'Application declined',
      };
    } catch (error) {
      console.error('Error rejecting application:', error);
      throw error;
    }
  }

  async updateAvailability(userId: string, available: boolean) {
    await this.userModel.findByIdAndUpdate(userId, {
      'mentorProfile.availableForMentoring': available,
    });
    return {
      success: true,
      message: `Availability status updated to ${available ? 'Available' : 'Unavailable'}`,
    };
  }

  async updateAcceptingStudents(userId: string, accepting: boolean) {
    await this.userModel.findByIdAndUpdate(userId, {
      'universityProfile.acceptingStudents': accepting,
    });
    return {
      success: true,
      message: `Application status updated to ${accepting ? 'Accepting' : 'Not Accepting'} students`,
    };
  }

  async updateProfile(userId: string, profileData: any) {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Prepare update object
    const updateData: any = {};

    // Update common fields
    if (profileData.firstName) updateData.firstName = profileData.firstName;
    if (profileData.lastName) updateData.lastName = profileData.lastName;
    if (profileData.phoneNumber)
      updateData.phoneNumber = profileData.phoneNumber;
    if (profileData.country) updateData.country = profileData.country;
    if (profileData.bio) updateData.bio = profileData.bio;
    if (profileData.profileImageUrl)
      updateData.profileImageUrl = profileData.profileImageUrl;

    // Update entity-specific profile fields
    if (user.entityType === 'student' && profileData.studentProfile) {
      Object.keys(profileData.studentProfile).forEach((key) => {
        updateData[`studentProfile.${key}`] = profileData.studentProfile[key];
      });
    }

    if (user.entityType === 'mentor' && profileData.mentorProfile) {
      Object.keys(profileData.mentorProfile).forEach((key) => {
        updateData[`mentorProfile.${key}`] = profileData.mentorProfile[key];
      });
    }

    if (user.entityType === 'university' && profileData.universityProfile) {
      Object.keys(profileData.universityProfile).forEach((key) => {
        updateData[`universityProfile.${key}`] =
          profileData.universityProfile[key];
      });
    }

    await this.userModel.findByIdAndUpdate(userId, updateData);
    return { success: true, message: 'Profile updated successfully!' };
  }

  // Helper method to get user role based on entity type
  private getUserRole(user: any): string {
    if (user.entityType === 'mentor') {
      return user.profile?.currentPosition || 'Mentor';
    } else if (user.entityType === 'university') {
      return user.profile?.department || 'University Representative';
    } else if (user.entityType === 'student') {
      return `${user.profile?.major || 'Student'} at ${user.profile?.university || 'University'}`;
    }
    return 'User';
  }

  // Helper method to format time ago
  private formatTimeAgo(date: Date): string {
    if (!date) return 'Unknown';

    const now = new Date();
    const diffInSeconds = Math.floor(
      (now.getTime() - new Date(date).getTime()) / 1000,
    );

    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600)
      return `${Math.floor(diffInSeconds / 60)} minutes ago`;
    if (diffInSeconds < 86400)
      return `${Math.floor(diffInSeconds / 3600)} hours ago`;
    if (diffInSeconds < 604800)
      return `${Math.floor(diffInSeconds / 86400)} days ago`;

    return new Date(date).toLocaleDateString();
  }
}
