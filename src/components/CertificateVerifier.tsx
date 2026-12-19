import { Search } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { type FormEvent, useState } from 'react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { type Certificate, SCHEMA_LIMITS } from '../types';
import { CertificateCard } from './CertificateCard';

export function CertificateVerifier() {
  const [certId, setCertId] = useState('');
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [result, setResult] = useState<Certificate | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = certId.trim().toUpperCase();
    setErrorMsg('');
    setSearched(false);
    setResult(null);

    if (
      cleaned.length < 5 ||
      cleaned.length > SCHEMA_LIMITS.certIdMax ||
      !SCHEMA_LIMITS.certIdPattern.test(cleaned)
    ) {
      setErrorMsg('Enter a valid Certificate ID using letters, numbers, and hyphens (e.g., NPRI-2026-1042).');
      return;
    }

    setLoading(true);
    try {
      const snap = await getDoc(doc(db, 'certificates', cleaned));
      setSearched(true);
      if (snap.exists()) {
        setResult(snap.data() as Certificate);
      } else {
        setResult(null);
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.GET, `certificates/${cleaned}`);
      } catch {
        setErrorMsg('Unable to verify right now. Please try again in a moment.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleVerify}
        className="flex flex-col sm:flex-row gap-3 max-w-xl"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5F556B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={certId}
            onChange={(e) => setCertId(e.target.value)}
            placeholder="Enter Certificate ID (e.g. NPRI-2026-1042)"
            maxLength={SCHEMA_LIMITS.certIdMax}
            className="w-full pl-10 pr-4 py-3 text-sm font-mono bg-white border border-[#E6DFD5] text-[#1F1629] placeholder:text-[#8A7F94] focus:outline-none focus:border-[#3B0A59]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 text-sm font-semibold bg-[#3B0A59] text-white hover:bg-[#28063D] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
        >
          {loading ? 'Verifying...' : 'Verify Credential'}
        </button>
      </form>

      {errorMsg && (
        <p className="text-sm text-[#8F1D2C] font-medium" role="alert">
          {errorMsg}
        </p>
      )}

      {searched && !result && !errorMsg && (
        <div className="bg-white border border-[#E6DFD5] p-6 max-w-xl">
          <p className="text-sm font-semibold text-[#1F1629] mb-1">
            No matching certificate found
          </p>
          <p className="text-sm text-[#5F556B]">
            Please double-check the credential code printed at the bottom of your Nurvia certificate and try again.
          </p>
        </div>
      )}

      {result && (
        <div className="pt-4">
          <CertificateCard
            certificate={result}
            onClose={() => {
              setResult(null);
              setSearched(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
