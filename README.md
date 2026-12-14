# Nexora 🧠✨
### AI-Powered Second Brain & Collaborative Knowledge Workspace

Nexora is a production-ready, AI-native knowledge platform engineered for researchers, knowledge workers, and collaborative teams. It unifies notes, document ingestion (PDF, DOCX, TXT), hybrid search (Full-Text Search + pgvector semantic retrieval), and verified Retrieval-Augmented Generation (RAG).

---

## 🌟 Key Features

1. **Multi-Tenant Workspace Tenancy**: Isolated personal and team workspaces with granular Role-Based Access Control (`owner`, `admin`, `member`).
2. **Document Ingestion & Processing Pipeline**:
   - Multi-format file parsing (`.pdf`, `.docx`, `.txt`, `.md`).
   - Recursive chunking with configurable overlap.
   - Status tracking (`uploaded` $\rightarrow$ `processing` $\rightarrow$ `indexed` $\rightarrow$ `failed`).
3. **RAG Conversational Assistant**:
   - Answers grounded strictly in workspace context.
   - Interactive source citation pill tags with chunk similarity matching.
   - Graceful fallback when information is unavailable.
4. **Hybrid Search Engine**:
   - Blends PostgreSQL Full-Text Search (`tsvector` & GIN indices) and cosine distance vector search (`pgvector`).
5. **AI Summaries & Study Notes**:
   - Generates executive overviews, key takeaways, and flashcard-style study notes.
6. **Modern SaaS Dark Navy & Violet UI**:
   - Built with React 18, TypeScript, Tailwind CSS, Lucide icons, and responsive layouts.

---

## 🚀 Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, TanStack React Query, Zustand, Lucide Icons |
| **Backend** | Python 3.11+, FastAPI (Async), Pydantic v2 |
| **Database & Vector** | Supabase PostgreSQL 15+, `pgvector`, `pg_trgm`, Row-Level Security (RLS) |
| **Auth & Storage** | Supabase GoTrue Auth (JWT verification), Supabase S3 Storage |
| **AI & Embeddings** | Google Gemini 1.5 Flash / Groq (Llama-3) / OpenAI + FastEmbed CPU ONNX / Gemini Embeddings |

---

## 🛠️ Quick Start & Local Setup

### 1. Prerequisites
- **Node.js**: v18+ (v20+ recommended)
- **Python**: 3.10+
- **Supabase Account** (or local PostgreSQL with `pgvector`)

### 2. Environment Configuration
Copy `.env.example` to `.env` in the root:
```bash
cp .env.example .env
```

Fill in your Supabase and AI provider credentials:
```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
SUPABASE_JWT_SECRET=your-supabase-jwt-secret
DATABASE_URL=postgresql://postgres:password@db.your-project.supabase.co:5432/postgres

# AI Provider Keys
GEMINI_API_KEY=AIzaSy...
GROQ_API_KEY=gsk_...
OPENAI_API_KEY=sk-proj-...
```

### 3. Database Migrations
Run the SQL migration scripts located in `database/migrations/` in sequence inside your Supabase SQL Editor, or run:
```bash
python database/scripts/run_migrations.py
```
- `001_initial_schema.sql`: Profiles, Workspaces, Members, Notes, Documents, Tags, Chat sessions.
- `002_pgvector_and_search_functions.sql`: `document_chunks` table, pgvector cosine indices, search procedures.
- `003_rls_policies.sql`: Row-Level Security policies ensuring tenant isolation.

### 4. Running Backend
```bash
cd backend
pip install -r requirements.txt
python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --reload
```
API Documentation will be live at `http://localhost:8000/docs`.

### 5. Running Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 🔒 Security & Access Control

- **JWT Validation**: All incoming requests to `/api/v1/*` validate the Supabase bearer token and extract the authenticated user identity.
- **RBAC & Workspace Boundaries**: The `require_workspace_member` dependency checks role hierarchy (`owner` $\ge$ `admin` $\ge$ `member`) and workspace ownership on every database operation.
- **Row-Level Security (RLS)**: Direct database queries via Supabase client enforce workspace tenant isolation.
- **Safe Secrets**: Backend Service Role keys and LLM API keys are kept strictly in backend environment configurations.

---

## 🚢 Free-Tier Deployment Guide

- **Frontend**: Deploy `frontend/` on **Vercel** with environment variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_API_BASE_URL`.
- **Backend**: Deploy `backend/` on **Render**, **Railway**, or **Fly.io** with Docker or standard Python buildpack.
- **Database & Storage**: Hosted on **Supabase Free Tier** (500MB DB, pgvector, 1GB storage).
- **AI Inference**: Utilize **Google Gemini 1.5 Flash Free Tier** (15 RPM) or **Groq Cloud Free Tier** (30 RPM).
