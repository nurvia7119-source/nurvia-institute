import { Award, CheckCircle2, Clock, UserCheck, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { type FormEvent, useState } from 'react';
import type { User } from 'firebase/auth';
import { COVER_IMAGES } from '../data/catalogDefaults';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { type Course, type Enrollment, SCHEMA_LIMITS } from '../types';

interface CourseModalProps {
  course: Course;
  isLiveInCloud: boolean;
  user: User | null;
  existingEnrollment?: Enrollment;
  onClose: () => void;
  onSignIn: () => void;
  onRegistered: (enrollment: Enrollment) => void;
  onGoToLearning: () => void;
}

export function CourseModal({
  course,
  isLiveInCloud,
  user,
  existingEnrollment,
  onClose,
  onSignIn,
  onRegistered,
  onGoToLearning,
}: CourseModalProps) {
  const [studentName, setStudentName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [qualification, setQualification] = useState('');
  const [organization, setOrganization] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [success, setSuccess] = useState(false);

  const cover = COVER_IMAGES[course.coverKey] || COVER_IMAGES.management_hr;

  const handleEnroll = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }

    setErrorMsg('');

    const cleanName = studentName.trim();
    const cleanPhone = phone.trim();
    const cleanQual = qualification.trim();
    const cleanOrg = organization.trim();
    const cleanEmail = (user.email || '').trim();

    if (!isLiveInCloud) {
      setErrorMsg(
        'Enrollment opens once the institute administrator publishes this course catalog to the live database.'
      );
      return;
    }

    if (cleanName.length < 2 || cleanName.length > SCHEMA_LIMITS.studentNameMax) {
      setErrorMsg('Please enter your full name (2–100 characters).');
      return;
    }
    if (cleanPhone.length < 5 || cleanPhone.length > SCHEMA_LIMITS.phoneMax) {
      setErrorMsg('Please enter a valid contact phone or WhatsApp number.');
      return;
    }
    if (cleanQual.length < 2 || cleanQual.length > SCHEMA_LIMITS.qualificationMax) {
      setErrorMsg('Please provide your current education or role.');
      return;
    }
    if (cleanOrg.length > SCHEMA_LIMITS.organizationMax) {
      setErrorMsg('Organization name must be 120 characters or fewer.');
      return;
    }
    if (!cleanEmail) {
      setErrorMsg('Your signed-in account must have a verified email address.');
      return;
    }

    const enrollmentId = `${user.uid}_${course.id}`.slice(0, SCHEMA_LIMITS.enrollmentIdMax);
    const instructorName = (course.instructorName || '').trim().slice(0, SCHEMA_LIMITS.instructorNameMax);
    const payload = {
      id: enrollmentId,
      courseId: course.id,
      courseCode: course.code.slice(0, SCHEMA_LIMITS.codeMax),
      courseTitle: course.title.slice(0, SCHEMA_LIMITS.titleMax),
      category: course.category,
      ...(instructorName ? { instructorName } : {}),
      studentId: user.uid,
      studentName: cleanName,
      studentEmail: cleanEmail,
      phone: cleanPhone,
      qualification: cleanQual,
      ...(cleanOrg ? { organization: cleanOrg } : {}),
      status: 'registered' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    setSubmitting(true);
    try {
      await setDoc(doc(db, 'enrollments', enrollmentId), payload);
      setSuccess(true);
      onRegistered({
        id: enrollmentId,
        courseId: course.id,
        courseCode: payload.courseCode,
        courseTitle: payload.courseTitle,
        category: payload.category,
        ...(instructorName ? { instructorName } : {}),
        studentId: user.uid,
        studentName: cleanName,
        studentEmail: cleanEmail,
        phone: cleanPhone,
        qualification: cleanQual,
        ...(cleanOrg ? { organization: cleanOrg } : {}),
        status: 'registered',
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, `enrollments/${enrollmentId}`);
      } catch {
        setErrorMsg('Could not submit registration. Please verify your email and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1F1629]/60 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative bg-[#FAF8F5] border border-[#E6DFD5] w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-xl my-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close course details"
          className="sticky top-4 float-right mr-4 z-10 inline-flex items-center justify-center w-9 h-9 bg-white/95 border border-[#E6DFD5] text-[#1F1629] hover:border-[#3B0A59] hover:text-[#3B0A59] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Course Banner */}
        <div className="relative h-56 sm:h-64 bg-[#28063D] overflow-hidden -mt-9">
          <img
            src={cover.src}
            alt={cover.alt}
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1F1629]/90 via-[#1F1629]/45 to-transparent" />
          <div className="absolute bottom-6 left-6 right-14 text-white">
            <p className="text-xs text-[#E8D08B] font-medium mb-2">
              {course.code}
              <span aria-hidden="true"> · </span>
              {course.category}
              <span aria-hidden="true"> · </span>
              {course.mode}
            </p>
            <h2 className="font-serif text-2xl sm:text-4xl font-semibold leading-tight text-white">
              {course.title}
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 sm:p-10">
          {/* Course Details Column */}
          <div className="lg:col-span-7 space-y-8">
            <div>
              <h3 className="font-serif text-2xl font-semibold text-[#1F1629] mb-3">
                Program Overview
              </h3>
              <p className="text-sm sm:text-[15px] text-[#3D314A] leading-relaxed">
                {course.description}
              </p>
            </div>

            <div
              className={`grid gap-4 py-5 border-y border-[#E6DFD5] ${
                course.fee && course.fee.trim()
                  ? 'grid-cols-2 sm:grid-cols-4'
                  : 'grid-cols-2 sm:grid-cols-3'
              }`}
            >
              <div>
                <p className="text-xs text-[#5F556B] mb-1">Mode</p>
                <p className="text-sm font-semibold text-[#3B0A59]">{course.mode}</p>
              </div>
              <div>
                <p className="text-xs text-[#5F556B] mb-1">Duration</p>
                <p className="text-sm font-semibold text-[#1F1629]">{course.duration}</p>
              </div>
              <div>
                <p className="text-xs text-[#5F556B] mb-1">Level</p>
                <p className="text-sm font-semibold text-[#1F1629]">{course.level}</p>
              </div>
              {course.fee && course.fee.trim() && (
                <div>
                  <p className="text-xs text-[#5F556B] mb-1">Tuition Fee</p>
                  <p className="text-sm font-semibold text-[#3B0A59] tabular-nums">{course.fee}</p>
                </div>
              )}
            </div>

            <div>
              <h3 className="font-serif text-2xl font-semibold text-[#1F1629] mb-4">
                Curriculum Modules
              </h3>
              <ol className="divide-y divide-[#E6DFD5] border-t border-b border-[#E6DFD5]">
                {course.syllabus.map((module, idx) => (
                  <li key={idx} className="py-3 flex items-baseline gap-4 text-sm text-[#1F1629]">
                    <span className="font-mono text-xs text-[#856117] tabular-nums shrink-0">
                      0{idx + 1}.
                    </span>
                    <span>{module}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Industry Instructor (shown once assigned by admin) */}
            {course.instructorName && course.instructorName.trim() && (
              <div className="bg-white border border-[#E6DFD5] p-5">
                <p className="text-xs text-[#856117] font-medium mb-1">
                  Lead Industry Instructor
                </p>
                <p className="font-serif text-xl font-semibold text-[#1F1629]">
                  {course.instructorName}
                </p>
                {(course.instructorTitle || course.instructorCompany) && (
                  <p className="text-sm text-[#5F556B]">
                    {[course.instructorTitle, course.instructorCompany].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
            )}

            <div className="flex items-start gap-3 text-sm text-[#3D314A]">
              <Award className="w-5 h-5 text-[#856117] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#1F1629]">
                  {course.certificateTitle}
                </p>
                <p className="text-xs text-[#5F556B] mt-0.5">
                  Verified digital certificate issued upon successful completion and assessment.
                </p>
              </div>
            </div>
          </div>

          {/* Registration Column */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-[#E6DFD5] p-6 space-y-5 lg:sticky lg:top-6">
              <div>
                <p className="text-xs text-[#856117] font-medium mb-1">
                  Cohort Registration
                </p>
                <h3 className="font-serif text-2xl font-semibold text-[#1F1629]">
                  Reserve Your Seat
                </h3>
                <p className="text-xs text-[#5F556B] mt-1 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {course.schedule}
                </p>
              </div>

              {existingEnrollment || success ? (
                <div className="space-y-4 pt-2 border-t border-[#E6DFD5]">
                  <div className="flex items-start gap-2.5 text-[#1F4E3D]">
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold">
                        You are registered for this course
                      </p>
                      <p className="text-xs text-[#5F556B] mt-1">
                        Status: <span className="capitalize font-medium text-[#1F1629]">{(existingEnrollment?.status || 'registered').replace('_', ' ')}</span>. Track updates and access certificates inside My Learning.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onGoToLearning}
                    className="w-full py-2.5 bg-[#3B0A59] text-white text-sm font-semibold hover:bg-[#28063D] transition-colors cursor-pointer"
                  >
                    Open My Learning
                  </button>
                </div>
              ) : !user ? (
                <div className="space-y-4 pt-3 border-t border-[#E6DFD5]">
                  <p className="text-sm text-[#5F556B] leading-relaxed">
                    Sign in with your Google account to complete your registration and receive your verified certificate upon completion.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#3B0A59] text-white text-sm font-semibold hover:bg-[#28063D] transition-colors cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" />
                    Sign In with Google to Register
                  </button>
                </div>
              ) : (
                <form onSubmit={handleEnroll} className="space-y-4 pt-2 border-t border-[#E6DFD5]">
                  <div>
                    <label className="block text-xs font-medium text-[#1F1629] mb-1">
                      Full Name (for Certificate)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.studentNameMax}
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="e.g. Ayesha Khan"
                      className="w-full px-3 py-2.5 text-sm border border-[#E6DFD5] bg-[#FAF8F5] text-[#1F1629] focus:outline-none focus:border-[#3B0A59]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1F1629] mb-1">
                      Phone / WhatsApp Number
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={SCHEMA_LIMITS.phoneMax}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+92 300 1234567"
                      className="w-full px-3 py-2.5 text-sm border border-[#E6DFD5] bg-[#FAF8F5] text-[#1F1629] focus:outline-none focus:border-[#3B0A59]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1F1629] mb-1">
                      Academic Qualification / Current Role
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.qualificationMax}
                      value={qualification}
                      onChange={(e) => setQualification(e.target.value)}
                      placeholder="e.g. Pharm-D / HR Officer"
                      className="w-full px-3 py-2.5 text-sm border border-[#E6DFD5] bg-[#FAF8F5] text-[#1F1629] focus:outline-none focus:border-[#3B0A59]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#1F1629] mb-1">
                      University or Company (Optional)
                    </label>
                    <input
                      type="text"
                      maxLength={SCHEMA_LIMITS.organizationMax}
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="e.g. Shaukat Khanum / ABC Corp"
                      className="w-full px-3 py-2.5 text-sm border border-[#E6DFD5] bg-[#FAF8F5] text-[#1F1629] focus:outline-none focus:border-[#3B0A59]"
                    />
                  </div>

                  <p className="text-[11px] text-[#5F556B]">
                    Registering as <span className="font-medium text-[#1F1629]">{user.email}</span>
                  </p>

                  {errorMsg && (
                    <p className="text-xs text-[#8F1D2C] font-medium" role="alert">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 bg-[#3B0A59] text-white text-sm font-semibold hover:bg-[#28063D] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {submitting ? 'Submitting Registration...' : 'Confirm Registration'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
