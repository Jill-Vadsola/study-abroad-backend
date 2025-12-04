import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Request,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UploadService } from './upload.service';
import type { UploadedFile as CustomUploadedFile } from './upload.service';

@Controller('uploads')
@UseGuards(JwtAuthGuard)
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  // Upload profile image
  @Post('profile')
  @UseInterceptors(FileInterceptor('image'))
  async uploadProfileImage(
    @Request() req,
    @UploadedFile() file: CustomUploadedFile
  ) {
    if (!file) {
      throw new BadRequestException('No image file provided');
    }

    const userId = req.user.id || req.user._id;
    const imageUrl = await this.uploadService.uploadProfileImage(userId.toString(), file);
    
    return {
      success: true,
      message: 'Profile image uploaded successfully',
      imageUrl,
    };
  }

  // Upload post images (multiple)
  @Post('posts')
  @UseInterceptors(FilesInterceptor('images', 5)) // Max 5 files
  async uploadPostImages(
    @Request() req,
    @UploadedFiles() files: CustomUploadedFile[]
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No image files provided');
    }

    const userId = req.user.id || req.user._id;
    const imageUrls = await this.uploadService.uploadPostImages(userId.toString(), files);
    
    return {
      success: true,
      message: `${files.length} images uploaded successfully`,
      imageUrls,
    };
  }

  // Upload general file
  @Post('file/:type')
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(
    @Request() req,
    @UploadedFile() file: CustomUploadedFile,
    @Param('type') type: 'public' | 'profile' | 'posts'
  ) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    const userId = req.user.id || req.user._id;
    const fileUrl = await this.uploadService.uploadFile(userId.toString(), file, type);
    
    return {
      success: true,
      message: 'File uploaded successfully',
      fileUrl,
    };
  }

  // Delete file
  @Delete('file')
  async deleteFile(@Request() req) {
    const { fileUrl } = req.body;
    
    if (!fileUrl) {
      throw new BadRequestException('File URL is required');
    }

    const deleted = await this.uploadService.deleteFile(fileUrl);
    
    return {
      success: deleted,
      message: deleted ? 'File deleted successfully' : 'File not found or could not be deleted',
    };
  }

  // Get file info
  @Get('info')
  async getFileInfo(@Request() req) {
    const { fileUrl } = req.query;
    
    if (!fileUrl) {
      throw new BadRequestException('File URL is required');
    }

    const fileInfo = await this.uploadService.getFileInfo(fileUrl as string);
    
    return {
      success: !!fileInfo,
      fileInfo,
    };
  }

  // Get upload configuration info
  @Get('config')
  getUploadConfig() {
    const config = this.uploadService.getUploadConfig();
    
    return {
      success: true,
      config: {
        ...config,
        s3Configured: true, // Since we're S3-only now
      }
    };
  }

  // Clean up old files (admin endpoint)
  @Delete('cleanup/:days')
  async cleanupOldFiles(@Param('days') days: string) {
    const daysOld = parseInt(days);
    if (isNaN(daysOld) || daysOld < 1) {
      throw new BadRequestException('Invalid days parameter');
    }

    const deletedCount = await this.uploadService.cleanupOldFiles(daysOld);
    
    return {
      success: true,
      message: `Cleaned up ${deletedCount} old files`,
      deletedCount,
    };
  }

  // Validate file endpoint
  @Post('validate')
  @UseInterceptors(FileInterceptor('file'))
  async validateFile(@UploadedFile() file: CustomUploadedFile) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    const isValid = this.uploadService.validateImageFile(file);
    
    return {
      success: true,
      valid: isValid,
      fileType: file.mimetype,
      fileSize: file.size,
      message: isValid ? 'File is valid' : 'Invalid file type',
    };
  }
}