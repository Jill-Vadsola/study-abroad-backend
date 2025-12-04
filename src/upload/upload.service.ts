import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../schemas/user.schema';
import { S3UploadService } from './s3-upload.service';

export interface UploadedFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

@Injectable()
export class UploadService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private s3UploadService: S3UploadService,
  ) {
    console.log('Upload service initialized. Using AWS S3 for image storage.');
  }

  // Upload and process profile image
  async uploadProfileImage(userId: string, file: UploadedFile): Promise<string> {
    try {
      if (!file) {
        throw new BadRequestException('No file provided');
      }

      return await this.s3UploadService.uploadProfileImage(userId, file);
    } catch (error) {
      console.error('Error uploading profile image:', error);
      throw new BadRequestException('Failed to upload profile image');
    }
  }

  // Upload post images (multiple)
  async uploadPostImages(userId: string, files: UploadedFile[]): Promise<string[]> {
    try {
      if (!files || files.length === 0) {
        throw new BadRequestException('No files provided');
      }

      if (files.length > 5) {
        throw new BadRequestException('Maximum 5 images allowed per post');
      }

      return await this.s3UploadService.uploadPostImages(userId, files);
    } catch (error) {
      console.error('Error uploading post images:', error);
      throw new BadRequestException('Failed to upload post images');
    }
  }

  // Upload general file
  async uploadFile(userId: string, file: UploadedFile, type: 'public' | 'profile' | 'posts' = 'public'): Promise<string> {
    try {
      if (!file) {
        throw new BadRequestException('No file provided');
      }

      return await this.s3UploadService.uploadFile(userId, file, type);
    } catch (error) {
      console.error('Error uploading file:', error);
      throw new BadRequestException('Failed to upload file');
    }
  }

  // Delete file
  async deleteFile(fileUrl: string): Promise<boolean> {
    try {
      return await this.s3UploadService.deleteFile(fileUrl);
    } catch (error) {
      console.error('Error deleting file:', error);
      return false;
    }
  }

  // Get file info
  async getFileInfo(fileUrl: string): Promise<any> {
    try {
      return await this.s3UploadService.getFileInfo(fileUrl);
    } catch (error) {
      console.error('Error getting file info:', error);
      return null;
    }
  }

  // Clean up old files (optional maintenance function)
  async cleanupOldFiles(daysOld: number = 30): Promise<number> {
    return await this.s3UploadService.cleanupOldFiles(daysOld);
  }

  // Validate file type
  validateImageFile(file: UploadedFile): boolean {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    return allowedTypes.includes(file.mimetype);
  }

  // Get upload configuration
  getUploadConfig() {
    return {
      storageType: 'AWS S3',
      maxFileSize: process.env.MAX_FILE_SIZE || '10MB',
      allowedImageTypes: (process.env.ALLOWED_IMAGE_TYPES || 'image/jpeg,image/png,image/gif,image/webp').split(','),
      s3Bucket: process.env.AWS_S3_BUCKET_NAME,
      s3Region: process.env.AWS_REGION,
    };
  }
}