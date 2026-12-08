<p align="center">
  <h1 align="center">🧭 CodeAtlas</h1>
  <p align="center">
    <strong>Understand a GitHub Repository Before You Dive In.</strong>
  </p>
  <p align="center">
    Paste a public GitHub URL to explore repository languages, top-level files, README, and project details.
  </p>
  <p align="center">
    <a href="#-features">Features</a> •
    <a href="#-tech-stack">Tech Stack</a> •
    <a href="#-architecture">Architecture</a> •
    <a href="#-getting-started">Getting Started</a> •
    <a href="#-environment-variables">Environment Variables</a> •
    <a href="#-project-structure">Project Structure</a>
  </p>
</p>

---

## 📖 About

**CodeAtlas** helps developers get oriented in a public GitHub repository before they clone, adopt, or contribute to it. Paste a repository URL to explore its overview, codebase, dependencies, and activity across focused report pages.

### What makes CodeAtlas different?

- 🌳 **Repository Overview** — See stars, forks, issues, license, default branch, language usage, and top-level files, with plain-language context for getting oriented.
- 🗺️ **Developer Orientation** — Use repository paths to spot likely setup files, test/spec locations, documentation, automation, and top-level structure.
- 🪔 **Light and Dark Themes** — Pull the lamp cord in the page header to switch themes; your choice is remembered across report pages.
- 📄 **README Preview** — Get a quick look at repository documentation before opening GitHub.
- 🔒 **Read-Only** — CodeAtlas does not clone, modify, or store the repository contents.
- 🌱 **Lightweight Frontend** — A responsive, dependency-free HTML, CSS, and JavaScript interface.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🌳 **Repository analysis** | Paste a public GitHub URL to explore metadata, source files, language data, dependencies, and activity across separate report pages |
| 🗺️ **Developer orientation** | Highlight likely setup files, test/spec paths, documentation, automation, and project structure from the returned file tree |
| 🪔 **Theme toggle** | Switch between light and dark mode with the header lamp pull-cord; the choice persists in browser storage |
| 🌱 **Lightweight frontend** | Dependency-free HTML, CSS, and JavaScript; repository lookup uses GitHub's public API |

---

## 🛠️ Tech Stack

### Frontend
| Technology | Purpose |
|---|---|
| HTML | Semantic, crawlable page structure |
| CSS | Responsive styling and layout |
| Browser JavaScript | URL validation and GitHub public API requests |
| Node.js built-in HTTP server | Local static-file development server |

### Backend
| Technology | Version | Purpose |
|---|---|---|
| [Django](https://www.djangoproject.com/) | 4.2 | Web framework |
| [Django REST Framework](https://www.django-rest-framework.org/) | 3.15 | REST API toolkit |
| [SimpleJWT](https://django-rest-framework-simplejwt.readthedocs.io/) | 5.3 | JWT authentication |
| [django-cors-headers](https://github.com/adamchainz/django-cors-headers) | 4.4 | CORS management |
| [python-decouple](https://github.com/HBNetwork/python-decouple) | 3.8 | Environment configuration |
| [Pillow](https://python-pillow.org/) | 10.4 | Image processing (avatars) |

### Database
| Technology | Purpose |
|---|---|
| **SQLite** | Lightweight relational database (via Django ORM) |

Repository analysis uses GitHub's public REST API. AI-generated code explanations and private-repository access are not implemented.

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                Frontend (HTML + CSS + JavaScript)                │
│                                                                 │
│  ┌───────────┐  ┌──────────────┐  ┌───────────┐  ┌──────────┐  │
│  │ Landing   │  │ Repository   │  │ Languages │  │ README   │  │
│  │ Page +    │  │  Overview    │  │ & Files   │  │ Preview  │  │
│  │ Repo URL  │  │              │  │           │  │          │  │
│  └───────────┘  └──────────────┘  └───────────┘  └──────────┘  │
│                           │                                     │
└───────────────────────────┼─────────────────────────────────────┘
                            │ GitHub public REST API
┌───────────────────────────┼─────────────────────────────────────┐
│                  Backend (Django REST Framework)                 │
│                            │                                    │
│  ┌──────────────┐  ┌──────┴───────┐  ┌───────────────────┐     │
│  │   accounts/  │  │  projects/   │  │    community/     │     │
│  │  Auth & JWT  │  │  Repo CRUD   │  │  Posts, Comments  │     │
│  │  Profiles    │  │  Metadata    │  │  Likes, Follow    │     │
│  └──────┬───────┘  └──────┬───────┘  └────────┬──────────┘     │
│         └─────────────────┼───────────────────┘                 │
│                           │                                     │
│                    ┌──────┴───────┐                              │
│                    │  Django ORM  │                              │
│                    └──────┬───────┘                              │
└───────────────────────────┼─────────────────────────────────────┘
                            │
                     ┌──────┴───────┐
                     │   SQLite DB  │
                     └──────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                Public repository information                     │
│                                                                 │
│  Metadata ── Languages ── Tree ── README ── Activity/Manifests  │
│             File previews are requested only when opened         │
└─────────────────────────────────────────────────────────────────┘
```

### API Endpoints

#### Authentication (`/api/auth/`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/auth/register/` | Register new user (returns tokens) |
| `POST` | `/api/auth/login/` | Login with email & password |
| `POST` | `/api/auth/refresh/` | Refresh access token |
| `GET/PUT/PATCH` | `/api/auth/profile/` | View/update user profile |
| `GET` | `/api/auth/users/?search=` | Search users |
| `GET` | `/api/auth/users/<username>/` | View user profile |
| `POST` | `/api/auth/users/<username>/follow/` | Toggle follow/unfollow |

#### Projects (`/api/projects/`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/projects/` | List projects (filter by `featured`, `language`, `tag`, `search`) |
| `POST` | `/api/projects/create/` | Create new project (auth required) |
| `GET` | `/api/projects/mine/` | List your projects |
| `GET` | `/api/projects/<id>/` | Project details |
| `PUT/PATCH` | `/api/projects/<id>/update/` | Update project (owner only) |
| `DELETE` | `/api/projects/<id>/delete/` | Delete project (owner only) |

#### Community (`/api/community/`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/community/feed/` | Get feed (`?following=true` for following-only) |
| `GET/POST` | `/api/community/posts/` | List/create posts |
| `GET/PUT/DELETE` | `/api/community/posts/<id>/` | Post CRUD |
| `POST` | `/api/community/posts/<id>/like/` | Toggle like |
| `GET/POST` | `/api/community/posts/<post_pk>/comments/` | List/create comments |
| `DELETE` | `/api/community/posts/<post_pk>/comments/<id>/delete/` | Delete comment |

#### Platform
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/stats/` | Platform-wide statistics |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v20.9 or higher
- **Python** 3.12 recommended for the pinned backend dependencies
- **npm** or **yarn**
- **Git**

### 1. Clone the Repository

```bash
git clone https://github.com/Geld-zuerst/CodeAtlas.git
cd CodeAtlas
```

### 2. Backend Setup (Django API)

```powershell
# From the repository root. Python 3.12 is recommended for the pinned dependencies.
cd backend
py -3.12 -m venv .venv312
.\.venv312\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 8000
```

The optional Django API is available at `http://localhost:8000`.

### 3. Frontend Setup (HTML, CSS, and JavaScript)

```powershell
# From the project root
cd frontend
npm run dev
```

Frontend will be running at `http://localhost:3000`. Node.js 20 or newer is recommended. The frontend has no package dependencies.

Repository analysis works directly with GitHub's public API and does not require the optional Django server. GitHub's unauthenticated API rate limit applies.

---

## 🔑 Environment Variables

### Backend — `backend/.env`

| Variable | Required | Description |
|---|:---:|---|
| `SECRET_KEY` | ✅ | Django secret key for cryptographic signing |
| `DEBUG` | ✅ | Set to `True` for development, `False` for production |
| `ALLOWED_HOSTS` | ✅ | Comma-separated list (e.g., `localhost,127.0.0.1`) |
| `GEMINI_API_KEY` | ⬜ | Reserved for a future AI integration |
| `OLLAMA_BASE_URL` | ⬜ | Reserved for a future local AI integration |

---

## 📁 Project Structure

```
CodeAtlas/
│
├── frontend/                        # Dependency-free static frontend
│   ├── index.html                   # Landing page and repository URL form
│   ├── overview.html                # Repository details and quick insights
│   ├── codebase.html                # Language breakdown, file tree, and previews
│   ├── dependencies.html            # Supported manifest and package analysis
│   ├── activity.html                # Commits, contributors, releases, and activity
│   ├── styles.css                   # Responsive visual design
│   ├── theme.js                     # Persistent light/dark theme toggle
│   ├── app.js                       # Repository URL validation
│   ├── repository.js                # GitHub API requests and report rendering
│   ├── server.js                    # Node.js static-file development server
│   └── robots.txt                   # Crawler access rules
│
├── backend/                         # Django REST Framework Backend
│   ├── accounts/                    # Auth, User model, Profiles, Follow system
│   │   ├── models.py                # Custom User (email login, skills, following M2M)
│   │   ├── serializers.py           # User & auth serializers
│   │   ├── views.py                 # Register, Login, Profile, Follow views
│   │   └── urls.py                  # /api/auth/ routes
│   ├── projects/                    # Repository tracking & metadata
│   │   ├── models.py                # Project model (GitHub stats, languages, tags)
│   │   ├── serializers.py           # Project serializers
│   │   ├── views.py                 # CRUD + filtering views
│   │   └── urls.py                  # /api/projects/ routes
│   ├── community/                   # Social feed — posts, comments, likes
│   │   ├── models.py                # Post & Comment models
│   │   ├── serializers.py           # Feed serializers
│   │   ├── views.py                 # Feed, CRUD, like toggle, comment views
│   │   └── urls.py                  # /api/community/ routes
│   ├── repopilot/                   # Django core configuration
│   │   ├── settings.py              # App config, JWT, CORS, database
│   │   ├── urls.py                  # Root URL router + /api/stats/
│   │   ├── asgi.py                  # ASGI entry point
│   │   └── wsgi.py                  # WSGI entry point
│   ├── manage.py                    # Django CLI
│   └── requirements.txt             # Python dependencies
│
├── state/                           # State diagrams (PNG)
│
├── Agent.md                         # AI agent behavioral contract & JSON response schema
├── Instruction.md                   # Core development & security guidelines
├── design.md                        # UI/UX design tokens & typography spec
├── solution.md                      # Problem statement, personas, system architecture
├── userflow.md                      # End-to-end user journey maps
└── README.md                        # ← You are here
```

---

## 🎨 Design & UI

CodeAtlas uses a lightweight, responsive design focused on quick repository discovery:

- **Semantic HTML:** Search-friendly headings, navigation, descriptive metadata, and structured application data
- **Responsive CSS:** Simple layouts that adapt to mobile and desktop screens
- **No UI framework:** No React, component library, animation dependency, or build step
- **Repository analyzer:** Separate overview, codebase, dependency, and activity pages with English-language context

---

## 🔒 Security Design

Repository analysis is currently read-only and uses the public GitHub API:

| Principle | Implementation |
|---|---|
| **Read-Only** | Does not clone, modify, or execute repository code |
| **Public Repositories** | Private repositories are not supported |
| **On-Demand Data** | Public repository details are requested directly from GitHub when a user submits a URL |
| **No Repository Storage** | Repository data is held in page state and is not saved to the app database |

---

## 📝 How It Works

1. **Paste a GitHub URL** — Enter a link to a public repository.
2. **Load its overview** — CodeAtlas reads repository metadata, language totals, README, and the default-branch tree.
3. **Inspect the project** — Open the codebase, dependencies, and activity pages for deeper details.
4. **Browse source** — Search file paths and open individual text files from GitHub on demand.

---

## 🤝 Contributing

Contributions are welcome! Here's how you can help:

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/amazing-feature`)
3. **Commit** your changes (`git commit -m 'Add amazing feature'`)
4. **Push** to the branch (`git push origin feature/amazing-feature`)
5. **Open** a Pull Request

Please review the [Agent.md](Agent.md) and [Instruction.md](Instruction.md) files for development guidelines and security requirements.

---

## 📄 License

This project is open source. See the [LICENSE](LICENSE) file for details.

---

<p align="center">
  Built with ❤️ by <a href="https://github.com/Geld-zuerst">Geld-zuerst</a>
</p>
