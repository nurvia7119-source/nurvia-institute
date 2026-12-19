import { Printer, X } from 'lucide-react';
import { NURVIA_LOGO_SRC } from '../data/catalogDefaults';
import type { Certificate } from '../types';

interface CertificateCardProps {
  certificate: Certificate;
  onClose?: () => void;
  showActions?: boolean;
}

export function CertificateCard({
  certificate,
  onClose,
  showActions = true,
}: CertificateCardProps) {
  return (
    <div className="w-full max-w-4xl mx-auto">
      {showActions && (
        <div className="flex items-center justify-between gap-4 mb-4 no-print">
          <p className="text-xs font-mono text-[#5F556B] tabular-nums">
            Credential ID: {certificate.id}
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#3B0A59] hover:bg-[#28063D] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close certificate preview"
                className="inline-flex items-center justify-center w-9 h-9 border border-[#E6DFD5] bg-white text-[#5F556B] hover:text-[#1F1629] hover:border-[#3B0A59] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Printable Official Nurvia Certificate */}
      <div
        id="printable-certificate"
        className="relative bg-[#FBF8F3] text-[#1F1629] p-5 sm:p-8 shadow-sm border border-[#D8CBB8]"
      >
        {/* Outer double institutional frame */}
        <div className="border-2 border-[#3B0A59] p-2">
          <div className="border border-[#A67C23] px-6 py-10 sm:px-14 sm:py-14 relative overflow-hidden">
            {/* Corner ornaments (crisp geometric SVG) */}
            <svg
              aria-hidden="true"
              className="w-10 h-10 text-[#A67C23] absolute top-3 left-3"
              viewBox="0 0 40 40"
              fill="none"
            >
              <path d="M2 20V2H20" stroke="currentColor" strokeWidth="1.5" />
              <path d="M6 16V6H16" stroke="#3B0A59" strokeWidth="1" />
            </svg>
            <svg
              aria-hidden="true"
              className="w-10 h-10 text-[#A67C23] absolute top-3 right-3 rotate-90"
              viewBox="0 0 40 40"
              fill="none"
            >
              <path d="M2 20V2H20" stroke="currentColor" strokeWidth="1.5" />
              <path d="M6 16V6H16" stroke="#3B0A59" strokeWidth="1" />
            </svg>
            <svg
              aria-hidden="true"
              className="w-10 h-10 text-[#A67C23] absolute bottom-3 left-3 -rotate-90"
              viewBox="0 0 40 40"
              fill="none"
            >
              <path d="M2 20V2H20" stroke="currentColor" strokeWidth="1.5" />
              <path d="M6 16V6H16" stroke="#3B0A59" strokeWidth="1" />
            </svg>
            <svg
              aria-hidden="true"
              className="w-10 h-10 text-[#A67C23] absolute bottom-3 right-3 rotate-180"
              viewBox="0 0 40 40"
              fill="none"
            >
              <path d="M2 20V2H20" stroke="currentColor" strokeWidth="1.5" />
              <path d="M6 16V6H16" stroke="#3B0A59" strokeWidth="1" />
            </svg>

            <div className="text-center max-w-2xl mx-auto">
              <img
                src={NURVIA_LOGO_SRC}
                alt="Nurvia Professional and Research Institute"
                className="h-20 sm:h-24 w-auto mx-auto mb-4 object-contain mix-blend-multiply"
                referrerPolicy="no-referrer"
              />

              <p className="text-xs tracking-[0.2em] uppercase font-medium text-[#856117] mb-3">
                Certificate of Completion
              </p>

              <p className="text-sm text-[#5F556B] mb-2">
                This is proudly presented to
              </p>

              <h2 className="font-serif text-3xl sm:text-5xl font-semibold text-[#3B0A59] border-b border-[#D9BA6D] pb-3 mb-6">
                {certificate.studentName}
              </h2>

              <p className="text-sm sm:text-base text-[#3D314A] leading-relaxed mb-3">
                for successfully completing the online professional program in
              </p>

              <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1629] mb-3">
                {certificate.courseTitle}
              </h3>

              <p className="text-xs sm:text-sm text-[#5F556B] mb-10">
                {certificate.category}
                <span aria-hidden="true"> · </span>
                Duration: {certificate.duration}
                {certificate.grade ? (
                  <>
                    <span aria-hidden="true"> · </span>
                    Standing: {certificate.grade}
                  </>
                ) : null}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-end pt-4 border-t border-[#E6DFD5]">
                <div className="text-center">
                  <p className="font-serif text-lg italic text-[#1F1629] border-b border-[#CBBBA3] pb-1 mb-1">
                    {certificate.instructorName || 'Lead Instructor'}
                  </p>
                  <p className="text-[11px] text-[#5F556B]">
                    {certificate.instructorCompany
                      ? `Lead Instructor · ${certificate.instructorCompany}`
                      : 'Course Faculty'}
                  </p>
                </div>

                <div className="flex flex-col items-center justify-center">
                  <div className="w-16 h-16 rounded-full border-2 border-[#A67C23] bg-[#3B0A59] text-[#F3E5B8] flex flex-col items-center justify-center shadow-xs">
                    <span className="font-serif text-base font-bold leading-none">N</span>
                    <span className="text-[8px] tracking-widest uppercase mt-0.5">
                      Verified
                    </span>
                  </div>
                </div>

                <div className="text-center">
                  <p className="font-serif text-lg italic text-[#1F1629] border-b border-[#CBBBA3] pb-1 mb-1">
                    Academic Board
                  </p>
                  <p className="text-[11px] text-[#5F556B]">
                    Issued {certificate.issuedDate}
                  </p>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-[11px] font-mono text-[#5F556B] tabular-nums">
                <span>Certificate ID: {certificate.id}</span>
                <span aria-hidden="true">·</span>
                <span>Nurvia Professional &amp; Research Institute</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
