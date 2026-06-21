# Boti - School Management Platform

A comprehensive, multi-tenant school management platform with a web admin portal and mobile app for parents and students.

## 📋 Project Structure

```
boti/
├── docs/                 # Complete specification & documentation
├── backend/              # Node.js/Fastify API server
│   ├── src/              # JavaScript source files
│   ├── prisma/           # Database schema & migrations
│   └── package.json
├── frontend/             # React web admin portal
│   ├── src/              # React/JavaScript components
│   ├── public/           # Static assets
│   └── package.json
└── README.md
```

## 🚀 Quick Start

### Prerequisites

- **Node.js 18+**
- **PostgreSQL 14+**
- **npm or yarn**

### 1. Clone & Install Dependencies

```bash
# Clone repository
git clone <repo-url>
cd boti

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Setup Environment Variables

**Backend** (`.env`):
```bash
cd backend
cp .env.example .env
# Edit .env with your PostgreSQL connection string and JWT secret
```

**Frontend** (`.env.local`):
```bash
cd ../frontend
cp .env.example .env.local
```

### 3. Setup Database

```bash
cd backend

# Generate Prisma client
npm run prisma:generate

# Run migrations
npm run prisma:migrate

# (Optional) Open Prisma Studio
npm run prisma:studio
```

### 4. Start Development Servers

**Backend** (Terminal 1):
```bash
cd backend
npm run dev
# Runs on http://localhost:3000
```

**Frontend** (Terminal 2):
```bash
cd frontend
npm run dev
# Runs on http://localhost:3001
```

## 🏗️ Architecture

### Backend (Fastify + Prisma + PostgreSQL)

- **Framework**: Fastify (lightweight, fast Node.js web framework)
- **ORM**: Prisma (modern database ORM)
- **Database**: PostgreSQL (relational database)
- **Authentication**: JWT
- **Security**: Helmet, CORS, Rate limiting

Key Features:
- RESTful API
- Multi-tenant support (by school)
- Role-based access control (RBAC)
- Comprehensive audit logging
- Database migrations

### Frontend (React + Vite + Tailwind CSS)

- **Framework**: React 18
- **Build Tool**: Vite (fast dev server & build)
- **Styling**: Tailwind CSS + shadcn/ui (ready to integrate)
- **State Management**: Zustand
- **Data Fetching**: @tanstack/react-query
- **Form Handling**: react-hook-form + Zod
- **Tables**: @tanstack/react-table
- **Routing**: React Router v6
- **Charts**: Recharts
- **Date Utils**: date-fns

## 📚 Documentation

All specification documents are in the `docs/` folder:

- **cahier_des_charges_Boti.md** - Complete functional & technical spec
- **modules_deep_dive_Boti.md** - Detailed module workflows
- **utilisateurs_roles_Boti.md** - User roles & permissions
- **schema_Boti.md** - Data model & entity relationships
- **platform_resume_and_clone_guide.md** - Architecture overview

## 🔑 Key Concepts

### Multi-Tenancy
- Each school is a separate tenant accessed via `/p/{school-slug}/`
- Data is strictly isolated per school

### Scoping
- All data is scoped by **school + academic year**
- Example: Student enrollments, grades, finance records

### Two Platforms
- **Web Portal**: For school staff (admin, teachers, secretariat, finance, transport)
- **Mobile App**: For parents & students (view child's info, send messages, pay fees)

### Validation Pattern (Reused)
- Teacher creates → Admin validates → Parent views
- Applied to: homework, resources, albums, evaluations

### Dashboard Queues
- Work surfaced as task queues with counters
- Example: "Messages non répondus (5)", "Devoirs à valider (12)"

## 🗄️ Database Schema

Main entities:
- **School** - School identity (multi-tenant)
- **AcademicYear** - Academic year/promotion (2025/2026)
- **Level** - Level/grade (CP, CE1, etc.)
- **Class** - Actual classroom (CP RED, CE1 BLUE)
- **Student** - Student record
- **Enrollment** - Student → Class → Year relationship
- **User** - System user (staff/parent accounts)
- **Evaluation/Grade** - Academic records
- **Attendance** - Daily attendance tracking
- **ChatThread/Message** - Parent-school communication
- **Task** - Internal tasks for staff

See `backend/prisma/schema.prisma` for complete schema.

## 🛠️ Available Scripts

### Backend

```bash
npm run dev              # Start dev server with auto-reload
npm run build            # Build with Vite
npm run start            # Start production server
npm run prisma:generate  # Generate Prisma client
npm run prisma:migrate   # Run database migrations
npm run prisma:studio    # Open Prisma Studio (GUI)
npm run lint             # Run ESLint
npm run format           # Format code with Prettier
npm run type-check       # Type check without emitting
```

### Frontend

```bash
npm run dev              # Start Vite dev server
npm run build            # Build for production
npm run preview          # Preview production build
npm run lint             # Run ESLint
npm run format           # Format code with Prettier
npm run type-check       # Type check without emitting
```

## 📦 Dependencies

### Backend
- **fastify** - Web framework
- **@prisma/client** - Database ORM
- **@fastify/jwt** - JWT authentication
- **@fastify/cors** - CORS handling
- **@fastify/helmet** - Security headers
- **zod** - Schema validation
- **bcryptjs** - Password hashing

### Frontend
- **react** - UI library
- **react-router** - Client routing
- **@tanstack/react-query** - Server state management
- **@tanstack/react-table** - Table component
- **react-hook-form** - Form state management
- **zod** - Schema validation
- **zustand** - Client state management
- **tailwindcss** - Utility-first CSS
- **recharts** - React charts library
- **date-fns** - Date utilities

## 🔐 Security

- JWT-based authentication
- Password hashing with bcryptjs
- CORS protection
- Helmet for HTTP headers
- Rate limiting (ready to configure)
- Database query parameterization (via Prisma)
- RBAC (Role-Based Access Control)

## 📝 Conventions

### File Structure
- `src/` - Source code
- `dist/` - Compiled/built code
- `prisma/` - Database schema & migrations (backend)
- `public/` - Static assets (frontend)

### Naming
- **PascalCase** for React components
- **camelCase** for functions & variables
- **CONSTANT_CASE** for environment variables
- **snake_case** for database tables

### Code Style
- **2 spaces** indentation
- **Prettier** for formatting
- **ESLint** for linting
- **ESLint & Prettier** for code quality and formatting

## 🚀 Deployment

### Backend
```bash
# Build
npm run build

# Start
npm run start
```

### Frontend
```bash
# Build
npm run build

# Output: dist/ folder ready for hosting (Vercel, Netlify, etc.)
```

Environment variables must be set in deployment platform.

## 📞 Support

For detailed module specifications, see the `docs/` folder.

## 📄 License

MIT
