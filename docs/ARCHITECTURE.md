# KubeUI Architectural Overview (Phase 8 Production)

This document provides a deep dive into the design and internal workings of the KubeUI SaaS platform. It is intended for system architects, security auditors, and developers.

---

## 🏗️ System Overview

KubeUI is a decentralized, multi-tenant Kubernetes control plane. It uses a **Manager-of-Managers** architectural pattern where a single KubeUI instance manages multiple downstream clusters without requiring local agents (Agentless).

### Components

1.  **Frontend (Next.js)**: A React-based, TypeScript-powered UI using TailwindCSS for styling and Monaco for manifest editing.
2.  **Backend (Fastify)**: A high-performance, asynchronous Node.js API server.
3.  **Database (PostgreSQL)**: Primary persistence layer for workspaces, users, clusters, and audit logs.
4.  **Worker Queue (BullMQ)**: Manages background synchronization for GitOps and notification dispatching.
5.  **AI Engine (Gemini)**: Integrates with Google's LLM for intelligent diagnostics and tool recommendation.

---

## 🔐 Security & Multi-Tenancy

KubeUI is built with a **Deny-by-Default** security posture.

### 1. Workspace Isolation

The system enforces absolute isolation at the database and service layers using the `workspaceId`.

- All entities (users, clusters, repos, logs) are tagged with a `workspaceId`.
- The `authorize` middleware validates that the user's `workspaceId` matches the requested resource's `workspaceId` on **every** request.
- Database queries use **compound unique indices** (`workspaceId`, `id`) to prevent cross-tenant data leakage.

### 2. Enterprise RBAC

KubeUI uses a hierarchical RBAC system:

| Role | Permissions | Scope |
| :--- | :--- | :--- |
| **Admin** | Full system control, including cluster import/delete. | Workspace-wide. |
| **Member** | Read/Write access to clusters and GitOps. | Workspace-scoped. |
| **Viewer** | Read-only access to all resources. | Workspace-scoped. |

### 3. Cryptography (AES-256-GCM)

All sensitive data is encrypted using authenticated encryption:

- **Algorithm**: `aes-256-gcm`.
- **Master Key**: Derived from the `MASTER_ENCRYPTION_KEY` environment variable.
- **Rotation**: Refresh tokens are rotated on every use, preventing replay attacks.

---

## 🤖 AI Toolcalling Model

KubeUI's AI features use **Gemini Function Calling** to interact with the cluster securely.

1.  **Inbound Request**: User asks a question (e.g., "Why is my pod failing?").
2.  **Function Selection**: AI identifies the need to call `get_pods` or `get_logs`.
3.  **Security Valve**: The backend intercepts the tool call, verifies `workspaceId` and RBAC permissions for the specific cluster, and then executes the K8s API call.
4.  **Output Scrubbing**: Tool results are passed through the `ContextScrubber` to redact tokens, secrets, and internal URLs before being returned to the AI.
5.  **Audit**: Every AI tool execution is logged in the `AuditLog` table.

---

## 🔄 GitOps Synchronization Flow

KubeUI implements a secure Git-to-Cluster synchronization pipeline:

1.  **Repository Setup**: Encrypted storage of Personals Access Tokens (PATs).
2.  **File Fetching**: Secure proxying of GitHub/GitLab APIs.
3.  **Validation**: Schema validation and dry-run application using the native K8s client.
4.  **Sync**: Automated or manual application of manifests to the targeted cluster and namespace.
