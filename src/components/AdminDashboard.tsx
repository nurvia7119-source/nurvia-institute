import {
  Award,
  BookOpen,
  CloudUpload,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { COVER_IMAGES, OFFICIAL_CATALOG_SEEDS } from '../data/catalogDefaults';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  type Certificate,
  type Course,
  COURSE_CATEGORIES,
  COURSE_LEVELS,
  COURSE_MODES,
  type CourseCategory,
  type CourseLevel,
  type CourseMode,
  COVER_KEYS,
  type CoverKey,
  type Enrollment,
  ENROLLMENT_STATUSES,
  type EnrollmentStatus,
  SCHEMA_LIMITS,
} from '../types';
import { CertificateCard } from './CertificateCard';

interface AdminDashboardProps {
  user: User;
  courses: Course[];
  onCoursesChanged: () => Promise<void>;
}

type AdminTab = 'courses' | 'enrollments' | 'certificates';

interface CourseFormState {
  id: string;
  code: string;
  title: string;
  category: CourseCategory;
  shortSummary: string;
  description: string;
  instructorName: string;
  instructorTitle: string;
  instructorCompany: string;
  duration: string;
  level: CourseLevel;
  mode: CourseMode;
  schedule: string;
  fee: string;
  certificateTitle: string;
  syllabusText: string;
  coverKey: CoverKey;
  courseLink: string;
  published: boolean;
  featured: boolean;
}

const EMPTY_FORM: CourseFormState = {
  id: '',
  code: '',
  title: '',
  category: 'Management',
  shortSummary: '',
  description: '',
  instructorName: '',
  instructorTitle: '',
  instructorCompany: '',
  duration: '6 Weeks',
  level: 'All Levels',
  mode: 'Live Online',
  schedule: 'Schedule shared upon cohort announcement',
  fee: '',
  certificateTitle: '',
  syllabusText: '',
  coverKey: 'management_hr',
  courseLink: '',
  published: true,
  featured: false,
};

function slugifyId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function generateCertId(): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `NPRI-${year}-${rand}`;
}

export function AdminDashboard({
  user,
  courses,
  onCoursesChanged,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('courses');
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loadingAdminData, setLoadingAdminData] = useState(true);
  const [filterCourseId, setFilterCourseId] = useState<string>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [form, setForm] = useState<CourseFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);

  const loadAdminRecords = useCallback(async () => {
    setLoadingAdminData(true);
    try {
      const [enrSnap, certSnap] = await Promise.all([
        getDocs(query(collection(db, 'enrollments'), orderBy('createdAt', 'desc'), limit(200))),
        getDocs(query(collection(db, 'certificates'), orderBy('createdAt', 'desc'), limit(200))),
      ]);
      setEnrollments(enrSnap.docs.map((d) => d.data() as Enrollment));
      setCertificates(certSnap.docs.map((d) => d.data() as Certificate));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'enrollments/certificates');
      } catch {
        setErrorMessage('Could not load student registrations or certificates.');
      }
    } finally {
      setLoadingAdminData(false);
    }
  }, []);

  useEffect(() => {
    void loadAdminRecords();
  }, [loadAdminRecords]);

  const openCreateForm = () => {
    setEditingCourse(null);
    setForm(EMPTY_FORM);
    setErrorMessage('');
    setFormOpen(true);
  };

  const openEditForm = (course: Course) => {
    setEditingCourse(course);
    setForm({
      id: course.id,
      code: course.code,
      title: course.title,
      category: course.category,
      shortSummary: course.shortSummary,
      description: course.description,
      instructorName: course.instructorName || '',
      instructorTitle: course.instructorTitle || '',
      instructorCompany: course.instructorCompany || '',
      duration: course.duration,
      level: course.level,
      mode: course.mode,
      schedule: course.schedule,
      fee: course.fee || '',
      certificateTitle: course.certificateTitle,
      syllabusText: (course.syllabus || []).join('\n'),
      coverKey: course.coverKey,
      courseLink: course.courseLink || '',
      published: course.published,
      featured: course.featured,
    });
    setErrorMessage('');
    setFormOpen(true);
  };

  const handleSeedOfficialCourses = async () => {
    setErrorMessage('');
    setStatusMessage('');
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      for (const seed of OFFICIAL_CATALOG_SEEDS) {
        const ref = doc(db, 'courses', seed.id);
        batch.set(ref, {
          ...seed,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await onCoursesChanged();
      setStatusMessage('All 10 official Nurvia courses have been published to your live catalog.');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'courses/batch_seed');
      } catch {
        setErrorMessage('Failed to publish starter catalog. Confirm you are signed in as admin.');
      }
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveCourse = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    const title = form.title.trim();
    const code = form.code.trim().toUpperCase();
    const shortSummary = form.shortSummary.trim();
    const description = form.description.trim();
    const instructorName = form.instructorName.trim();
    const instructorTitle = form.instructorTitle.trim();
    const instructorCompany = form.instructorCompany.trim();
    const duration = form.duration.trim();
    const schedule = form.schedule.trim();
    const fee = form.fee.trim();
    const certificateTitle =
      form.certificateTitle.trim() || `Professional Certificate in ${title}`.slice(0, 160);
    const courseLink = form.courseLink.trim();
    const syllabus = form.syllabusText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, SCHEMA_LIMITS.syllabusMaxItems);

    if (title.length < 3 || title.length > SCHEMA_LIMITS.titleMax) {
      setErrorMessage('Course title must be between 3 and 140 characters.');
      return;
    }
    if (code.length < 2 || code.length > SCHEMA_LIMITS.codeMax) {
      setErrorMessage('Course code must be between 2 and 20 characters (e.g. NPRI-111).');
      return;
    }
    if (shortSummary.length < 10 || shortSummary.length > SCHEMA_LIMITS.shortSummaryMax) {
      setErrorMessage('Short summary must be 10–320 characters.');
      return;
    }
    if (description.length < 20 || description.length > SCHEMA_LIMITS.descriptionMax) {
      setErrorMessage('Full description must be at least 20 characters.');
      return;
    }

    const courseId = editingCourse
      ? editingCourse.id
      : `${slugifyId(code)}-${slugifyId(title)}`.slice(0, 95) || `course-${Date.now()}`;

    setSaving(true);
    try {
      const courseData = {
        id: courseId,
        code,
        title,
        category: form.category,
        shortSummary,
        description,
        instructorName: instructorName.slice(0, SCHEMA_LIMITS.instructorNameMax),
        instructorTitle: instructorTitle.slice(0, SCHEMA_LIMITS.instructorTitleMax),
        instructorCompany: instructorCompany.slice(0, SCHEMA_LIMITS.instructorCompanyMax),
        duration: duration.slice(0, SCHEMA_LIMITS.durationMax),
        level: form.level,
        mode: form.mode,
        schedule: schedule.slice(0, SCHEMA_LIMITS.scheduleMax),
        fee: fee.slice(0, SCHEMA_LIMITS.feeMax),
        certificateTitle: certificateTitle.slice(0, SCHEMA_LIMITS.certificateTitleMax),
        syllabus,
        coverKey: form.coverKey,
        ...(courseLink ? { courseLink: courseLink.slice(0, SCHEMA_LIMITS.courseLinkMax) } : {}),
        published: form.published,
        featured: form.featured,
      };

      if (editingCourse) {
        await updateDoc(doc(db, 'courses', courseId), {
          ...courseData,
          createdBy: editingCourse.createdBy,
          createdAt: editingCourse.createdAt,
          updatedAt: serverTimestamp(),
        });
        setStatusMessage(`Updated "${title}".`);
      } else {
        await setDoc(doc(db, 'courses', courseId), {
          ...courseData,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setStatusMessage(`Uploaded and published "${title}".`);
      }

      setFormOpen(false);
      await onCoursesChanged();
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          editingCourse ? OperationType.UPDATE : OperationType.CREATE,
          `courses/${courseId}`
        );
      } catch {
        setErrorMessage('Could not save course. Please check all required fields.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCourse = async (course: Course) => {
    setErrorMessage('');
    setStatusMessage('');
    setBusyId(course.id);
    try {
      await deleteDoc(doc(db, 'courses', course.id));
      await onCoursesChanged();
      setStatusMessage(`Deleted "${course.title}".`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `courses/${course.id}`);
      } catch {
        setErrorMessage('Failed to delete course.');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (enrollment: Enrollment, nextStatus: EnrollmentStatus) => {
    setErrorMessage('');
    setBusyId(enrollment.id);
    try {
      await updateDoc(doc(db, 'enrollments', enrollment.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setEnrollments((prev) =>
        prev.map((item) => (item.id === enrollment.id ? { ...item, status: nextStatus } : item))
      );
      setStatusMessage(`Updated ${enrollment.studentName} to ${nextStatus.replace('_', ' ')}.`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `enrollments/${enrollment.id}`);
      } catch {
        setErrorMessage('Could not update registration status.');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleIssueCertificate = async (enrollment: Enrollment) => {
    setErrorMessage('');
    setStatusMessage('');
    setBusyId(enrollment.id);
    const matchingCourse = courses.find((c) => c.id === enrollment.courseId);
    const certId = enrollment.certificateId || generateCertId();
    const issuedDate = new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

    const certDoc = {
      id: certId,
      enrollmentId: enrollment.id,
      courseId: enrollment.courseId,
      courseTitle: (matchingCourse?.certificateTitle || enrollment.courseTitle).slice(
        0,
        SCHEMA_LIMITS.titleMax
      ),
      category: enrollment.category,
      studentId: enrollment.studentId,
      studentName: enrollment.studentName,
      instructorName: matchingCourse?.instructorName || enrollment.instructorName || '',
      instructorCompany: matchingCourse?.instructorCompany || '',
      duration: matchingCourse?.duration || '6 Weeks',
      grade: 'Distinction',
      issuedDate,
      issuedBy: user.uid,
      createdAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'certificates', certId), certDoc);
      batch.update(doc(db, 'enrollments', enrollment.id), {
        status: 'completed',
        certificateId: certId,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      setEnrollments((prev) =>
        prev.map((item) =>
          item.id === enrollment.id
            ? { ...item, status: 'completed', certificateId: certId }
            : item
        )
      );
      setCertificates((prev) => [certDoc as unknown as Certificate, ...prev]);
      setStatusMessage(`Certificate ${certId} issued to ${enrollment.studentName}.`);
      setPreviewCert(certDoc as unknown as Certificate);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `certificates/${certId}`);
      } catch {
        setErrorMessage('Could not issue certificate. Please retry.');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCertificate = async (cert: Certificate) => {
    setBusyId(cert.id);
    setErrorMessage('');
    try {
      await deleteDoc(doc(db, 'certificates', cert.id));
      setCertificates((prev) => prev.filter((c) => c.id !== cert.id));
      setStatusMessage(`Revoked certificate ${cert.id}.`);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `certificates/${cert.id}`);
      } catch {
        setErrorMessage('Could not revoke certificate.');
      }
    } finally {
      setBusyId(null);
    }
  };

  const completedCount = enrollments.filter((e) => e.status === 'completed').length;
  const filteredEnrollments =
    filterCourseId === 'all'
      ? enrollments
      : enrollments.filter((e) => e.courseId === filterCourseId);

  return (
    <section className="max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#E6DFD5] pb-8">
        <div>
          <p className="text-xs font-medium text-[#856117] mb-2">
            Institute Administration · {user.email}
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#1F1629]">
            Nurvia Admin Portal
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {courses.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedOfficialCourses}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium border border-[#A67C23] bg-white text-[#856117] hover:bg-[#FAF4E8] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <CloudUpload className="w-4 h-4" />
              {seeding ? 'Publishing...' : 'Publish 10 Official Courses'}
            </button>
          )}
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#3B0A59] text-white hover:bg-[#28063D] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Upload New Course
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {statusMessage && (
        <div className="bg-white border border-[#1F4E3D]/30 px-5 py-3 text-sm text-[#1F4E3D] flex items-center justify-between gap-4">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage('')}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
      {errorMessage && (
        <div
          className="bg-white border border-[#8F1D2C]/40 px-5 py-3 text-sm text-[#8F1D2C]"
          role="alert"
        >
          {errorMessage}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E6DFD5] bg-white divide-y lg:divide-y-0 lg:divide-x divide-[#E6DFD5]">
        <div className="p-6">
          <p className="text-xs text-[#5F556B] mb-2">Cloud Courses</p>
          <p className="font-serif text-4xl font-semibold text-[#3B0A59] tabular-nums">
            {courses.length}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#5F556B] mb-2">Registrations</p>
          <p className="font-serif text-4xl font-semibold text-[#1F1629] tabular-nums">
            {enrollments.length}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#5F556B] mb-2">Completed</p>
          <p className="font-serif text-4xl font-semibold text-[#1F4E3D] tabular-nums">
            {completedCount}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#5F556B] mb-2">Certificates Issued</p>
          <p className="font-serif text-4xl font-semibold text-[#856117] tabular-nums">
            {certificates.length}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[#E6DFD5] overflow-x-auto">
        <button
          type="button"
          onClick={() => setTab('courses')}
          className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'courses'
              ? 'border-[#3B0A59] text-[#3B0A59]'
              : 'border-transparent text-[#5F556B] hover:text-[#1F1629]'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Courses ({courses.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('enrollments')}
          className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'enrollments'
              ? 'border-[#3B0A59] text-[#3B0A59]'
              : 'border-transparent text-[#5F556B] hover:text-[#1F1629]'
          }`}
        >
          <Users className="w-4 h-4" />
          Registrations ({enrollments.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('certificates')}
          className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            tab === 'certificates'
              ? 'border-[#3B0A59] text-[#3B0A59]'
              : 'border-transparent text-[#5F556B] hover:text-[#1F1629]'
          }`}
        >
          <Award className="w-4 h-4" />
          Certificates ({certificates.length})
        </button>
      </div>

      {/* Tab 1: Courses */}
      {tab === 'courses' && (
        <div className="space-y-4">
          {courses.length === 0 ? (
            <div className="bg-white border border-[#E6DFD5] p-10 text-center space-y-4">
              <h2 className="font-serif text-3xl font-semibold text-[#1F1629]">
                Your live catalog is ready to launch
              </h2>
              <p className="text-sm text-[#5F556B] max-w-xl mx-auto leading-relaxed">
                Publish all 10 official Nurvia courses (Digital Branding, Management Skills, IT &amp; Cyber Crime, HRM, Communication, Occupational Health &amp; Safety, Recruitment, Clinical Pharmacy, AI, and Research Methodology) in one click, or upload a custom course.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeedOfficialCourses}
                  className="px-6 py-3 bg-[#3B0A59] text-white text-sm font-semibold hover:bg-[#28063D] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {seeding ? 'Publishing Catalog...' : 'Publish 10 Official Courses'}
                </button>
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="px-6 py-3 border border-[#E6DFD5] bg-[#FAF8F5] text-sm font-medium text-[#1F1629] hover:border-[#3B0A59] cursor-pointer"
                >
                  Upload Custom Course
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#E6DFD5] divide-y divide-[#E6DFD5]">
              {courses.map((course) => (
                <div
                  key={course.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <img
                      src={(COVER_IMAGES[course.coverKey] || COVER_IMAGES.management_hr).src}
                      alt={course.title}
                      className="w-20 h-14 object-cover border border-[#E6DFD5] shrink-0 hidden sm:block"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs text-[#5F556B]">
                        <span className="font-mono">{course.code}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{course.category}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-medium text-[#3B0A59]">{course.mode}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{course.published ? 'Published' : 'Draft'}</span>
                        {course.featured ? ' · Featured' : ''}
                      </p>
                      <h3 className="font-serif text-xl font-semibold text-[#1F1629] truncate">
                        {course.title}
                      </h3>
                      <p className="text-xs text-[#5F556B]">
                        {[
                          course.instructorName
                            ? course.instructorCompany
                              ? `${course.instructorName} (${course.instructorCompany})`
                              : course.instructorName
                            : 'Instructor not added yet',
                          course.fee ? course.fee : 'Fee not added yet',
                          course.duration,
                        ].join(' · ')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditForm(course)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E6DFD5] text-[#1F1629] hover:border-[#3B0A59] hover:text-[#3B0A59] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busyId === course.id}
                      onClick={() => handleDeleteCourse(course)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E6DFD5] text-[#5F556B] hover:border-[#8F1D2C] hover:text-[#8F1D2C] disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Registrations */}
      {tab === 'enrollments' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[#5F556B]">
              Update student progress or issue a verified completion certificate directly.
            </p>
            <select
              value={filterCourseId}
              onChange={(e) => setFilterCourseId(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-[#E6DFD5] text-[#1F1629] focus:outline-none focus:border-[#3B0A59]"
            >
              <option value="all">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </div>

          {loadingAdminData ? (
            <div className="bg-white border border-[#E6DFD5] p-8 text-sm text-[#5F556B]">
              Loading student registrations...
            </div>
          ) : filteredEnrollments.length === 0 ? (
            <div className="bg-white border border-[#E6DFD5] p-10 text-center text-sm text-[#5F556B]">
              No student registrations found yet.
            </div>
          ) : (
            <div className="bg-white border border-[#E6DFD5] overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="border-b border-[#E6DFD5] text-xs font-medium text-[#5F556B] bg-[#FAF8F5]">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Course</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Certificate Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6DFD5] text-sm">
                  {filteredEnrollments.map((item) => (
                    <tr key={item.id} className="align-top">
                      <td className="py-4 px-4">
                        <p className="font-semibold text-[#1F1629]">{item.studentName}</p>
                        <p className="text-xs text-[#5F556B]">
                          {item.qualification}
                          {item.organization ? ` · ${item.organization}` : ''}
                        </p>
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-medium text-[#1F1629]">{item.courseTitle}</p>
                        <p className="text-xs font-mono text-[#5F556B]">{item.courseCode}</p>
                      </td>
                      <td className="py-4 px-4 text-xs text-[#5F556B]">
                        <p>{item.studentEmail}</p>
                        <p className="tabular-nums mt-0.5">{item.phone}</p>
                      </td>
                      <td className="py-4 px-4">
                        <select
                          aria-label={`Status for ${item.studentName}`}
                          value={item.status}
                          disabled={busyId === item.id}
                          onChange={(e) =>
                            handleStatusChange(item, e.target.value as EnrollmentStatus)
                          }
                          className="px-2.5 py-1.5 text-xs bg-[#FAF8F5] border border-[#E6DFD5] text-[#1F1629] focus:outline-none focus:border-[#3B0A59]"
                        >
                          {ENROLLMENT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s.replace('_', ' ')}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-4 px-4 text-right">
                        {item.certificateId ? (
                          <button
                            type="button"
                            onClick={() => {
                              const found = certificates.find((c) => c.id === item.certificateId);
                              if (found) setPreviewCert(found);
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-[#856117] hover:underline cursor-pointer"
                          >
                            <Award className="w-3.5 h-3.5" />
                            {item.certificateId}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => handleIssueCertificate(item)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#3B0A59] text-white hover:bg-[#28063D] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                          >
                            <Award className="w-3.5 h-3.5" />
                            Issue Certificate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Certificates */}
      {tab === 'certificates' && (
        <div className="space-y-4">
          {certificates.length === 0 ? (
            <div className="bg-white border border-[#E6DFD5] p-10 text-center text-sm text-[#5F556B]">
              No certificates issued yet. Issue certificates from the Registrations tab once students complete a cohort.
            </div>
          ) : (
            <div className="bg-white border border-[#E6DFD5] divide-y divide-[#E6DFD5]">
              {certificates.map((cert) => (
                <div
                  key={cert.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-xs font-mono text-[#856117] tabular-nums">{cert.id}</p>
                    <h3 className="font-serif text-xl font-semibold text-[#1F1629]">
                      {cert.studentName}
                    </h3>
                    <p className="text-xs text-[#5F556B]">
                      {cert.courseTitle} · Issued {cert.issuedDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewCert(cert)}
                      className="px-4 py-2 text-xs font-semibold bg-[#3B0A59] text-white hover:bg-[#28063D] cursor-pointer"
                    >
                      View / Print
                    </button>
                    <button
                      type="button"
                      disabled={busyId === cert.id}
                      onClick={() => handleDeleteCertificate(cert)}
                      className="px-3.5 py-2 text-xs font-medium border border-[#E6DFD5] text-[#5F556B] hover:border-[#8F1D2C] hover:text-[#8F1D2C] cursor-pointer"
                    >
                      Revoke
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Upload / Edit Course Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1629]/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFormOpen(false);
          }}
        >
          <div className="bg-[#FAF8F5] border border-[#E6DFD5] w-full max-w-3xl max-h-[92vh] overflow-y-auto p-6 sm:p-8 my-auto shadow-xl">
            <div className="flex items-center justify-between gap-4 border-b border-[#E6DFD5] pb-4 mb-6">
              <h2 className="font-serif text-3xl font-semibold text-[#1F1629]">
                {editingCourse ? 'Edit Course' : 'Upload New Course'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="w-9 h-9 inline-flex items-center justify-center border border-[#E6DFD5] bg-white text-[#1F1629] hover:border-[#3B0A59] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCourse} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1F1629] mb-1">
                    Course Code
                  </label>
                  <input
                    required
                    maxLength={SCHEMA_LIMITS.codeMax}
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="NPRI-111"
                    className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#1F1629] mb-1">
                    Course Title
                  </label>
                  <input
                    required
                    maxLength={SCHEMA_LIMITS.titleMax}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Healthcare Data Analytics"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1F1629] mb-1">
                    Discipline / Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as CourseCategory })
                    }
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                  >
                    {COURSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1629] mb-1">
                    Cover Photography Theme
                  </label>
                  <select
                    value={form.coverKey}
                    onChange={(e) => setForm({ ...form, coverKey: e.target.value as CoverKey })}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                  >
                    {COVER_KEYS.map((key) => (
                      <option key={key} value={key}>
                        {COVER_IMAGES[key].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F1629] mb-1">
                  Short Card Summary (1–2 sentences)
                </label>
                <input
                  required
                  maxLength={SCHEMA_LIMITS.shortSummaryMax}
                  value={form.shortSummary}
                  onChange={(e) => setForm({ ...form, shortSummary: e.target.value })}
                  placeholder="Concise summary displayed on the course catalog card."
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F1629] mb-1">
                  Full Course Description
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={SCHEMA_LIMITS.descriptionMax}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Detailed overview, learning outcomes, and target audience..."
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1F1629] mb-1">
                    Instructor Name (optional)
                  </label>
                  <input
                    maxLength={SCHEMA_LIMITS.instructorNameMax}
                    value={form.instructorName}
                    onChange={(e) => setForm({ ...form, instructorName: e.target.value })}
                    placeholder="Add when assigned"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1629] mb-1">
                    Instructor Title (optional)
                  </label>
                  <input
                    maxLength={SCHEMA_LIMITS.instructorTitleMax}
                    value={form.instructorTitle}
                    onChange={(e) => setForm({ ...form, instructorTitle: e.target.value })}
                    placeholder="e.g. Senior Advisor"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1629] mb-1">
                    Company / Institution (optional)
                  </label>
                  <input
                    maxLength={SCHEMA_LIMITS.instructorCompanyMax}
                    value={form.instructorCompany}
                    onChange={(e) => setForm({ ...form, instructorCompany: e.target.value })}
                    placeholder="Organization name"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1F1629] mb-1">
                    Duration
                  </label>
                  <input
                    required
                    maxLength={SCHEMA_LIMITS.durationMax}
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    placeholder="6 Weeks"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1629] mb-1">
                    Tuition Fee (optional)
                  </label>
                  <input
                    maxLength={SCHEMA_LIMITS.feeMax}
                    value={form.fee}
                    onChange={(e) => setForm({ ...form, fee: e.target.value })}
                    placeholder="Add fee anytime"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1629] mb-1">
                    Level
                  </label>
                  <select
                    value={form.level}
                    onChange={(e) => setForm({ ...form, level: e.target.value as CourseLevel })}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                  >
                    {COURSE_LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1629] mb-1">
                    Mode
                  </label>
                  <select
                    value={form.mode}
                    onChange={(e) => setForm({ ...form, mode: e.target.value as CourseMode })}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                  >
                    {COURSE_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1F1629] mb-1">
                    Schedule
                  </label>
                  <input
                    required
                    maxLength={SCHEMA_LIMITS.scheduleMax}
                    value={form.schedule}
                    onChange={(e) => setForm({ ...form, schedule: e.target.value })}
                    placeholder="Sat & Sun · 7:00 PM PKT"
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1629] mb-1">
                    Certificate Title
                  </label>
                  <input
                    maxLength={SCHEMA_LIMITS.certificateTitleMax}
                    value={form.certificateTitle}
                    onChange={(e) => setForm({ ...form, certificateTitle: e.target.value })}
                    placeholder="Professional Certificate in..."
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F1629] mb-1">
                  Syllabus Modules (one module per line, up to 12)
                </label>
                <textarea
                  rows={4}
                  value={form.syllabusText}
                  onChange={(e) => setForm({ ...form, syllabusText: e.target.value })}
                  placeholder={'Module 1: Foundations\nModule 2: Applied Tools\nModule 3: Capstone Project'}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F1629] mb-1">
                  Online Classroom / Zoom / Materials Link (optional, visible to registered students)
                </label>
                <input
                  type="url"
                  maxLength={SCHEMA_LIMITS.courseLinkMax}
                  value={form.courseLink}
                  onChange={(e) => setForm({ ...form, courseLink: e.target.value })}
                  placeholder="https://classroom.google.com/..."
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#E6DFD5] focus:outline-none focus:border-[#3B0A59]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 text-sm text-[#1F1629] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.published}
                    onChange={(e) => setForm({ ...form, published: e.target.checked })}
                    className="accent-[#3B0A59] w-4 h-4"
                  />
                  Published (visible to students)
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-[#1F1629] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    className="accent-[#3B0A59] w-4 h-4"
                  />
                  Highlight as Featured Program
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E6DFD5]">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-5 py-2.5 text-sm font-medium border border-[#E6DFD5] bg-white text-[#1F1629] hover:border-[#3B0A59] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 text-sm font-semibold bg-[#3B0A59] text-white hover:bg-[#28063D] disabled:opacity-60 cursor-pointer"
                >
                  {saving
                    ? 'Saving...'
                    : editingCourse
                    ? 'Save Changes'
                    : 'Upload & Publish Course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Certificate Preview Modal */}
      {previewCert && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1629]/70 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewCert(null);
          }}
        >
          <div className="w-full max-w-4xl bg-[#FAF8F5] p-4 sm:p-6 border border-[#E6DFD5] max-h-[95vh] overflow-y-auto">
            <CertificateCard
              certificate={previewCert}
              onClose={() => setPreviewCert(null)}
            />
          </div>
        </div>
      )}
    </section>
  );
}
