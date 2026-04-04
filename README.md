# ThinkFirst

ThinkFirst is a small web application that encourages users to **attempt solving a problem before relying on AI assistance**.
Instead of immediately returning an answer, the system introduces a short thinking phase, followed by progressive hints and finally the full answer if needed.

The application also tracks user interaction patterns and calculates a **dependency score** to indicate how frequently the user relies on AI help.

---

## Overview

Many modern AI tools provide answers instantly, which can reduce opportunities for independent reasoning. ThinkFirst attempts to address this by introducing a simple workflow:

1. User submits a question.
2. The system prompts the user to think about the problem for a short period.
3. If needed, hints are provided incrementally.
4. The final answer can be revealed afterward.
5. Interaction data is recorded to estimate AI dependency over time.

---

## Features

* **Thinking Timer**
  A short delay encourages users to attempt solving the problem independently.

* **Hint-Based Assistance**
  Instead of showing the full solution immediately, hints are revealed step by step.

* **AI Dependency Score**
  User interactions are analyzed to estimate reliance on AI assistance.

* **User Dashboard**
  Displays basic metrics such as:

  * number of questions asked
  * hints used
  * self-solved problems
  * average thinking time

* **Light / Dark Theme**

---

## Project Structure

```
ai-dependency-tracker
│
├── backend
│   ├── app.py
│   ├── ai_engine.py
│   ├── database.py
│   ├── scoring.py
│   └── tracker.db
│
├── frontend
│   ├── index.html
│   ├── script.js
│   └── style.css
│
└── README.md
```

---

## Technology Stack

**Frontend**

* HTML
* CSS
* JavaScript (Vanilla)

**Backend**

* Python
* Flask
* SQLite

**AI Integration**

* Google Gemini API

---

## Setup

### 1. Clone the repository

```
git clone https://github.com/your-username/ai-dependency-tracker.git
cd ai-dependency-tracker
```

---

### 2. Install backend dependencies

```
cd backend
pip install flask flask-cors google-generativeai
```

---

### 3. Run the backend server

```
python app.py
```

The API will start on:

```
http://127.0.0.1:5000
```

---

### 4. Start the frontend

Open `frontend/index.html` using the VS Code **Live Server** extension.

The frontend communicates with the Flask API through HTTP requests.

---

## API Endpoints

### POST `/api/query`

Processes a user question and returns hints and an answer.

Example request:

```
{
  "user_id": "guest_123",
  "question": "What is 25 × 4?",
  "time_taken": 5
}
```

Example response:

```
{
  "difficulty": "easy",
  "force_thinking": true,
  "hints": ["Try breaking 25 into 20 + 5", "..."],
  "answer": "100",
  "dependency_score": 72
}
```

---

### GET `/api/stats/<user_id>`

Returns user statistics and the calculated dependency score.

---

## Notes

This project is intended as a small experiment in designing interfaces that **encourage reflection rather than instant consumption of AI outputs**. The scoring logic and behavioral metrics are intentionally simple and can be extended or adjusted depending on the use case.

---

## License

MIT License
