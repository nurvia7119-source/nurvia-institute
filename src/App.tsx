import { ArrowRight, Award, BookOpen, Search, ShieldCheck, Users } from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { CertificateVerifier } from './components/CertificateVerifier';
import { CourseModal } from './components/CourseModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { StudentPortal } from './components/StudentPortal';
import {
  CERTIFICATE_PREVIEW_IMAGE,
  COVER_IMAGES,
  NURVIA_LOGO_SRC,
  OFFICIAL_CATALOG_SEEDS,
} from './data/catalogDefaults';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  ADMIN_EMAIL,
  type AppView,
  type Certificate,
  type Course,
  COURSE_CATEGORIES,
  type Enrollment,
} from './types';

function NurviaApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeView, setActiveView] = useState<AppView>('home');

  const [cloudCourses, setCloudCourses] = useState<Course[]>([]);
  const [coursesLoaded, setCoursesLoaded] = useState(false);
  const [myEnrollments, setMyEnrollments] = useState<Enrollment[]>([]);
  const [myCertificates, setMyCertificates] = useState<Certificate[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCourse, setActiveCourse] = useState<Course | null>(null);
  const [authNotice, setAuthNotice] = useState('');

  // Public display catalog: shows live Firestore courses once uploaded/seeded,
  // or falls back to the 10 official Nurvia preview programs before initial publish.
  const displayCourses: Course[] = useMemo(() => {
    if (cloudCourses.length > 0) {
      return isAdmin ? cloudCourses : cloudCourses.filter((c) => c.published);
    }
    return OFFICIAL_CATALOG_SEEDS.map((seed) => ({
      ...seed,
      createdBy: 'nurvia-institute',
    }));
  }, [cloudCourses, isAdmin]);

  const isCatalogLive = cloudCourses.length > 0;

  const loadCourses = useCallback(async () => {
    try {
      // Query published courses publicly (or all when admin checks admin portal)
      const q = isAdmin
        ? query(collection(db, 'courses'), limit(100))
        : query(collection(db, 'courses'), where('published', '==', true), limit(100));
      const snap = await getDocs(q);
      const list = snap.docs
        .map((d) => d.data() as Course)
        .sort((a, b) => a.code.localeCompare(b.code));
      setCloudCourses(list);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'courses');
      } catch {
        // Keep preview catalog visible gracefully if Firestore rules/network fail
      }
    } finally {
      setCoursesLoaded(true);
    }
  }, [isAdmin]);

  const loadStudentData = useCallback(async (uid: string) => {
    try {
      const [enrSnap, certSnap] = await Promise.all([
        getDocs(
          query(collection(db, 'enrollments'), where('studentId', '==', uid), limit(50))
        ),
        getDocs(
          query(collection(db, 'certificates'), where('studentId', '==', uid), limit(50))
        ),
      ]);
      setMyEnrollments(enrSnap.docs.map((d) => d.data() as Enrollment));
      setMyCertificates(certSnap.docs.map((d) => d.data() as Certificate));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'enrollments/certificates');
      } catch {
        // handled silently on read failure
      }
    }
  }, []);

  // Auth listener & admin verification
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const emailMatches =
          currentUser.emailVerified && currentUser.email === ADMIN_EMAIL;
        let adminAllowed = emailMatches;

        if (!adminAllowed) {
          try {
            const adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
            adminAllowed = adminDoc.exists();
          } catch {
            adminAllowed = false;
          }
        }
        setIsAdmin(adminAllowed);

        // Ensure user profile exists without overwriting existing fields
        try {
          const userRef = doc(db, 'users', currentUser.uid);
          const profileSnap = await getDoc(userRef);
          if (!profileSnap.exists() && currentUser.email) {
            await setDoc(userRef, {
              uid: currentUser.uid,
              displayName: (currentUser.displayName || 'Student').slice(0, 100),
              email: currentUser.email.slice(0, 150),
              ...(currentUser.photoURL ? { photoURL: currentUser.photoURL.slice(0, 500) } : {}),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // Profile creation is best-effort on first login
        }

        await loadStudentData(currentUser.uid);
      } else {
        setIsAdmin(false);
        setMyEnrollments([]);
        setMyCertificates([]);
        if (activeView === 'my-learning') {
          setActiveView('home');
        }
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadStudentData]);

  useEffect(() => {
    if (authReady) {
      void loadCourses();
    }
  }, [authReady, isAdmin, loadCourses]);

  const handleSignIn = async (redirectToAdmin = false) => {
    setAuthNotice('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (redirectToAdmin || (cred.user.emailVerified && cred.user.email === ADMIN_EMAIL)) {
        setActiveView('admin');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthNotice('Sign-in could not be completed. Please allow popups and try again.');
      }
    }
  };

  const handleSwitchAccount = async () => {
    setAuthNotice('');
    await signOut(auth);
    await handleSignIn(true);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveView('home');
    setActiveCourse(null);
  };

  const handleNavigate = (view: AppView, sectionId?: string) => {
    setActiveView(view);
    if (view === 'home') {
      if (sectionId === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (sectionId) {
        window.setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }, 40);
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return displayCourses.filter((course) => {
      if (selectedCategory !== 'All' && course.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        course.title.toLowerCase().includes(q) ||
        course.category.toLowerCase().includes(q) ||
        (course.instructorName || '').toLowerCase().includes(q) ||
        (course.instructorCompany || '').toLowerCase().includes(q) ||
        course.code.toLowerCase().includes(q)
      );
    });
  }, [displayCourses, selectedCategory, searchQuery]);

  const featuredInstructors = useMemo(() => {
    const unique = new Map<string, Course>();
    for (const c of displayCourses) {
      const name = (c.instructorName || '').trim();
      if (name && !unique.has(name)) unique.set(name, c);
      if (unique.size >= 6) break;
    }
    return Array.from(unique.values());
  }, [displayCourses]);

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1F1629]">
      <Navbar
        user={user}
        isAdmin={isAdmin}
        authReady={authReady}
        activeView={activeView}
        onNavigate={handleNavigate}
        onSignIn={() => void handleSignIn(false)}
        onSignOut={handleSignOut}
      />

      {authNotice && (
        <div className="bg-white border-b border-[#E6DFD5] px-5 py-2.5 text-center text-xs text-[#8F1D2C]">
          {authNotice}
        </div>
      )}

      <main className="flex-1">
        {activeView === 'admin' ? (
          user && isAdmin ? (
            <AdminDashboard
              user={user}
              courses={cloudCourses}
              onCoursesChanged={loadCourses}
            />
          ) : (
            <section className="max-w-xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
              <div className="bg-white border border-[#E6DFD5] p-8 sm:p-12 text-center space-y-6">
                <img
                  src={NURVIA_LOGO_SRC}
                  alt="Nurvia Professional and Research Institute"
                  className="h-20 w-auto mx-auto object-contain mix-blend-multiply"
                  referrerPolicy="no-referrer"
                />
                <div className="space-y-2">
                  <p className="text-xs tracking-[0.16em] uppercase font-medium text-[#856117]">
                    Institute Administration
                  </p>
                  <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1629]">
                    Admin Portal Login
                  </h1>
                  <p className="text-sm text-[#4A3F57] leading-relaxed">
                    Sign in with your authorized Google account (<span className="font-medium text-[#1F1629]">{ADMIN_EMAIL}</span>) to upload courses, add fees and instructor profiles, review student registrations, and issue certificates.
                  </p>
                </div>

                {authNotice && (
                  <p className="text-xs text-[#8F1D2C] font-medium" role="alert">
                    {authNotice}
                  </p>
                )}

                {!user ? (
                  <button
                    type="button"
                    onClick={() => void handleSignIn(true)}
                    className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-6 bg-[#3B0A59] text-white text-sm font-semibold hover:bg-[#28063D] transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#E8D08B]" />
                    Sign In with Google as Admin
                  </button>
                ) : (
                  <div className="space-y-4 pt-2 border-t border-[#E6DFD5]">
                    <p className="text-xs text-[#8F1D2C] leading-relaxed">
                      You are currently signed in as <span className="font-semibold">{user.email}</span>, which does not have administrator access. Please switch to <span className="font-semibold">{ADMIN_EMAIL}</span>.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleSwitchAccount()}
                      className="w-full inline-flex items-center justify-center gap-2 py-3 px-6 bg-[#3B0A59] text-white text-sm font-semibold hover:bg-[#28063D] transition-colors cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4 text-[#E8D08B]" />
                      Switch Google Account
                    </button>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => handleNavigate('home', 'top')}
                    className="text-xs text-[#5F556B] hover:text-[#3B0A59] underline cursor-pointer"
                  >
                    Back to Home
                  </button>
                </div>
              </div>
            </section>
          )
        ) : activeView === 'my-learning' && user ? (
          <StudentPortal
            enrollments={myEnrollments}
            certificates={myCertificates}
            courses={displayCourses}
            onExploreCourses={() => handleNavigate('home', 'courses')}
            onEnrollmentUpdated={(id, status) =>
              setMyEnrollments((prev) =>
                prev.map((item) => (item.id === id ? { ...item, status } : item))
              )
            }
          />
        ) : (
          <>
            {/* HERO — Editorial Institutional Split */}
            <section className="border-b border-[#E6DFD5] bg-[#FAF8F5]">
              <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 lg:py-20">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
                  <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
                    <div className="flex items-center gap-4">
                      <img
                        src={NURVIA_LOGO_SRC}
                        alt="Nurvia Professional and Research Institute official emblem"
                        className="h-16 sm:h-20 w-auto object-contain mix-blend-multiply shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <div className="border-l border-[#D9BA6D] pl-4">
                        <p className="text-xs tracking-[0.16em] uppercase font-semibold text-[#856117]">
                          Professional &amp; Research Institute
                        </p>
                        <p className="text-xs text-[#5F556B] mt-0.5">
                          Online Certification Programs · Industry-Led Cohorts
                        </p>
                      </div>
                    </div>

                    <h1 className="font-serif text-[clamp(2.5rem,4.4vw,4rem)] font-semibold leading-[1.08] tracking-tight text-[#1F1629] max-w-2xl">
                      Advance Your Career With Industry-Led Knowledge &amp; Certification
                    </h1>

                    <p className="text-base sm:text-[17px] text-[#4A3F57] leading-relaxed max-w-xl">
                      Nurvia Professional &amp; Research Institute connects ambitious learners with practicing corporate leaders across Health Sciences, Pharmacy, Management, Artificial Intelligence, Cyber Crime Awareness, and Digital Branding.
                    </p>

                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      <button
                        type="button"
                        onClick={() => handleNavigate('home', 'courses')}
                        className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-semibold text-white bg-[#3B0A59] hover:bg-[#28063D] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Explore Courses
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNavigate('home', 'certificates')}
                        className="px-5 py-3.5 text-sm font-medium text-[#3B0A59] border border-[#E6DFD5] bg-white hover:border-[#3B0A59] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Verify a Certificate
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-5 flex">
                    <figure className="w-full flex flex-col">
                      <div className="relative flex-1 min-h-[300px] lg:min-h-[420px] overflow-hidden border border-[#E6DFD5] bg-[#EAE3D9]">
                        <img
                          src={COVER_IMAGES.management_hr.src}
                          alt="Industry professionals collaborating during a Nurvia leadership seminar"
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                      <figcaption className="text-xs italic font-serif text-[#5F556B] mt-2.5">
                        Fig. 1 — Executive cohort training guided by corporate practitioners.
                      </figcaption>
                    </figure>
                  </div>
                </div>

                {/* Full-width 4-column proof strip below hero split */}
                <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E6DFD5] bg-white mt-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E6DFD5]">
                  <div className="p-6">
                    <p className="font-serif text-3xl sm:text-4xl font-semibold text-[#3B0A59] tabular-nums">
                      {displayCourses.length}
                    </p>
                    <p className="text-xs text-[#5F556B] mt-1">
                      Online Certification Programs
                    </p>
                  </div>
                  <div className="p-6">
                    <p className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1629] tabular-nums">
                      7
                    </p>
                    <p className="text-xs text-[#5F556B] mt-1">
                      Specialized Academic Disciplines
                    </p>
                  </div>
                  <div className="p-6">
                    <p className="font-serif text-3xl sm:text-4xl font-semibold text-[#1F1629]">
                      100% Live
                    </p>
                    <p className="text-xs text-[#5F556B] mt-1">
                      Corporate Industry Instructors
                    </p>
                  </div>
                  <div className="p-6">
                    <p className="font-serif text-3xl sm:text-4xl font-semibold text-[#856117]">
                      Verified
                    </p>
                    <p className="text-xs text-[#5F556B] mt-1">
                      Completion Certificates Issued
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* COURSE CATALOG */}
            <section id="courses" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
                <div>
                  <p className="text-xs tracking-[0.14em] uppercase font-medium text-[#856117] mb-2">
                    Academic Catalog
                  </p>
                  <h2 className="font-serif text-3xl sm:text-5xl font-semibold text-[#1F1629]">
                    Online Courses &amp; Programs
                  </h2>
                </div>

                {/* Search Box */}
                <div className="relative w-full lg:w-80">
                  <Search className="w-4 h-4 text-[#5F556B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search course, topic, or instructor"
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#E6DFD5] text-[#1F1629] placeholder:text-[#8A7F94] focus:outline-none focus:border-[#3B0A59]"
                  />
                </div>
              </div>

              {/* Interactive Discipline Filter Controls */}
              <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-10 border-b border-[#E6DFD5]">
                {['All', ...COURSE_CATEGORIES].map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#3B0A59] text-white'
                          : 'bg-white border border-[#E6DFD5] text-[#5F556B] hover:border-[#3B0A59] hover:text-[#3B0A59]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* Notice for admin if courses are still in preview mode */}
              {isAdmin && coursesLoaded && !isCatalogLive && (
                <div className="mb-8 bg-white border border-[#A67C23]/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#1F1629]">
                      Preview Catalog Active
                    </p>
                    <p className="text-xs text-[#5F556B] mt-0.5">
                      Open the Admin Portal to publish all 10 official courses to your live cloud database or upload new ones.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveView('admin')}
                    className="px-5 py-2.5 text-xs font-semibold bg-[#3B0A59] text-white hover:bg-[#28063D] whitespace-nowrap cursor-pointer"
                  >
                    Open Admin Portal
                  </button>
                </div>
              )}

              {filteredCourses.length === 0 ? (
                <div className="bg-white border border-[#E6DFD5] p-12 text-center">
                  <p className="text-base text-[#5F556B] mb-4">
                    No courses matched your current filter or search.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('All');
                      setSearchQuery('');
                    }}
                    className="px-5 py-2 text-xs font-medium border border-[#3B0A59] text-[#3B0A59] hover:bg-[#3B0A59] hover:text-white cursor-pointer"
                  >
                    Clear Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                  {filteredCourses.map((course) => {
                    const cover = COVER_IMAGES[course.coverKey] || COVER_IMAGES.management_hr;
                    const isEnrolled = myEnrollments.some(
                      (e) => e.courseId === course.id && e.status !== 'cancelled'
                    );

                    return (
                      <article
                        key={course.id}
                        className="group bg-white border border-[#E6DFD5] flex flex-col overflow-hidden transition-colors hover:border-[#3B0A59]/50"
                      >
                        <button
                          type="button"
                          onClick={() => setActiveCourse(course)}
                          className="relative aspect-[4/3] overflow-hidden bg-[#EAE3D9] text-left cursor-pointer"
                        >
                          <img
                            src={cover.src}
                            alt={cover.alt}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            referrerPolicy="no-referrer"
                          />
                        </button>

                        <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                          <div className="space-y-2.5">
                            {/* Zero-pill clean unboxed metadata */}
                            <p className="text-xs text-[#5F556B]">
                              <span className="font-mono text-[#856117]">{course.code}</span>
                              <span aria-hidden="true"> · </span>
                              <span>{course.category}</span>
                              <span aria-hidden="true"> · </span>
                              <span>{course.duration}</span>
                            </p>

                            <h3 className="font-serif text-2xl font-semibold text-[#1F1629] leading-snug group-hover:text-[#3B0A59] transition-colors">
                              <button
                                type="button"
                                onClick={() => setActiveCourse(course)}
                                className="text-left cursor-pointer"
                              >
                                {course.title}
                              </button>
                            </h3>

                            <p className="text-sm text-[#4A3F57] leading-relaxed line-clamp-3">
                              {course.shortSummary}
                            </p>
                          </div>

                          <div className="space-y-4 pt-4 border-t border-[#F3EFE9]">
                            {((course.instructorName && course.instructorName.trim()) ||
                              (course.fee && course.fee.trim())) && (
                              <div className="flex items-baseline justify-between gap-3">
                                {course.instructorName && course.instructorName.trim() ? (
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-[#1F1629] truncate">
                                      {course.instructorName}
                                    </p>
                                    {course.instructorCompany && (
                                      <p className="text-[11px] text-[#5F556B] truncate">
                                        {course.instructorCompany}
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <span />
                                )}
                                {course.fee && course.fee.trim() && (
                                  <p className="text-sm font-semibold text-[#3B0A59] tabular-nums shrink-0">
                                    {course.fee}
                                  </p>
                                )}
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => setActiveCourse(course)}
                              className={`w-full py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                                isEnrolled
                                  ? 'bg-[#F3EFE9] text-[#1F4E3D] border border-[#1F4E3D]/30 hover:bg-[#EAE3D9]'
                                  : 'bg-[#3B0A59] text-white hover:bg-[#28063D]'
                              }`}
                            >
                              {isEnrolled ? 'Registered — View Details' : 'View Syllabus & Register'}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* FACULTY & METHODOLOGY */}
            <section id="faculty" className="bg-white border-y border-[#E6DFD5]">
              <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-24 space-y-16">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end border-b border-[#E6DFD5] pb-10">
                  <div className="lg:col-span-7">
                    <p className="text-xs tracking-[0.14em] uppercase font-medium text-[#856117] mb-2">
                      Practitioner-Led Faculty
                    </p>
                    <h2 className="font-serif text-3xl sm:text-5xl font-semibold text-[#1F1629]">
                      Learn Directly From Active Industry Leaders
                    </h2>
                  </div>
                  <div className="lg:col-span-5">
                    <p className="text-sm sm:text-base text-[#4A3F57] leading-relaxed">
                      Every Nurvia program is taught by working professionals from respected pharmaceutical firms, technology enterprises, healthcare systems, and corporate consultancies.
                    </p>
                  </div>
                </div>

                {/* 3 Institutional Pillars */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                  <div className="space-y-3">
                    <BookOpen className="w-5 h-5 text-[#856117]" />
                    <h3 className="font-serif text-2xl font-semibold text-[#1F1629]">
                      01. Applied Curriculum
                    </h3>
                    <p className="text-sm text-[#4A3F57] leading-relaxed">
                      Practical case studies, regulatory templates, cybersecurity exercises, and research frameworks tailored to real workplace demands.
                    </p>
                  </div>
                  <div className="space-y-3">
                    <Users className="w-5 h-5 text-[#856117]" />
                    <h3 className="font-serif text-2xl font-semibold text-[#1F1629]">
                      02. Corporate Mentorship
                    </h3>
                    <p className="text-sm text-[#4A3F57] leading-relaxed">
                      Direct live Q&amp;A sessions, portfolio feedback, mock interviews, and career guidance from department heads and lead practitioners.
                    </p>
                  </div>
                  <div className="space-y-3">
                    <Award className="w-5 h-5 text-[#856117]" />
                    <h3 className="font-serif text-2xl font-semibold text-[#1F1629]">
                      03. Verified Credentials
                    </h3>
                    <p className="text-sm text-[#4A3F57] leading-relaxed">
                      Upon cohort completion, learners receive an official Nurvia certificate carrying a unique, employer-verifiable credential ID.
                    </p>
                  </div>
                </div>

                {/* Faculty Roster Directory (only shown once instructors are added by admin) */}
                {featuredInstructors.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border-t border-[#E6DFD5]">
                    {featuredInstructors.map((course) => (
                      <div
                        key={course.instructorName}
                        className="py-6 pr-6 border-b border-[#E6DFD5] space-y-1"
                      >
                        <p className="font-serif text-xl font-semibold text-[#1F1629]">
                          {course.instructorName}
                        </p>
                        {course.instructorTitle && (
                          <p className="text-xs font-medium text-[#3B0A59]">
                            {course.instructorTitle}
                          </p>
                        )}
                        <p className="text-xs text-[#5F556B]">
                          {course.instructorCompany ? `${course.instructorCompany} · ` : ''}
                          {course.category}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="border-t border-[#E6DFD5] pt-8">
                    <p className="text-sm text-[#5F556B]">
                      Instructor profiles and cohort fee schedules are announced directly by the institute upon publishing each batch.
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* CERTIFICATES & VERIFICATION */}
            <section id="certificates" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                <div className="lg:col-span-6 space-y-6">
                  <p className="text-xs tracking-[0.14em] uppercase font-medium text-[#856117]">
                    Official Credential Registry
                  </p>
                  <h2 className="font-serif text-3xl sm:text-5xl font-semibold text-[#1F1629]">
                    Completion Certificates Recognized &amp; Verifiable
                  </h2>
                  <p className="text-sm sm:text-base text-[#4A3F57] leading-relaxed">
                    Every student who finishes a Nurvia course earns an archival completion certificate signed by their industry instructor and the academic board. Employers and universities can authenticate any credential below using its unique Certificate ID.
                  </p>
                  <CertificateVerifier />
                </div>

                <div className="lg:col-span-6">
                  <figure>
                    <div className="border border-[#E6DFD5] bg-[#EAE3D9] overflow-hidden shadow-sm">
                      <img
                        src={CERTIFICATE_PREVIEW_IMAGE}
                        alt="Archival ivory cotton Nurvia certificate frame with gold and plum geometric filigree"
                        className="w-full h-auto object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <figcaption className="text-xs italic font-serif text-[#5F556B] mt-2.5">
                      Official Nurvia certificate parchment featuring antique gold and plum seal filigree.
                    </figcaption>
                  </figure>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* INSTITUTIONAL FOOTER */}
      <footer className="bg-[#1F1629] text-[#EAE3D9] border-t border-[#3B0A59] no-print">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="bg-[#FAF4EF] p-1.5 rounded-sm inline-flex">
                <img
                  src={NURVIA_LOGO_SRC}
                  alt="Nurvia Professional and Research Institute"
                  className="h-10 w-10 object-cover object-[60%_28%]"
                  referrerPolicy="no-referrer"
                />
              </div>
              <span className="font-serif text-2xl font-semibold text-white">
                Nurvia Institute
              </span>
            </div>
            <p className="text-sm text-[#CFC5DA] leading-relaxed max-w-sm">
              Nurvia Professional &amp; Research Institute delivers accredited-standard online training led by practicing professionals with verified completion certificates.
            </p>
          </div>

          <div className="md:col-span-3 space-y-3 text-sm">
            <p className="text-xs tracking-widest uppercase text-[#D9BA6D] font-medium">
              Programs
            </p>
            <ul className="space-y-2 text-[#CFC5DA]">
              <li>Health Sciences &amp; OHS</li>
              <li>Pharmacy &amp; Regulatory Affairs</li>
              <li>Management &amp; HRM</li>
              <li>AI &amp; Cyber Crime Awareness</li>
              <li>Digital Branding &amp; Career</li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3 text-sm">
            <p className="text-xs tracking-widest uppercase text-[#D9BA6D] font-medium">
              Admissions &amp; Administration
            </p>
            <p className="text-[#CFC5DA]">
              Inquiries: <a href={`mailto:${ADMIN_EMAIL}`} className="underline hover:text-white">{ADMIN_EMAIL}</a>
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#D9BA6D] text-[#1F1629] hover:bg-[#E7CC88] transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                {user && isAdmin ? 'Open Admin Portal' : 'Admin Portal Login'}
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-[#322442]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#A89BB7]">
            <p>© {new Date().getFullYear()} Nurvia Professional &amp; Research Institute. All rights reserved.</p>
            <p>Online Education · Verified Credentials</p>
          </div>
        </div>
      </footer>

      {/* Active Course Detail & Registration Modal */}
      {activeCourse && (
        <CourseModal
          course={activeCourse}
          isLiveInCloud={isCatalogLive}
          user={user}
          existingEnrollment={myEnrollments.find(
            (e) => e.courseId === activeCourse.id && e.status !== 'cancelled'
          )}
          onClose={() => setActiveCourse(null)}
          onSignIn={() => void handleSignIn(false)}
          onRegistered={(enrollment) =>
            setMyEnrollments((prev) => [enrollment, ...prev.filter((i) => i.id !== enrollment.id)])
          }
          onGoToLearning={() => {
            setActiveCourse(null);
            handleNavigate('my-learning');
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NurviaApp />
    </ErrorBoundary>
  );
}
