# Nurvia Professional & Research Institute — Security Specification

## 1. Data Invariants

1. Only verified administrators (`nurvia7119@gmail.com` with `email_verified == true` or UID present in `/admins/{uid}`) may create, modify, or delete `/courses/{courseId}` and `/certificates/{certificateId}`.
2. User profiles (`/users/{userId}`) contain PII (`email`, `phone`) and may only be read by the owning user or an administrator. No self-assigned role or admin flags are permitted.
3. Enrollment records (`/enrollments/{enrollmentId}`) must reference an existing `/courses/{courseId}` document, bind `studentId == request.auth.uid` on creation, and start strictly in status `'registered'`.
4. Students may only read/list their own enrollments (`resource.data.studentId == request.auth.uid`) and may only transition their own enrollment from `'registered'` to `'cancelled'`. Only administrators may mark enrollments `'in_progress'` or `'completed'`, or attach a `certificateId`.
5. Once an enrollment reaches terminal state `'cancelled'`, non-admin users cannot reopen or modify it.
6. Completion certificates (`/certificates/{certificateId}`) contain zero PII (`email`, `phone`, `address`), allow single-document `get` by verified certificate ID for employer verification, and disallow unauthenticated `list` queries.
7. All document IDs match strict regex patterns (`^[a-zA-Z0-9_\-]+$` or `^[A-Z0-9\-]+$` for certificates) with bounded length.
8. All timestamps (`createdAt`, `updatedAt`) are strictly enforced against `request.time`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)

1. Unauthenticated course creation: `POST /courses/fake-1` without auth.
2. Spoofed admin email: `{ email: "nurvia7119@gmail.com", email_verified: false }` creating a course.
3. Student self-escalation: writing `{ uid, displayName, email, isAdmin: true, role: "admin" }` to `/users/{uid}`.
4. Shadow field injection on course: creating a course with extra key `{ verifiedBadge: true }`.
5. Cross-user PII read: Student B reading `/users/{studentA_uid}`.
6. Unscoped enrollment list: Student querying `/enrollments` without `where('studentId', '==', uid)`.
7. Forged student registration: Student A creating an enrollment with `studentId: studentB_uid`.
8. Orphaned enrollment: Creating an enrollment referencing non-existent `courseId: "does-not-exist"`.
9. Self-completion cheat: Student updating their own enrollment status directly to `'completed'` or setting `certificateId`.
10. Reopening cancelled enrollment: Student updating status from `'cancelled'` back to `'registered'`.
11. Poisoned certificate ID: Creating certificate with 500-char ID or invalid characters (`"../../admin"`).
12. Fake timestamp: Creating enrollment with client-supplied `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
