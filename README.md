# 🤖 AI Resume Screener

An intelligent resume screening web app that matches candidate resumes against job descriptions using **Groq LLaMA AI**, built with a React frontend and Node.js backend.

---

## Features

-  Upload resumes in **PDF or DOCX** format
-  AI-powered matching using **Groq LLaMA**
-  Skill extraction and scoring against job descriptions
-  Top job recommendation with match percentage
-  Resume and match history stored in **MySQL**
-  Duplicate resume detection (by filename + user)

---

## 🛠️ Tech Stack

| Layer      | Technology              |
|------------|-------------------------|
| Frontend   | React                   |
| Backend    | Node.js + Express       |
| AI         | Groq LLaMA (via API)    |
| Database   | MySQL                   |
| Parsing    | pdf-parse / mammoth     |

---

## 🔄 How It Works

### Frontend Flow
1. User opens the app and logs in / registers
2. Upload page checks for any recent resume
3. User selects a PDF or DOCX resume to upload
4. An analyzing modal shows progress steps + speed meter
5. AI results are received and displayed — top job match + all scores

### Backend Flow
1. Receives the uploaded file via `POST /api/upload`
2. Parses resume text using `pdf-parse` or `mammoth`
3. Extracts skills and matches against a skills list
4. Checks if the resume already exists (filename + userId)
5. Saves candidate data to the `candidates` MySQL table
6. Fetches all job descriptions from the `job_descriptions` table
7. Sends resume + JD text as a prompt to **Groq AI**
8. Saves match results to the `match_results` table
9. Returns JSON with results + top recommendation

---

## 📁 Project Structure

```
Resume-Screener/
├── db/
│   └── connection.js       # MySQL connection setup
├── routes/
│   └── resume.js           # Upload + matching API routes
├── utils/
│   ├── gemini.js           # AI integration (Groq LLaMA)
│   ├── matcher.js          # Skill matching logic
│   └── parser.js           # Resume file parsing
├── frontend/               # React app
├── server.js               # Express server entry point
├── package.json
└── .gitignore
```

---

## ⚙️ Setup & Installation

### Prerequisites
- Node.js v18+
- MySQL
- Groq API key

### 1. Clone the repo
```bash
git clone https://github.com/Anbu302004/AI-ResumeScreener.git
cd AI-ResumeScreener
```

### 2. Install backend dependencies
```bash
npm install
```

### 3. Install frontend dependencies
```bash
cd frontend
npm install
```

### 4. Configure environment variables

Create a `.env` file in the root directory:
```env
DB_HOST=localhost
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=resume_screener
GROQ_API_KEY=your_groq_api_key
PORT=5000
```

### 5. Set up the database

Import the schema from `DB_Schema.xlsx` or run your SQL setup scripts.

### 6. Start the servers

Backend:
```bash
node server.js
```

Frontend:
```bash
cd frontend
npm start
```

---

## 📡 API Endpoints

| Method | Endpoint       | Description                        |
|--------|----------------|------------------------------------|
| POST   | /api/upload    | Upload resume + trigger AI match   |

---

 
## 📄 License

This project is for educational purposes.
