#!/usr/bin/env node

// Test script to verify S3 configuration
// Run with: node test-s3-config.js

const { S3Client, ListBucketsCommand } = require('@aws-sdk/client-s3');
require('dotenv').config();

async function testS3Configuration() {
  console.log('🔧 Testing AWS S3 Configuration...\n');

  // Check environment variables
  const accessKey = process.env.AWS_ACCESS_KEY_ID;
  const secretKey = process.env.AWS_SECRET_ACCESS_KEY;
  const region = process.env.AWS_REGION;
  const bucketName = process.env.AWS_S3_BUCKET_NAME;

  console.log('📋 Environment Variables:');
  console.log(`   AWS_ACCESS_KEY_ID: ${accessKey ? '✅ Set' : '❌ Missing'}`);
  console.log(`   AWS_SECRET_ACCESS_KEY: ${secretKey ? '✅ Set' : '❌ Missing'}`);
  console.log(`   AWS_REGION: ${region || '❌ Missing (defaulting to us-east-1)'}`);
  console.log(`   AWS_S3_BUCKET_NAME: ${bucketName || '❌ Missing'}\n`);

  if (!accessKey || !secretKey || !bucketName) {
    console.log('❌ S3 configuration incomplete. The app will use local storage.');
    console.log('📖 See AWS_S3_SETUP_GUIDE.md for setup instructions.\n');
    return false;
  }

  // Test S3 connection
  try {
    console.log('🔗 Testing S3 connection...');
    
    const s3Client = new S3Client({
      region: region || 'us-east-1',
      credentials: {
        accessKeyId: accessKey,
        secretAccessKey: secretKey,
      },
    });

    const command = new ListBucketsCommand({});
    const response = await s3Client.send(command);
    
    console.log('✅ S3 connection successful!');
    console.log(`📦 Found ${response.Buckets?.length || 0} buckets in your account:`);
    
    if (response.Buckets) {
      response.Buckets.forEach(bucket => {
        const isTarget = bucket.Name === bucketName;
        console.log(`   ${isTarget ? '🎯' : '📦'} ${bucket.Name} ${isTarget ? '(TARGET)' : ''}`);
      });
    }

    // Check if target bucket exists
    const targetBucket = response.Buckets?.find(bucket => bucket.Name === bucketName);
    if (targetBucket) {
      console.log(`\n✅ Target bucket "${bucketName}" found!`);
    } else {
      console.log(`\n❌ Target bucket "${bucketName}" not found!`);
      console.log('   Please create this bucket in your AWS console.');
      return false;
    }

    console.log('\n🎉 S3 configuration is complete and working!');
    console.log('   Your app will use AWS S3 for image storage.');
    return true;

  } catch (error) {
    console.log('❌ S3 connection failed:');
    console.log(`   Error: ${error.message}`);
    
    if (error.name === 'UnauthorizedOperation' || error.name === 'AccessDenied') {
      console.log('   🔑 Check your AWS credentials and permissions.');
    } else if (error.name === 'NetworkingError') {
      console.log('   🌐 Check your internet connection.');
    } else {
      console.log('   📖 See AWS_S3_SETUP_GUIDE.md for troubleshooting.');
    }
    
    console.log('\n   The app will fall back to local storage.');
    return false;
  }
}

// Run the test
if (require.main === module) {
  testS3Configuration()
    .then(success => {
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      console.error('💥 Unexpected error:', error);
      process.exit(1);
    });
}

module.exports = { testS3Configuration };