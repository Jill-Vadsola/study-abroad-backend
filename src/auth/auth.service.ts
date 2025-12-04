import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import * as nodemailer from 'nodemailer';
import { User, UserDocument, EntityType } from '../schemas/user.schema';
import { PasswordResetToken, PasswordResetTokenDocument } from '../schemas/password-reset-token.schema';
import { RegisterDto, LoginDto } from './dto';

@Injectable()
export class AuthService {
  private transporter: nodemailer.Transporter;

  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(PasswordResetToken.name) private passwordResetTokenModel: Model<PasswordResetTokenDocument>,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {
    // Initialize email transporter
    this.initializeEmailTransporter();
  }

  private initializeEmailTransporter() {
    // Using Gmail or similar service
    // For production, use environment variables
    this.transporter = nodemailer.createTransport({
      service: this.configService.get<string>('EMAIL_SERVICE') || 'gmail',
      auth: {
        user: this.configService.get<string>('EMAIL_USER'),
        pass: this.configService.get<string>('EMAIL_PASSWORD'),
      },
    });
  }

  private async sendEmail(to: string, subject: string, html: string) {
    try {
      await this.transporter.sendMail({
        from: this.configService.get<string>('EMAIL_USER'),
        to,
        subject,
        html,
      });
    } catch (error) {
      console.error('Email sending error:', error);
      throw new BadRequestException('Failed to send email');
    }
  }

  async register(registerDto: RegisterDto) {
    const { email, password, entityType, ...profileData } = registerDto;

    // Check if user already exists
    const existingUser = await this.userModel.findOne({ email });
    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create user object
    const userData: any = {
      firstName: registerDto.firstName,
      lastName: registerDto.lastName,
      email,
      password: hashedPassword,
      entityType,
      phoneNumber: registerDto.phoneNumber,
      country: registerDto.country,
      bio: registerDto.bio,
    };

    // Add entity-specific profile data
    switch (entityType) {
      case EntityType.STUDENT:
        if (registerDto.university || registerDto.major) {
          userData.studentProfile = {
            university: registerDto.university,
            major: registerDto.major,
            academicLevel: registerDto.academicLevel,
            destinationCountry: registerDto.destinationCountry,
            interests: registerDto.interests || [],
          };
        }
        break;

      case EntityType.MENTOR:
        if (registerDto.currentPosition || registerDto.company) {
          userData.mentorProfile = {
            currentPosition: registerDto.currentPosition,
            company: registerDto.company,
            yearsOfExperience: registerDto.yearsOfExperience,
            expertise: registerDto.expertise || [],
            mentorshipAreas: registerDto.mentorshipAreas || [],
            availableForMentoring: registerDto.availableForMentoring || false,
          };
        }
        break;

      case EntityType.UNIVERSITY:
        if (registerDto.universityName || registerDto.department) {
          userData.universityProfile = {
            universityName: registerDto.universityName,
            department: registerDto.department,
            contactPerson: registerDto.contactPerson,
            contactTitle: registerDto.contactTitle,
            academicPrograms: registerDto.academicPrograms || [],
            websiteUrl: registerDto.websiteUrl,
            acceptingStudents: registerDto.acceptingStudents || false,
          };
        }
        break;

      default:
        throw new BadRequestException('Invalid entity type');
    }

    // Create user
    const user = new this.userModel(userData);
    await user.save();

    // Generate JWT token
    const payload = {
      id: user._id,
      email: user.email,
      entityType: user.entityType,
    };
    const token = this.jwtService.sign(payload);

    // Return user data (excluding password)
    const { password: _, ...userResponse } = user.toObject();

    return {
      user: userResponse,
      token,
      message: 'User registered successfully',
    };
  }

  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    // Find user by email
    const user = await this.userModel.findOne({ email, isActive: true });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Update last login
    user.lastLoginAt = new Date();
    await user.save();

    // Generate JWT token
    const payload = {
      id: user._id,
      email: user.email,
      entityType: user.entityType,
    };
    const token = this.jwtService.sign(payload);

    // Return user data (excluding password)
    const { password: _, ...userResponse } = user.toObject();

    return {
      user: userResponse,
      token,
      message: 'Login successful',
    };
  }

  async getProfile(userId: string) {
    const user = await this.userModel.findById(userId).select('-password');
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return user;
  }

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.userModel.findOne({ email, isActive: true });
    if (user && (await bcrypt.compare(password, user.password))) {
      const { password: _, ...result } = user.toObject();
      return result;
    }
    return null;
  }

  async forgotPassword(email: string) {
    // Find user by email
    const user = await this.userModel.findOne({ email, isActive: true });
    if (!user) {
      // Don't reveal if email exists for security reasons
      return {
        message: 'If an account exists with this email, a password reset link has been sent.',
      };
    }

    // Delete any existing reset tokens for this user
    await this.passwordResetTokenModel.deleteMany({ userId: user._id });

    // Generate a secure random token
    const token = randomBytes(32).toString('hex');
    const hashedToken = await bcrypt.hash(token, 10);

    // Save token to database
    await this.passwordResetTokenModel.create({
      token: hashedToken,
      userId: user._id,
      email: user.email,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
    });

    // Send email with reset link
    const resetLink = `${this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000'}/reset-password?token=${token}`;
    const htmlTemplate = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Password Reset Request</h2>
        <p>Hi ${user.firstName || 'User'},</p>
        <p>We received a request to reset your password. Click the link below to set a new password:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetLink}" style="background-color: #007bff; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">
            Reset Password
          </a>
        </div>
        <p>Or copy and paste this link in your browser:</p>
        <p style="word-break: break-all; color: #666;">${resetLink}</p>
        <p><strong>Note:</strong> This link will expire in 1 hour.</p>
        <p>If you didn't request a password reset, you can ignore this email.</p>
        <hr style="margin-top: 50px; color: #ddd;">
        <p style="font-size: 12px; color: #999;">StudyConnect - Study Abroad Platform</p>
      </div>
    `;

    await this.sendEmail(user.email, 'Password Reset Request', htmlTemplate);

    return {
      message: 'If an account exists with this email, a password reset link has been sent.',
    };
  }

  async verifyResetToken(token: string) {
    // Find a reset token that matches
    const resetTokens = await this.passwordResetTokenModel.find({
      used: false,
      expiresAt: { $gt: new Date() },
    });

    let validToken: PasswordResetTokenDocument | null = null;
    for (const resetToken of resetTokens) {
      const isValid = await bcrypt.compare(token, resetToken.token);
      if (isValid) {
        validToken = resetToken;
        break;
      }
    }

    if (!validToken) {
      return { valid: false };
    }

    return { valid: true };
  }

  async resetPassword(token: string, newPassword: string) {
    // Validate password strength
    if (!newPassword || newPassword.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters long');
    }

    // Find a reset token that matches
    const resetTokens = await this.passwordResetTokenModel.find({
      used: false,
      expiresAt: { $gt: new Date() },
    });

    let validTokenDoc: PasswordResetTokenDocument | null = null;
    for (const resetToken of resetTokens) {
      const isValid = await bcrypt.compare(token, resetToken.token);
      if (isValid) {
        validTokenDoc = resetToken;
        break;
      }
    }

    if (!validTokenDoc) {
      throw new UnauthorizedException('Invalid or expired reset token');
    }

    // Find user
    const user = await this.userModel.findById(validTokenDoc.userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Hash new password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    // Update user password
    user.password = hashedPassword;
    await user.save();

    // Mark token as used
    await this.passwordResetTokenModel.findByIdAndUpdate(validTokenDoc._id, {
      used: true,
    });

    return {
      message: 'Password reset successfully',
    };
  }
}
