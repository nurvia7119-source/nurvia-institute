import { Award, ExternalLink } from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useState } from 'react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Certificate, Course, Enrollment } from '../types';
import { CertificateCard } from './CertificateCard';

interface StudentPortalProps {
  enrollments: Enrollment[];
  certificates: Certificate[];
  courses: Course[];
  onExploreCourses: () => void;
  onEnrollmentUpdated: (enrollmentId: string, status: Enrollment['status']) => void;
}

const STATUS_LABEL: Record<Enrollment['status'], { text: string; className: string }> = {
  registered: { text: 'Registered', className: 'text-[#3B0A59]' },
  in_progress: { text: 'In Progress', className: 'text-[#856117]' },
  completed: { text: 'Completed', className: 'text-[#1F4E3D]' },
  cancelled: { text: 'Cancelled', className: 'text-[#7A6F85]' },
};

export function StudentPortal({
  enrollments,
  certificates,
  courses,
  onExploreCourses,
  onEnrollmentUpdated,
}: StudentPortalProps) {
  const [selectedCert, setSelectedCert] = useState<Certificate | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleCancel = async (enrollment: Enrollment) => {
    setErrorMsg('');
    setCancellingId(enrollment.id);
    try {
      await updateDoc(doc(db, 'enrollments', enrollment.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      onEnrollmentUpdated(enrollment.id, 'cancelled');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `enrollments/${enrollment.id}`);
      } catch {
        setErrorMsg('Unable to cancel registration right now. Please try again.');
      }
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-20 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6DFD5] pb-8">
        <div>
          <p className="text-xs font-medium text-[#856117] mb-2">Student Portal</p>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#1F1629]">
            My Learning &amp; Certificates
          </h1>
        </div>
        <button
          type="button"
          onClick={onExploreCourses}
          className="px-5 py-2.5 text-sm font-medium border border-[#3B0A59] text-[#3B0A59] hover:bg-[#3B0A59] hover:text-white transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          Browse More Courses
        </button>
      </div>

      {errorMsg && (
        <p className="text-sm text-[#8F1D2C] font-medium" role="alert">
          {errorMsg}
        </p>
      )}

      {/* Enrolled Courses */}
      <div className="space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-[#1F1629]">
          Course Registrations ({enrollments.length})
        </h2>

        {enrollments.length === 0 ? (
          <div className="bg-white border border-[#E6DFD5] p-10 text-center space-y-4">
            <p className="text-base text-[#5F556B]">
              You have not registered for any online courses yet.
            </p>
            <button
              type="button"
              onClick={onExploreCourses}
              className="px-6 py-2.5 bg-[#3B0A59] text-white text-sm font-semibold hover:bg-[#28063D] transition-colors cursor-pointer"
            >
              Explore Course Catalog
            </button>
          </div>
        ) : (
          <div className="bg-white border border-[#E6DFD5] divide-y divide-[#E6DFD5]">
            {enrollments.map((enrollment) => {
              const course = courses.find((c) => c.id === enrollment.courseId);
              const cert = certificates.find(
                (c) => c.id === enrollment.certificateId || c.enrollmentId === enrollment.id
              );
              const statusInfo = STATUS_LABEL[enrollment.status] || STATUS_LABEL.registered;

              return (
                <div
                  key={enrollment.id}
                  className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                >
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-xs text-[#5F556B]">
                      <span className="font-mono">{enrollment.courseCode}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{enrollment.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span className={`font-semibold ${statusInfo.className}`}>
                        {statusInfo.text}
                      </span>
                    </p>
                    <h3 className="font-serif text-2xl font-semibold text-[#1F1629] leading-snug">
                      {enrollment.courseTitle}
                    </h3>
                    {(enrollment.instructorName || course?.schedule) && (
                      <p className="text-xs text-[#5F556B]">
                        {[
                          enrollment.instructorName ? `Instructor: ${enrollment.instructorName}` : '',
                          course?.schedule || '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    {course?.courseLink && enrollment.status !== 'cancelled' && (
                      <a
                        href={course.courseLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#E6DFD5] text-[#1F1629] hover:border-[#3B0A59] hover:text-[#3B0A59] transition-colors whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open Class Link
                      </a>
                    )}

                    {cert && (
                      <button
                        type="button"
                        onClick={() => setSelectedCert(cert)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#3B0A59] text-white hover:bg-[#28063D] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Award className="w-3.5 h-3.5" />
                        View Certificate
                      </button>
                    )}

                    {enrollment.status === 'registered' && (
                      <button
                        type="button"
                        disabled={cancellingId === enrollment.id}
                        onClick={() => handleCancel(enrollment)}
                        className="px-4 py-2 text-xs font-medium text-[#5F556B] border border-[#E6DFD5] hover:border-[#8F1D2C] hover:text-[#8F1D2C] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {cancellingId === enrollment.id ? 'Cancelling...' : 'Cancel'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Earned Certificates */}
      {certificates.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-[#1F1629]">
            Earned Certificates ({certificates.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                className="bg-white border border-[#E6DFD5] p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <p className="text-xs font-mono text-[#856117] tabular-nums mb-1">
                    {cert.id}
                  </p>
                  <h3 className="font-serif text-2xl font-semibold text-[#1F1629] leading-snug mb-2">
                    {cert.courseTitle}
                  </h3>
                  <p className="text-xs text-[#5F556B]">
                    Issued {cert.issuedDate}
                    {cert.instructorName
                      ? ` · ${cert.instructorName}${cert.instructorCompany ? ` (${cert.instructorCompany})` : ''}`
                      : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCert(cert)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#3B0A59] text-white hover:bg-[#28063D] transition-colors cursor-pointer self-start"
                >
                  <Award className="w-4 h-4" />
                  Open &amp; Print Certificate
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Certificate Modal Viewer */}
      {selectedCert && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1629]/70 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedCert(null);
          }}
        >
          <div className="w-full max-w-4xl bg-[#FAF8F5] p-4 sm:p-6 border border-[#E6DFD5] max-h-[95vh] overflow-y-auto">
            <CertificateCard
              certificate={selectedCert}
              onClose={() => setSelectedCert(null)}
            />
          </div>
        </div>
      )}
    </section>
  );
}
