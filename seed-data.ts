import mongoose from 'mongoose';
import { config } from 'dotenv';
import * as bcrypt from 'bcryptjs';

config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/study-abroad-app';

interface User {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  entityType: string;
  country: string;
  bio: string;
  studentProfile?: any;
}

interface Event {
  title: string;
  type: string;
  description: string;
  date: Date;
  time: string;
  duration: string;
  location: string;
  organizer: string;
  maxAttendees: number;
  tags: string[];
}

interface Job {
  title: string;
  company: string;
  location: string;
  jobType: string;
  workType: string;
  experienceLevel: string;
  salary: string;
  description: string;
  requirements: string[];
  responsibilities: string[];
  benefits: string[];
  skills: string[];
  sponsorsVisa: boolean;
  tags: string[];
}

interface Resource {
  title: string;
  category: string;
  description: string;
  overview: string;
  sections: any[];
  resources: string[];
  tags: string[];
  readTime: string;
}

async function seedDatabase() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('✓ Connected to MongoDB');

    // Clear existing data
    await mongoose.connection.db?.dropDatabase();
    console.log('✓ Database cleared');

    // Create users
    const usersCollection = mongoose.connection.collection('users');
    const hashedPassword = await bcrypt.hash('Password123!', 10);

    const users = [
      {
        firstName: 'Maria',
        lastName: 'Garcia',
        email: 'maria@example.com',
        password: hashedPassword,
        entityType: 'student',
        country: 'Spain',
        bio: 'AI researcher passionate about machine learning',
        isActive: true,
        studentProfile: {
          university: 'MIT',
          major: 'Computer Science',
          academicLevel: 'Graduate',
          destinationCountry: 'USA',
          interests: ['Machine Learning', 'Research', 'Programming'],
        },
      },
      {
        firstName: 'Hiroshi',
        lastName: 'Tanaka',
        email: 'hiroshi@example.com',
        password: hashedPassword,
        entityType: 'student',
        country: 'Japan',
        bio: 'Business student interested in entrepreneurship',
        isActive: true,
        studentProfile: {
          university: 'Stanford University',
          major: 'Business Administration',
          academicLevel: 'Senior',
          destinationCountry: 'USA',
          interests: ['Business', 'Entrepreneurship', 'Travel'],
        },
      },
      {
        firstName: 'Emma',
        lastName: 'Johnson',
        email: 'emma@example.com',
        password: hashedPassword,
        entityType: 'student',
        country: 'United Kingdom',
        bio: 'Literature student with passion for creative writing',
        isActive: true,
        studentProfile: {
          university: 'University of Oxford',
          major: 'Literature',
          academicLevel: 'Junior',
          destinationCountry: 'UK',
          interests: ['Literature', 'Writing', 'Poetry'],
        },
      },
      {
        firstName: 'Ahmed',
        lastName: 'Hassan',
        email: 'ahmed@example.com',
        password: hashedPassword,
        entityType: 'student',
        country: 'Egypt',
        bio: 'Engineering student focused on sustainability',
        isActive: true,
        studentProfile: {
          university: 'University of Toronto',
          major: 'Civil Engineering',
          academicLevel: 'Senior',
          destinationCountry: 'Canada',
          interests: ['Engineering', 'Sustainability', 'Technology'],
        },
      },
      {
        firstName: 'Sarah',
        lastName: 'Johnson',
        email: 'sarah@example.com',
        password: hashedPassword,
        entityType: 'mentor',
        country: 'USA',
        bio: 'Career counselor with 10+ years experience',
        isActive: true,
        mentorProfile: {
          currentPosition: 'Senior Career Counselor',
          company: 'Career Services Center',
          yearsOfExperience: 10,
          expertise: ['Career Development', 'Resume Writing', 'Interview Prep'],
          mentorshipAreas: ['Career Planning', 'Professional Development'],
          availableForMentoring: true,
        },
      },
    ];

    const createdUsers = await usersCollection.insertMany(users);
    console.log(`✓ Created ${createdUsers.insertedCount} users`);

    // Create events
    const eventsCollection = mongoose.connection.collection('events');
    const events: Event[] = [
      {
        title: 'International Student Career Development Workshop',
        type: 'Workshop',
        description: 'Learn essential career development skills for international students',
        date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
        time: '14:00',
        duration: '2 hours',
        location: 'Online',
        organizer: 'Career Services Center',
        maxAttendees: 50,
        tags: ['Career', 'Professional Development', 'Networking'],
      },
      {
        title: 'Understanding Tax Obligations for International Students',
        type: 'Webinar',
        description: 'Important webinar covering tax filing requirements and exemptions',
        date: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days from now
        time: '19:00',
        duration: '1.5 hours',
        location: 'Online',
        organizer: 'International Student Services',
        maxAttendees: 100,
        tags: ['Finance', 'Legal', 'Tax'],
      },
      {
        title: 'Spring Tech Career Fair 2024',
        type: 'Career Fair',
        description: 'Major career fair featuring 50+ technology companies',
        date: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000), // 21 days from now
        time: '10:00',
        duration: '6 hours',
        location: 'University Convention Center',
        organizer: 'University Career Center',
        maxAttendees: 500,
        tags: ['Career', 'Technology', 'Networking', 'Jobs'],
      },
      {
        title: 'Language Exchange Coffee Hour',
        type: 'Social',
        description: 'Casual meetup for cultural exchange and language practice',
        date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
        time: '16:00',
        duration: '2 hours',
        location: 'Student Union Building',
        organizer: 'International Student Association',
        maxAttendees: 30,
        tags: ['Language', 'Social', 'Cultural Exchange'],
      },
      {
        title: 'Research Opportunities for International Students',
        type: 'Webinar',
        description: 'Discover research opportunities, funding options, and application processes',
        date: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000), // 10 days from now
        time: '15:30',
        duration: '1 hour',
        location: 'Online',
        organizer: 'Graduate School',
        maxAttendees: 75,
        tags: ['Research', 'Academic', 'Funding'],
      },
    ];

    const createdEvents = await eventsCollection.insertMany(events);
    console.log(`✓ Created ${createdEvents.insertedCount} events`);

    // Create jobs
    const jobsCollection = mongoose.connection.collection('jobs');
    const jobs: Job[] = [
      {
        title: 'Software Engineering Intern',
        company: 'TechCorp Inc.',
        location: 'San Francisco, CA',
        jobType: 'Internship',
        workType: 'Hybrid',
        experienceLevel: 'Entry Level',
        salary: '$6,000 - $8,000/month',
        description: 'Join our engineering team as a Software Engineering Intern. Work on cutting-edge projects.',
        requirements: [
          'Currently pursuing Computer Science or related degree',
          'Knowledge of JavaScript, Python, or Java',
          'Strong problem-solving skills',
        ],
        responsibilities: [
          'Develop and maintain web applications',
          'Collaborate with senior engineers on feature development',
          'Participate in code reviews and testing',
        ],
        benefits: [
          'Competitive internship stipend',
          'Mentorship from senior engineers',
          'Professional development opportunities',
        ],
        skills: ['JavaScript', 'React', 'Python', 'Git', 'Agile'],
        sponsorsVisa: true,
        tags: ['Technology', 'Internship', 'Engineering'],
      },
      {
        title: 'Marketing Coordinator',
        company: 'Global Marketing Solutions',
        location: 'New York, NY',
        jobType: 'Full-time',
        workType: 'On-site',
        experienceLevel: 'Entry Level',
        salary: '$45,000 - $55,000/year',
        description: 'We are seeking an enthusiastic Marketing Coordinator to support our marketing initiatives.',
        requirements: [
          "Bachelor's degree in Marketing or related field",
          'Strong written and verbal communication skills',
          'Proficiency in social media platforms',
        ],
        responsibilities: [
          'Support marketing campaign development and execution',
          'Manage social media accounts and content creation',
          'Assist with market research and analysis',
        ],
        benefits: [
          'Health and dental insurance',
          'Professional development budget',
          'Flexible PTO policy',
        ],
        skills: ['Social Media', 'Content Marketing', 'Analytics'],
        sponsorsVisa: false,
        tags: ['Marketing', 'Communications', 'Entry Level'],
      },
      {
        title: 'Data Science Research Assistant',
        company: 'University Research Lab',
        location: 'Boston, MA',
        jobType: 'Part-time',
        workType: 'On-site',
        experienceLevel: 'Entry Level',
        salary: '$20 - $25/hour',
        description: 'Join our research team to work on cutting-edge data science projects in healthcare.',
        requirements: [
          'Graduate student in Data Science or Statistics',
          'Proficiency in Python and R',
          'Experience with machine learning algorithms',
        ],
        responsibilities: [
          'Conduct data analysis and statistical modeling',
          'Develop machine learning models',
          'Prepare research reports and presentations',
        ],
        benefits: [
          'Flexible schedule around classes',
          'Research publication opportunities',
          'Access to cutting-edge facilities',
        ],
        skills: ['Python', 'R', 'Machine Learning', 'Statistics'],
        sponsorsVisa: true,
        tags: ['Data Science', 'Research', 'Part-time'],
      },
      {
        title: 'UX Design Intern',
        company: 'DesignStudio Pro',
        location: 'Remote',
        jobType: 'Internship',
        workType: 'Remote',
        experienceLevel: 'Entry Level',
        salary: '$3,500 - $4,500/month',
        description: 'Remote UX Design internship opportunity with a leading design agency.',
        requirements: [
          'Currently studying Design or HCI',
          'Proficiency in Figma and Adobe Creative Suite',
          'Strong portfolio demonstrating design thinking',
        ],
        responsibilities: [
          'Create wireframes and prototypes',
          'Conduct user research and testing',
          'Collaborate with design and development teams',
        ],
        benefits: [
          'Remote work flexibility',
          'Mentorship from senior designers',
          'Portfolio development support',
        ],
        skills: ['Figma', 'Adobe XD', 'User Research', 'Prototyping'],
        sponsorsVisa: false,
        tags: ['Design', 'Remote', 'Internship'],
      },
    ];

    const createdJobs = await jobsCollection.insertMany(jobs);
    console.log(`✓ Created ${createdJobs.insertedCount} jobs`);

    // Create resources
    const resourcesCollection = mongoose.connection.collection('resources');
    const resources: Resource[] = [
      {
        title: 'International Student Scholarships Guide',
        category: 'Scholarships',
        description: 'Comprehensive guide to finding and applying for scholarships',
        overview: 'This guide covers various scholarship opportunities available to international students worldwide.',
        sections: [
          {
            title: 'Merit-Based Scholarships',
            content: 'Scholarships awarded based on academic excellence and achievements.',
            tips: [
              'Maintain high GPA throughout your studies',
              'Prepare well for standardized tests',
              'Document all academic achievements',
            ],
          },
          {
            title: 'Need-Based Financial Aid',
            content: 'Financial assistance based on demonstrated financial need.',
            tips: [
              'Complete FAFSA or institutional forms',
              'Provide accurate financial documentation',
              'Apply early as funds are often limited',
            ],
          },
        ],
        resources: [
          'Scholarship.com',
          'Fastweb',
          'University financial aid offices',
          'Government scholarship programs',
        ],
        tags: ['Funding', 'Financial Aid', 'Applications'],
        readTime: '15 min',
      },
      {
        title: 'Student Visa Application Process',
        category: 'Visa',
        description: 'Step-by-step guide for obtaining student visas',
        overview: 'Navigate the complex student visa application process with this comprehensive guide.',
        sections: [
          {
            title: 'Before You Apply',
            content: 'Essential preparation steps before starting your visa application.',
            tips: [
              'Secure admission to a recognized institution',
              'Gather all required documents in advance',
              'Check processing times and apply early',
            ],
          },
          {
            title: 'Required Documentation',
            content: 'Common documents needed for student visa applications.',
            tips: [
              'Valid passport with sufficient validity',
              'Letter of acceptance from educational institution',
              'Proof of financial support',
              'Health insurance documentation',
            ],
          },
        ],
        resources: [
          'Embassy and consulate websites',
          'Official government immigration portals',
          'University international student services',
          'Immigration lawyers and consultants',
        ],
        tags: ['Immigration', 'Legal', 'Documentation'],
        readTime: '20 min',
      },
      {
        title: 'Finding Student Housing',
        category: 'Housing',
        description: 'Complete guide to finding and securing accommodation',
        overview: 'Learn about different housing options and how to secure safe, affordable accommodation.',
        sections: [
          {
            title: 'On-Campus Housing',
            content: 'University-provided accommodation options.',
            tips: [
              'Apply early as on-campus housing is often limited',
              'Research different dorm types and amenities',
              'Consider meal plan options',
            ],
          },
          {
            title: 'Off-Campus Housing',
            content: 'Private housing options near your university.',
            tips: [
              'Start searching 2-3 months before arrival',
              'Use reputable housing websites and platforms',
              'Consider proximity to campus and public transportation',
            ],
          },
        ],
        resources: [
          'University housing offices',
          'Student housing websites',
          'Local real estate platforms',
          'Student Facebook groups and forums',
        ],
        tags: ['Accommodation', 'Living', 'Housing'],
        readTime: '12 min',
      },
      {
        title: 'Banking for International Students',
        category: 'Banking',
        description: 'Guide to opening bank accounts and managing finances',
        overview: 'Essential information for setting up banking and managing finances as an international student.',
        sections: [
          {
            title: 'Opening a Bank Account',
            content: 'Steps to open your first bank account in your host country.',
            tips: [
              'Research banks that offer student accounts',
              'Gather required identification documents',
              'Compare account fees and benefits',
              'Consider online banking options',
            ],
          },
          {
            title: 'Managing International Transfers',
            content: 'Cost-effective ways to transfer money internationally.',
            tips: [
              'Compare transfer fees and exchange rates',
              'Consider digital transfer services',
              'Set up regular transfers for tuition payments',
              'Keep records of all transactions',
            ],
          },
        ],
        resources: [
          'Major banks with student programs',
          'Online money transfer services',
          'Financial literacy resources',
          'University financial aid counselors',
        ],
        tags: ['Finance', 'Banking', 'Money Management'],
        readTime: '18 min',
      },
      {
        title: 'Language Learning Resources',
        category: 'Language',
        description: 'Tools and strategies for improving language skills',
        overview: 'Comprehensive resources for developing language skills needed for academic success.',
        sections: [
          {
            title: 'Academic English/Language Skills',
            content: 'Developing language skills for academic success.',
            tips: [
              'Enroll in language support courses',
              'Practice academic writing regularly',
              'Join conversation groups and language exchanges',
              'Utilize writing centers and tutoring services',
            ],
          },
          {
            title: 'Language Learning Apps and Tools',
            content: 'Digital resources for language improvement.',
            tips: [
              'Use apps like Duolingo, Babbel, or Rosetta Stone',
              'Watch movies and TV shows with subtitles',
              'Listen to podcasts in your target language',
              'Read newspapers and academic articles',
            ],
          },
        ],
        resources: [
          'University language centers',
          'Language learning apps and websites',
          'Local community language programs',
          'Online tutoring platforms',
        ],
        tags: ['Language', 'Learning', 'Communication'],
        readTime: '14 min',
      },
    ];

    const createdResources = await resourcesCollection.insertMany(resources);
    console.log(`✓ Created ${createdResources.insertedCount} resources`);

    console.log('\n✅ Database seeded successfully!');
    console.log('\nTest User Credentials:');
    console.log('Email: maria@example.com');
    console.log('Password: Password123!');
    console.log('\nYou can use these credentials to login to the application.');

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    process.exit(1);
  }
}

seedDatabase();
