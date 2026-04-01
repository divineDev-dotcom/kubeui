# KubeUI Setup Guide (Phase 8 Production)

This guide provides step-by-step instructions for setting up the KubeUI platform in a development or staging environment.

## 📋 Prerequisites

- **Node.js**: v18.x or v20.x (LTS)
- **PNPM**: Recommended for workspace management
- **PostgreSQL**: v14+ (Primary DB)
- **Redis**: v6+ (Job queue)
- **Gemini PRO API Key**: Get one from [Google AI Studio](https://aistudio.google.com/)

---

## 🚀 Local Development Setup

### 1. Repository Setup

Clone the repository and install dependencies:

```bash
git clone https://github.com/kubeui/kubeui.git
cd kubeui
npm install
```

### 2. Backend Configuration

Navigate to the backend directory and create a `.env` file:

```bash
cd backend
touch .env
```

**Required Variables**:
```env
PORT=3001
NODE_ENV=development
DATABASE_URL="postgresql://user:password@localhost:5432/kubeui?schema=public"
REDIS_URL="redis://localhost:6379"
MASTER_ENCRYPTION_KEY="YOUR_32_CHAR_SECURE_KEY_HERE"
JWT_SECRET="YOUR_SECURE_JWT_SECRET"
JWT_REFRESH_SECRET="YOUR_SECURE_JWT_REFRESH_SECRET"
GEMINI_API_KEY="YOUR_GEMINI_KEY"
```

### 3. Database Initialization

KubeUI uses Prisma for schema management and multi-tenant isolation.

```bash
npx prisma generate
npx prisma db push
```

### 4. Running the Development Server

Start the backend and frontend:

```bash
# In the root or backend directory
npm run dev
```

---

## 🔐 Security & Initialization

- **Initial Admin**: Upon the first launch, KubeUI will automatically bootstrap a `Default Workspace` and a `System Admin`.
- **Default Credentials**: `admin` / `admin123`.
- **First Login**: You will be FORCED to change your password on the first login for security compliance.

## 🧪 Testing

```bash
# Run all backend tests
npm run test

# Run frontend unit tests
npm run test:ui
```
