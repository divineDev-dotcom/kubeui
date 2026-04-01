# KubeUI Deployment Guide (Phase 8 Production)

The KubeUI SaaS platform is designed for containerized deployment in a multi-node environment. This guide explains how to deploy the platform into production using Docker and Kubernetes.

---

## 🐳 Docker Deployment

### 1. Build the Images

For production, we use multi-stage builds to create optimized images for the Next.js frontend and the Fastify backend.

```bash
# Build the backend image
docker build -t kubeui-backend:latest -f backend/Dockerfile .

# Build the frontend image
docker build -t kubeui-frontend:latest -f frontend/Dockerfile .
```

### 2. Run with Docker Compose

A sample `docker-compose.yml` for a production cluster is provided:

```yaml
version: '3.8'
services:
  db:
    image: postgres:15-alpine
    restart: always
    environment:
      POSTGRES_DB: kubeui
      POSTGRES_USER: kubeui
      POSTGRES_PASSWORD: YOUR_SECURE_PASSWORD

  redis:
    image: redis:7-alpine
    restart: always

  backend:
    image: kubeui-backend:latest
    depends_on:
      - db
      - redis
    environment:
      - DATABASE_URL=postgresql://kubeui:YOUR_SECURE_PASSWORD@db:5432/kubeui
      - REDIS_URL=redis://redis:6379
      - NODE_ENV=production
      - MASTER_ENCRYPTION_KEY=YOUR_32_CHAR_SECURE_KEY

  frontend:
    image: kubeui-frontend:latest
    ports:
      - "80:3000"
    environment:
      - NEXT_PUBLIC_API_URL=http://your-domain.com/api
```

---

## ☸️ Kubernetes Deployment (Recommended)

KubeUI is best deployed into a Kubernetes cluster to manage its own multi-tenant workloads.

### 1. Create the Namespace & Secrets

```bash
kubectl create namespace kubeui

# Create the master encryption secret
kubectl create secret generic kubeui-secrets \
  --from-literal=master-key="YOUR_32_CHAR_SECURE_KEY" \
  --from-literal=db-url="postgresql://user:pass@db:5432/kubeui"
```

### 2. Deploy using Helm (Preview)

We provide a Helm chart for automated cluster setup:

```bash
helm install kubeui ./charts/kubeui -n kubeui
```

---

## 🔐 Production Hardening Checklist

- [ ] **TLS/SSL**: Terminate SSL at your Ingress or Load Balancer (Nginx/Traefik).
- [ ] **Network Policies**: Restrict database and Redis traffic to the KubeUI backend namespace ONLY.
- [ ] **Resource Limits**: Ensure `CPU/Memory` limits are set for all pods in the `kubeui` namespace.
- [ ] **Volume Backups**: Regularly backup the PostgreSQL persistent volumes for `AuditLogs` and `Settings` data.
- [ ] **Security Context**: Ensure pods run as a non-root user (Standard in KubeUI images).

---

## 📡 Monitoring

KubeUI exposes a health endpoint at `/health` and supports standard Prometheus metrics scraping if configured in the `ConfigService`.
