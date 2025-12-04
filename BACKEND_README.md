# Study Abroad Networking App - Backend

A NestJS backend with MongoDB for the Study Abroad Networking Application supporting multiple entity types (Students, Mentors, Universities).

## 🚀 Features

### ✅ Implemented

- **Multi-Entity Authentication System** - Support for Student, Mentor, and University registration/login
- **JWT Token Authentication** - Secure authentication with JWT tokens
- **MongoDB Integration** - MongoDB database with Mongoose ODM
- **Entity-Specific Profiles** - Different profile schemas for each entity type
- **Input Validation** - Comprehensive validation using class-validator
- **CORS Configuration** - Configured for frontend integration
- **Health Check Endpoint** - Health monitoring endpoint

## 🔧 Quick Start

1. **Install dependencies:**

```bash
npm install
```

2. **Create .env file:**

```env
MONGODB_URI=mongodb://localhost:27017/study-abroad-app
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRE_TIME=7d
PORT=3001
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000
```

3. **Start the server:**

```bash
npm run start:dev
```

Server runs on: `http://localhost:3001/api`

## 📡 API Endpoints

### Authentication

- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/profile` - Get user profile (protected)
- `GET /api/auth/me` - Get current user (protected)

### Health Check

- `GET /api/health` - Health check endpoint

## 🏗️ Backend Architecture

```
src/
├── auth/                 # Authentication module
├── schemas/             # MongoDB schemas
├── health/              # Health check
├── app.module.ts        # Main app module
└── main.ts             # Application entry point
```

## 🔑 Entity Types Supported

- **Students** - University, major, academic level, interests
- **Mentors** - Position, company, expertise, mentorship areas
- **Universities** - Name, department, programs, contact info
