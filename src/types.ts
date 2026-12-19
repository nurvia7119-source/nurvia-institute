import type { Timestamp } from 'firebase/firestore';

export const ADMIN_EMAIL = 'nurvia7119@gmail.com';

export const COURSE_CATEGORIES = [
  'Health Sciences',
  'Management',
  'Pharmacy',
  'IT & Cyber Crime',
  'Artificial Intelligence',
  'Marketing & Branding',
  'Career & Communication',
] as const;

export type CourseCategory = (typeof COURSE_CATEGORIES)[number];

export const COURSE_LEVELS = [
  'Beginner',
  'Intermediate',
  'Executive',
  'All Levels',
] as const;

export type CourseLevel = (typeof COURSE_LEVELS)[number];

export const COURSE_MODES = [
  'Live Online',
  'Self-Paced Online',
  'Hybrid Cohort',
] as const;

export type CourseMode = (typeof COURSE_MODES)[number];

export const COVER_KEYS = [
  'health_pharmacy',
  'cyber_ai',
  'management_hr',
  'digital_branding',
] as const;

export type CoverKey = (typeof COVER_KEYS)[number];

export const ENROLLMENT_STATUSES = [
  'registered',
  'in_progress',
  'completed',
  'cancelled',
] as const;

export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export const SCHEMA_LIMITS = {
  idMax: 100,
  enrollmentIdMax: 128,
  certIdMax: 60,
  codeMax: 20,
  titleMax: 140,
  shortSummaryMax: 320,
  descriptionMax: 2500,
  instructorNameMax: 100,
  instructorTitleMax: 120,
  instructorCompanyMax: 120,
  durationMax: 60,
  scheduleMax: 120,
  feeMax: 40,
  certificateTitleMax: 160,
  syllabusMaxItems: 12,
  courseLinkMax: 500,
  studentNameMax: 100,
  emailMax: 150,
  phoneMax: 30,
  qualificationMax: 120,
  organizationMax: 120,
  gradeMax: 40,
  issuedDateMax: 30,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  certIdPattern: /^[A-Z0-9-]+$/,
} as const;

export interface Course {
  id: string;
  code: string;
  title: string;
  category: CourseCategory;
  shortSummary: string;
  description: string;
  instructorName?: string;
  instructorTitle?: string;
  instructorCompany?: string;
  duration: string;
  level: CourseLevel;
  mode: CourseMode;
  schedule: string;
  fee?: string;
  certificateTitle: string;
  syllabus: string[];
  coverKey: CoverKey;
  courseLink?: string;
  published: boolean;
  featured: boolean;
  createdBy: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Enrollment {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  category: string;
  instructorName?: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  phone: string;
  qualification: string;
  organization?: string;
  status: EnrollmentStatus;
  certificateId?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Certificate {
  id: string;
  enrollmentId: string;
  courseId: string;
  courseTitle: string;
  category: string;
  studentId: string;
  studentName: string;
  instructorName?: string;
  instructorCompany?: string;
  duration: string;
  grade?: string;
  issuedDate: string;
  issuedBy: string;
  createdAt?: Timestamp | string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  phone?: string;
  organization?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type AppView = 'home' | 'my-learning' | 'admin';
