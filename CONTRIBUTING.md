# Contributing to KubeUI

Thank you for your interest in KubeUI! We welcome contributions that help make Kubernetes management more secure, accessible, and intelligent.

## 🛡️ Security First

KubeUI is a security-sensitive project. If you find a vulnerability, please do NOT open a public issue. Instead, send a detailed report to `security@kubeui.io`.

## 🛠️ Development Environment

- **Node.js**: v18+ (LTS RECOMMENDED)
- **PostgreSQL**: v14+ (Required for persistence)
- **Redis**: v6+ (Required for background jobs)
- **Gemini PRO**: API key required for AI features.

## 📜 Coding Standards

- **TypeScript**: Use strict mode and explicit types.
- **Zod**: Mandatory for all API input validation.
- **Fastify**: High-performance backend engine.
- **Prisma**: All database interactions must use Prisma clients.
- **Master Encryption Key**: Ensure `MASTER_ENCRYPTION_KEY` is set to 32+ chars.

## 🚀 Pull Request Process

1. Fork the repository and create a new branch.
2. Initialize development with `npm install`.
3. Ensure all tests pass with `npm run test`.
4. Run `npm run lint` before committing.
5. Provide a clear description of the change and any related issues.

## ⚖️ License

By contributing, you agree that your contributions will be licensed under the MIT License.
