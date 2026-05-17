# ⚖️ Smart Assistant for Turkish Law

![Hukuk Asistanı](https://img.shields.io/badge/Status-Active-success)
![Python](https://img.shields.io/badge/Backend-FastAPI-blue)
![React](https://img.shields.io/badge/Frontend-React-61DAFB)
![LangChain](https://img.shields.io/badge/AI-LangChain-green)

An advanced, AI-powered legal decision support system and automated petition generator designed specifically for **Turkish Law** (focused on Consumer, Rent, Labor, and Execution Law). 

Built as an academic thesis project, this platform leverages **Retrieval-Augmented Generation (RAG)** to provide citizens and legal professionals with accurate, legally grounded advice and automatically formatted official documents.

---

## 🌟 Key Features

* **Intelligent Legal Consulting:** Upload or explain your legal issue, and the system interprets the problem in plain language.
* **Automated Petition Generation:** Answers are routed through a dynamic prompt system to draft ready-to-use, legally formatted petitions based on exact legal precedents.
* **Defense & Rebuttal Creation:** Formulates structured legal defenses against opposing claims using specific articles from the Turkish Civil Code and Code of Obligations.
* **Local RAG Pipeline:** Uses `all-MiniLM-L6-v2` embeddings stored securely in a local **ChromaDB** vector space to ensure relevant context retrieval without compromising speed.
* **Privacy-First Design (KVKK Compliant):** Personally Identifiable Information (PII) is processed strictly in volatile memory and never stored in the persistent database. Client-side MS Word (.doc) conversion ensures maximum privacy.

## 🏗️ Architecture (Monorepo)

This repository is structured as a monorepo containing both the frontend and backend applications.

### 1. Backend (`/Hukuk_Asistani`)
* **Framework:** Python / FastAPI
* **AI Orchestration:** LangChain
* **LLM Engine:** Google Gemini 2.5 Flash
* **Vector DB:** ChromaDB
* **Embeddings:** HuggingFace `all-MiniLM-L6-v2`

### 2. Frontend (`/hukuk-asistani-web`)
* **Framework:** React + TypeScript (Vite)
* **Styling:** Vanilla CSS (Modern, Minimalist Legal UI)
* **Features:** Step-by-step wizard forms, dynamic markdown parsing, client-side `.doc` export, responsive chat interface.

---

## 🚀 Getting Started

### Prerequisites
* Python 3.9+
* Node.js 18+
* Google Gemini API Key

### Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd Hukuk_Asistani
   ```
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Add your Gemini API Key:
   Create a `.env` file in the root of the backend folder and add:
   ```env
   GEMINI_API_KEY=your_api_key_here
   ```
4. Run the FastAPI server:
   ```bash
   python main.py
   # Runs on http://localhost:8000
   ```

### Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd hukuk-asistani-web
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   # Runs on http://localhost:5173
   ```

---

## 📖 Academic Scope
This project was developed as a graduation thesis to demonstrate the integration of Large Language Models within the traditional Turkish judicial framework. It specifically avoids high-stakes branches like Criminal and Family law to adhere strictly to "Red Teaming" safety bounds and ethical AI development guidelines.
