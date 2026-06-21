// Example API Route Structure for Fastify Backend
// This is a template showing how to organize routes in the Boti API

// ============================================================================
// AUTH ROUTES - /api/v1/auth
// ============================================================================

// POST /api/v1/auth/register
// Register a new user
// Body: { email, password, firstName, lastName, role }
// Response: { user, token }

// POST /api/v1/auth/login
// Login user
// Body: { email, password }
// Response: { user, token }

// POST /api/v1/auth/logout
// Logout (requires auth)
// Response: { success: true }

// GET /api/v1/auth/me
// Get current user (requires auth)
// Response: { user }

// ============================================================================
// SCHOOLS ROUTES - /api/v1/schools
// ============================================================================

// GET /api/v1/schools
// List all schools (admin only)
// Response: { schools: [...] }

// POST /api/v1/schools
// Create a new school (admin only)
// Body: { name, address, phone, email }
// Response: { school }

// GET /api/v1/schools/:schoolId
// Get school details (requires auth)
// Response: { school }

// PATCH /api/v1/schools/:schoolId
// Update school (admin only)
// Body: { name, address, phone, email }
// Response: { school }

// ============================================================================
// STUDENTS ROUTES - /api/v1/schools/:schoolId/students
// ============================================================================

// GET /api/v1/schools/:schoolId/students
// List students (with filters: class, status, year)
// Query: ?class=id&status=active&year=2025-2026
// Response: { students: [...], total, page }

// POST /api/v1/schools/:schoolId/students
// Create a new student
// Body: { firstName, lastName, dateOfBirth, gender }
// Response: { student }

// GET /api/v1/schools/:schoolId/students/:studentId
// Get student details
// Response: { student, enrollments, grades, attendance }

// PATCH /api/v1/schools/:schoolId/students/:studentId
// Update student
// Body: { firstName, lastName, dateOfBirth, masarCode, ... }
// Response: { student }

// DELETE /api/v1/schools/:schoolId/students/:studentId
// Archive/soft delete student
// Response: { success: true }

// ============================================================================
// CLASSES ROUTES - /api/v1/schools/:schoolId/classes
// ============================================================================

// GET /api/v1/schools/:schoolId/classes
// List classes (with filters: year, level, site)
// Query: ?year=2025-2026&level=cp&site=1
// Response: { classes: [...] }

// POST /api/v1/schools/:schoolId/classes
// Create a new class
// Body: { levelId, academicYearId, section, capacity, siteId }
// Response: { class }

// GET /api/v1/schools/:schoolId/classes/:classId
// Get class details with students
// Response: { class, enrollments: [...] }

// PATCH /api/v1/schools/:schoolId/classes/:classId
// Update class
// Body: { section, capacity, siteId }
// Response: { class }

// ============================================================================
// ENROLLMENTS ROUTES - /api/v1/schools/:schoolId/enrollments
// ============================================================================

// POST /api/v1/schools/:schoolId/enrollments
// Create enrollment (student → class → year)
// Body: { studentId, classId, academicYearId, status }
// Response: { enrollment }

// GET /api/v1/schools/:schoolId/enrollments
// List enrollments (with filters)
// Query: ?student=id&class=id&year=2025-2026&status=active
// Response: { enrollments: [...] }

// PATCH /api/v1/schools/:schoolId/enrollments/:enrollmentId
// Update enrollment status
// Body: { status }
// Response: { enrollment }

// ============================================================================
// ATTENDANCE ROUTES - /api/v1/schools/:schoolId/attendance
// ============================================================================

// POST /api/v1/schools/:schoolId/attendance
// Mark attendance for a class
// Body: { classId, date, records: [{ studentId, status }] }
// Response: { attendances: [...] }

// GET /api/v1/schools/:schoolId/attendance
// Get attendance records (with filters)
// Query: ?class=id&date=2026-06-20&student=id
// Response: { records: [...] }

// GET /api/v1/schools/:schoolId/attendance/summary
// Get attendance summary (absences, trends)
// Query: ?class=id&period=month&sort=by_student
// Response: { summary: {...} }

// ============================================================================
// EVALUATIONS & GRADES ROUTES - /api/v1/schools/:schoolId/evaluations
// ============================================================================

// POST /api/v1/schools/:schoolId/evaluations
// Create evaluation (exam/test)
// Body: { classId, subjectId, type, date, maxScore }
// Response: { evaluation }

// POST /api/v1/schools/:schoolId/evaluations/:evaluationId/grades
// Add grades for evaluation
// Body: { grades: [{ studentId, score }] }
// Response: { evaluation, grades: [...] }

// GET /api/v1/schools/:schoolId/evaluations
// List evaluations (with filters)
// Query: ?class=id&subject=id&status=validated
// Response: { evaluations: [...] }

// PATCH /api/v1/schools/:schoolId/evaluations/:evaluationId
// Update evaluation status (validate/lock)
// Body: { status }
// Response: { evaluation }

// ============================================================================
// COMMUNICATION ROUTES - /api/v1/schools/:schoolId/messages
// ============================================================================

// GET /api/v1/schools/:schoolId/messages/threads
// List chat threads
// Query: ?status=open&sort=recent
// Response: { threads: [...] }

// POST /api/v1/schools/:schoolId/messages/threads
// Create or get chat thread
// Body: { studentId, parentId }
// Response: { thread }

// POST /api/v1/schools/:schoolId/messages/threads/:threadId/messages
// Send message in thread
// Body: { content, senderId }
// Response: { message }

// GET /api/v1/schools/:schoolId/messages/threads/:threadId
// Get thread with messages
// Response: { thread, messages: [...] }

// PATCH /api/v1/schools/:schoolId/messages/threads/:threadId
// Update thread status (close, archive)
// Body: { status }
// Response: { thread }

// ============================================================================
// TASKS ROUTES - /api/v1/schools/:schoolId/tasks
// ============================================================================

// POST /api/v1/schools/:schoolId/tasks
// Create a task
// Body: { title, description, userId, dueDate, priority }
// Response: { task }

// GET /api/v1/schools/:schoolId/tasks
// List tasks (with filters)
// Query: ?userId=id&status=todo&priority=high
// Response: { tasks: [...] }

// PATCH /api/v1/schools/:schoolId/tasks/:taskId
// Update task
// Body: { status, priority, dueDate }
// Response: { task }

// DELETE /api/v1/schools/:schoolId/tasks/:taskId
// Delete task
// Response: { success: true }

// ============================================================================
// ERROR HANDLING
// ============================================================================

// All endpoints should handle:
// 400 - Bad Request (validation error)
// 401 - Unauthorized (missing/invalid token)
// 403 - Forbidden (insufficient permissions)
// 404 - Not Found (resource not found)
// 500 - Server Error

// Standard error response format:
// {
//   "error": true,
//   "code": "ERROR_CODE",
//   "message": "Human-readable message",
//   "details": {...}
// }

// ============================================================================
// AUTHENTICATION
// ============================================================================

// All authenticated endpoints require:
// Header: Authorization: Bearer <JWT_TOKEN>

// Roles and their permissions:
// - admin: Full access
// - direction: Can validate, view reports
// - teacher: Can access own classes, mark attendance, enter grades
// - accountant: Can access finance module
// - encadrant: Can mark attendance, discipline
// - parent: API available on mobile only (separate endpoints)

// ============================================================================
// PAGINATION & FILTERING
// ============================================================================

// Standard pagination query params:
// ?page=1&limit=20&sort=name&order=asc

// Response includes:
// {
//   data: [...],
//   pagination: {
//     page: 1,
//     limit: 20,
//     total: 100,
//     pages: 5
//   }
// }

// ============================================================================
// DATABASE RELATIONSHIP NOTES
// ============================================================================

// Key relationships:
// - School 1→∞ AcademicYear
// - AcademicYear 1→∞ Class
// - Class 1→∞ Enrollment
// - Enrollment ∞→1 Student
// - Class 1→∞ Evaluation
// - Evaluation 1→∞ Grade
// - Student 1→∞ Grade
// - Class 1→∞ Attendance
// - Student 1→∞ Attendance
// - User 1→∞ Task
// - ChatThread 1→∞ Message

// ============================================================================
// EXAMPLE IMPLEMENTATION (Backend TypeScript)
// ============================================================================

/*
import { FastifyInstance } from 'fastify';
import { PrismaClient } from '@prisma/client';

export async function registerStudentRoutes(
  fastify: FastifyInstance,
  prisma: PrismaClient,
) {
  // List students
  fastify.get<{ Params: { schoolId: string } }>(
    '/schools/:schoolId/students',
    async (request, reply) => {
      const { schoolId } = request.params;
      const { page = 1, limit = 20, class: classId, status } = request.query as any;

      const students = await prisma.student.findMany({
        where: {
          schoolId,
          enrollments: classId ? { some: { classId } } : undefined,
        },
        skip: (page - 1) * limit,
        take: limit,
      });

      return { data: students, pagination: { page, limit } };
    }
  );

  // Create student
  fastify.post<{ Params: { schoolId: string } }>(
    '/schools/:schoolId/students',
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { schoolId } = request.params;
      const { firstName, lastName, dateOfBirth } = request.body as any;

      const student = await prisma.student.create({
        data: {
          schoolId,
          firstName,
          lastName,
          dateOfBirth: new Date(dateOfBirth),
        },
      });

      return { data: student };
    }
  );
}
*/
