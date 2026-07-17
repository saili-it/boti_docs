# 🚀 Boti Platform - Complete Setup Guide

## ✅ Project Status

Your Boti School Management Platform has been fully initialized with:

- ✅ Complete folder structure (backend, frontend, docs)
- ✅ All documentation files organized in `/docs`
- ✅ Backend: Node.js + Fastify + PostgreSQL + Prisma
- ✅ Frontend: React + Vite + Tailwind CSS + shadcn/ui
- ✅ All necessary dependencies configured
- ✅ Docker compose setup for PostgreSQL
- ✅ Environment configuration files

---

## 📂 Project Structure

```
boti/
├── docs/                          # Complete specifications (12 files)
│   ├── README_DOCS.md
│   ├── cahier_des_charges_Boti.md
│   ├── communication_deep_dive_Boti.md
│   ├── fonctionnalites_descriptions_Boti.md
│   ├── fonctionnalites_modules_Boti.md
│   ├── metier_decisions.md
│   ├── modules_Boti.md
│   ├── modules_deep_dive_Boti.md
│   ├── niveaux_classes_groupes_Boti.md
│   ├── platform_resume_and_clone_guide.md
│   ├── schema_Boti.md
│   ├── schema_Boti_Admin.md
│   └── utilisateurs_roles_Boti.md
│
├── backend/                       # Fastify API Server
│   ├── src/
│   │   └── index.js              # Main app entry point
│   ├── prisma/
│   │   └── schema.prisma         # Database schema (comprehensive)
│   ├── package.json              # Dependencies
│   ├── .env.example
│   ├── .prettierrc
│   ├── .gitignore
│   └── Dockerfile
│
├── frontend/                      # React Admin Portal
│   ├── src/
│   │   ├── main.jsx              # React entry point
│   │   ├── App.jsx               # Main App component
│   │   └── index.css             # Tailwind CSS
│   ├── public/
│   ├── index.html
│   ├── package.json              # Dependencies
│   ├── vite.config.js
│   ├── tailwind.config.ts
│   ├── postcss.config.js
│   ├── .env.example
│   ├── .prettierrc
│   ├── .gitignore
│   └── Dockerfile
│
├── package.json                   # Monorepo configuration
├── docker-compose.yml             # PostgreSQL container
├── .prettierrc
├── .gitignore
└── README.md
```

---

## 🛠️ Installation Steps

### Step 1: Install Dependencies

```bash
# Install root dependencies (if any)
npm install

# Install backend dependencies
cd backend
npm install
cd ..

# Install frontend dependencies
cd frontend
npm install
cd ..
```

### Step 2: Setup Database

Option A - Using Docker (Recommended):

```bash
# Start PostgreSQL container
docker-compose up -d

# Wait for PostgreSQL to be ready (10-15 seconds)
```

Option B - Using existing PostgreSQL:

Skip docker-compose and ensure PostgreSQL is running on your machine.

### Step 3: Configure Environment Variables

**Backend Setup:**

```bash
cd backend

# Copy environment template
cp .env.example .env

# Edit .env with your settings
# Example:
# DATABASE_URL="postgresql://boti_user:boti_password@localhost:5433/boti_dev"
# JWT_SECRET="your_super_secret_jwt_key"
# PORT=3000
```

**Frontend Setup:**

```bash
cd ../frontend

# Copy environment template
cp .env.example .env.local

# No changes needed for local development (defaults work)
```

### Step 4: Initialize Database

```bash
cd backend

# Generate Prisma Client
npm run prisma:generate

# Run database migrations (creates tables)
npm run prisma:migrate

# Seed database (optional - for initial data)
# npm run prisma:seed (not yet implemented)
```

### Step 5: Start Development Servers

**Terminal 1 - Backend:**

```bash
cd backend
npm run dev

# Output: Server running at http://0.0.0.0:3000
```

**Terminal 2 - Frontend:**

```bash
cd frontend
npm run dev

# Output: Browser opens at http://localhost:3001
```

---

## 🗄️ Database Schema Overview

### Core Tables Created:

1. **schools** - School identity
2. **sites** - Building/locations within a school
3. **academic_years** - Academic year/promotion
4. **levels** - Grade levels (CP, CE1, etc.)
5. **classes** - Actual classrooms (CP RED, etc.)
6. **periods** - Academic periods (semesters/trimesters)
7. **users** - System users (staff & parents)
8. **teachers** - Teacher records
9. **parents** - Parent accounts
10. **students** - Student records
11. **enrollments** - Student→Class→Year relationship
12. **subjects** - School subjects
13. **evaluations** - Tests/exams
14. **grades** - Student grades
15. **attendances** - Daily attendance tracking
16. **chat_threads** - Parent-school communications
17. **messages** - Chat messages
18. **tasks** - Internal tasks for staff

---

## 📚 Tech Stack Details

### Backend Technologies

| Technology | Version | Purpose |
|---|---|---|
| **Node.js** | 18+ | JavaScript runtime |
| **Fastify** | ^4.25 | Web framework |

| **Prisma** | ^5.10 | Database ORM |
| **PostgreSQL** | 15+ | Relational database |
| **JWT** | ^9.1 | Authentication |
| **bcryptjs** | ^2.4 | Password hashing |
| **Zod** | ^3.22 | Schema validation |

### Frontend Technologies

| Technology | Version | Purpose |
|---|---|---|
| **React** | ^18.2 | UI framework |

| **Vite** | ^5.0 | Build tool & dev server |
| **React Router** | ^6.21 | Client routing |
| **TanStack Query** | ^5.28 | Server state management |
| **TanStack Table** | ^8.17 | Data table component |
| **React Hook Form** | ^7.50 | Form state |
| **Zod** | ^3.22 | Schema validation |
| **Zustand** | ^4.4 | Client state management |
| **Tailwind CSS** | ^3.4 | Utility CSS framework |
| **Recharts** | ^2.10 | React charts |
| **date-fns** | ^2.30 | Date utilities |

---

## ⚙️ Available Scripts

### Backend

```bash
npm run dev              # Development server with auto-reload
npm run build            # Build with Vite
npm run start            # Production server
npm run prisma:generate  # Generate Prisma client
npm run prisma:migrate   # Create/run database migrations
npm run prisma:studio    # Open Prisma Studio (GUI)
npm run prisma:push      # Push schema to DB without migration
npm run lint             # Run ESLint
npm run format           # Format code with Prettier
npm run type-check       # Type checking without output
```

### Frontend

```bash
npm run dev              # Development server
npm run build            # Build for production
npm run preview          # Preview production build locally
npm run lint             # Run ESLint
npm run format           # Format code with Prettier
npm run type-check       # Type checking without output
```

---

## 🔐 Security Features

✅ JWT-based authentication
✅ Password hashing with bcryptjs
✅ CORS protection
✅ Helmet security headers
✅ Rate limiting (configured, ready to enable)
✅ Database parameterization (via Prisma)
✅ Environment variables for sensitive data

---

## 📖 Key Modules Overview

### Backend API (Ready to Extend)

- **Health Check**: `GET /health`
- **API Info**: `GET /api/v1`
- **Ready for**: Authentication, Users, Schools, Students, Classes, Enrollments, etc.

### Frontend (Ready to Build)

- **Home Page**: Welcome & setup information
- **Ready for**: Dashboard, Navigation, Forms, Tables, Charts, etc.

---

## 🚀 Next Steps

### 1. **Implement Core API Routes** (Backend)

Create routes for:
- User authentication (login, register, logout)
- School management
- Student management
- Class management
- Enrollment management
- Attendance tracking
- Evaluations & grades

### 2. **Build Admin Dashboard** (Frontend)

Create pages for:
- Dashboard (main overview)
- Navigation/layout
- User authentication flows
- School settings
- Student management
- Class management
- Attendance tracking

### 3. **Add Business Logic**

- Role-based access control (RBAC)
- Multi-tenancy (school isolation)
- Academic year scoping
- Permission checks on routes

### 4. **Mobile App** (Future)

- React Native or Flutter app
- Parent & student features
- Push notifications
- Message system

---

## 📝 Development Guidelines

### Code Style

- **ESLint** for linting
- **Prettier** for formatting
- **2 spaces** indentation
- **camelCase** for functions/variables
- **PascalCase** for React components
- **snake_case** for database tables

### Git Workflow

```bash
# Create feature branch
git checkout -b feature/feature-name

# Make changes, commit
git add .
git commit -m "feat: description"

# Push and create PR
git push origin feature/feature-name
```

### Database Migrations

```bash
# Create a migration after schema changes
npm run prisma:migrate -- --name add_new_feature

# Review SQL generated
# Commit migration files to git
```

---

## 🐛 Troubleshooting

### PostgreSQL Connection Issues

```bash
# Check if Docker container is running
docker-compose ps

# View logs
docker-compose logs postgres

# Restart container
docker-compose restart postgres
```

### Dependencies Not Installing

```bash
# Clear npm cache
npm cache clean --force

# Delete node_modules and lock file
rm -rf node_modules package-lock.json

# Reinstall
npm install
```

### Type Errors

```bash
# Run type check
npm run type-check

# Ensure all dependencies are installed correctly
```

---

## 📚 Documentation Reference

All business logic and requirements are documented in `/docs`:

1. Start with: `docs/README_DOCS.md`
2. Read: `docs/modules_deep_dive_Boti.md` for module architecture
3. Reference: `docs/utilisateurs_roles_Boti.md` for permission matrix
4. Check: `docs/schema_Boti.md` for data model

---

## 🎯 Development Checklist

- [ ] Database setup complete
- [ ] Backend server running
- [ ] Frontend server running
- [ ] Can access http://localhost:3001
- [ ] Backend API responding at http://localhost:3000/health
- [ ] Read through documentation in `/docs`
- [ ] Environment variables configured
- [ ] Prisma Studio accessible (`npm run prisma:studio`)

---

## 📞 Support & References

- **Fastify**: https://www.fastify.io
- **Prisma**: https://www.prisma.io
- **React**: https://react.dev
- **Vite**: https://vitejs.dev

- **Tailwind CSS**: https://tailwindcss.com

---

**Project Created**: 2026-06-20
**Status**: ✅ Complete & Ready for Development
