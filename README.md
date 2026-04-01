# KubeUI: Enterprise SaaS Kubernetes Management Platform

KubeUI is a production-grade, multi-tenant Kubernetes management platform designed for high-security environments. It provides a unified interface for managing multiple clusters, automated GitOps pipelines, and an AI-driven assistant for diagnostics and manifest generation.

## 🚀 Key Features

- **Absolute Multi-Tenancy**: Strict workspace-level isolation for users, clusters, and logs.
- **Enterprise RBAC**: Granular permission model (Admin, Member, Viewer) with namespace-scoped constraints.
- **AI-Powered Diagnostics**: Integrated Gemini AI for real-time pod analysis, log explanation, and manifest repair.
- **Unified GitOps**: Standardized manifest syncing from GitHub/GitLab with secure, encrypted PAT storage.
- **Production Observability**: Real-time log streaming, Prometheus-backed metrics, and encrypted audit trails.
- **Security First**: Authenticated AES-256-GCM encryption, HttpOnly cookies, and refresh token rotation.

## 🛠️ Technology Stack

- **Frontend**: Next.js 14, TailwindCSS, Monaco Editor, Lucide Icons.
- **Backend**: Node.js, Fastify, Prisma (PostgreSQL), BullMQ (Redis), TypeScript.
- **AI Engine**: Google Gemini Pro (LLM) with Function Calling.
- **Orchestration**: Kubernetes Client (Official), PromQL.

## 📖 Documentation

- **[Setup Guide](docs/SETUP.md)**: Local development and environment initialization.
- **[Configuration Reference](docs/CONFIGURATIONS.md)**: Comprehensive guide to variables and database settings.
- **[Deployment Guide](docs/DEPLOYMENTS.md)**: Production deployment with Docker and Kubernetes.
- **[Architecture Deep-Dive](docs/ARCHITECTURE.md)**: Understanding the security model and system design.

## ⚖️ License

Distributed under the MIT License. See `LICENSE` for more information.

---
© 2026 KubeUI Team. All rights reserved.
