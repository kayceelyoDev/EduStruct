# EduStruct: Architect of Learning

**EduStruct** is a high-fidelity, AI-powered lesson plan builder designed for modern educators. It streamlines the lesson planning process by providing structural frameworks and intelligent content generation, allowing teachers to focus on what matters most: instruction.

![EduStruct UI Preview](https://github.com/user-attachments/assets/placeholder)

## ✨ Features

### 🛠️ AI-Powered Lesson Generation
Generate comprehensive lesson plans in seconds by simply defining your curriculum (e.g., MATATAG), school level, subject, and topic. The AI constructs a detailed plan including objectives, subject matter, and a complete procedural flow.

### 📐 Structured 4A's Framework
Plans are automatically organized using the professional **4A's Procedure**:
- **Activity**: Engaging hooks and introductory tasks.
- **Analysis**: Guided questions to deepen understanding.
- **Abstraction**: Core concepts and theory delivery.
- **Application**: Practical exercises and knowledge checks.

### 📝 Precision Block Editing
Our custom block-based editor allows you to refine every section of your plan.
- **Rich Text Blocks**: Standard prose editing with zero markdown clutter.
- **Dynamic Table Editor**: Build complex criteria, rubrics, and schedules using an intuitive inline table builder.
- **AI Refinement**: Highlight any text to "Make it Shorter", "Simplify Language", or provide custom instructions for the built-in AI assistant.

### 💾 Local Persistence
Never lose your work. EduStruct automatically synchronizes your current plan and all edits to your browser's local storage. Your progress is waiting for you even after a page reload or browser restart.

### 📤 Professional Exports
Export your plans in ready-to-print formats that maintain perfect tabular alignment and professional styling:
- **PDF**: Pixel-perfect documents generated with `jsPDF`.
- **Word (.docx)**: Fully editable Microsoft Word files with structured tables.
- **Plain Text (.txt)**: Quick, simple formatting for sharing or pasting.

## 🚀 Tech Stack

- **Framework**: [Next.js 15](https://nextjs.org/) (App Router)
- **Runtime**: [React 19](https://react.dev/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **AI Engine**: Google Gemini API via `@google/genai`
- **PDF Core**: `jsPDF` & `jspdf-autotable`
- **DOCX Core**: `docx` library

## 🛠️ Getting Started

### Prerequisites
- Node.js 18.x or later
- A Google Gemini API Key

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/edustruct.git
   cd edustruct
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   Create a `.env.local` file in the root directory and add your API key:
   ```env
   GEMINI_API_KEY=your_api_key_here
   ```

4. Run the development server:
   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.

## 📜 License
Distributed under the MIT License. See `LICENSE` for more information.

---
*Built for educators, by architects of learning.*
