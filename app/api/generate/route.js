import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';

// 1. THIS FIXES THE TIMEOUT CRASH ON YOUR RDP
export const maxDuration = 60; 

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

function normalizeInlineNumberedLists(input) {
  if (typeof input !== "string" || !input) return input;

  let s = input;

  // Put numbered items on their own lines.
  // Example: "Questions: 1. A 2. B" -> "Questions:\n1. A\n2. B"
  s = s.replace(/:\s*(\d+)[.)]\s+/g, ":\n$1. ");

  // Example: " ... text 2. Next" -> " ... text\n2. Next"
  // Avoid adding extra newlines when already at start-of-line.
  s = s.replace(/([^\n])\s+(\d+)[.)]\s+/g, "$1\n$2. ");

  // Clean up accidental triple spacing around newlines.
  s = s.replace(/\n{3,}/g, "\n\n");

  return s;
}

function normalizeAllStrings(value) {
  if (typeof value === "string") return normalizeInlineNumberedLists(value);
  if (Array.isArray(value)) return value.map(normalizeAllStrings);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = normalizeAllStrings(v);
    return out;
  }
  return value;
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { mode, data } = body;

    let systemInstruction = "";
    let prompt = "";
    let generationConfig = {
      temperature: 0.7,
    };

    if (mode === "generate") {
      const { curriculum, schoolLevel, grade, subject, topic } = data;
      
      systemInstruction = `You are a seasoned, professional classroom teacher who writes highly detailed, formal lesson plans using the Communicative Language Teaching (CLT) approach following the Cebu Technological University (CTU) Danao Campus “Detailed Lesson Plan” template. You MUST respond ONLY with a valid JSON object.

CRITICAL INSTRUCTION:
- The lesson content, activities, questions, and rubrics MUST be designed SPECIFICALLY for the given Curriculum, School Level, Grade Level, Subject, and Topic provided in the user prompt.
- Do NOT copy or reuse any sample lesson (such as communicative styles); instead, design new activities and questions that truly match the requested subject and topic.
- You MUST complete the ENTIRE lesson plan. Do NOT stop early. Fully generate the 'assessment' and 'assignment' sections with actual test questions, comprehensive rubrics, and detailed mechanics.

STRICT WRITING & FORMATTING RULES:
- Write in plain, professional prose.
- NEVER use markdown for bold, italics, or headers (Do NOT use **, *, ##, ###).
- EXCEPTION FOR TABLES: You MUST use Markdown table formatting (using | and - symbols) STRICTLY and ONLY for generating the Rubrics to create a proper table layout.
- Write entirely in the descriptive third-person perspective (e.g., "The learners will stand...", "The teacher will facilitate...", "The learners will listen...").
- USE EXPLICIT NEWLINES (\\n) for formatting. 
- Separate major headers with a DOUBLE newline (\\n\\n).
- Numbered lists MUST be formatted with line breaks like this (each number MUST start a new line):
  1. First item\\n2. Second item\\n3. Third item\\n4. Fourth item
- NEVER write numbered lists in a single line (BAD: "1. A 2. B 3. C").
- Bulleted lists MUST be formatted like this:
  - First item\\n- Second item

OUTPUT TEMPLATE REQUIREMENT (MUST MATCH THE CTU/CLT STRUCTURE WHILE ADAPTING CONTENT TO THE GIVEN SUBJECT/TOPIC):
- The lesson plan must follow the CTU Danao “Detailed Lesson Plan in Grade X (CLT Approach)” structure and headings, but all examples, situations, texts, and tasks must be appropriate for the requested subject and topic.
- The following headings MUST appear in the appropriate fields exactly as written:
  - In 'objectives': "I. Learning Objectives" then the standard CTU objectives lead-in sentence, then Knowledge/Skill/Attitude/Values lines that are SPECIFIC to the subject and topic.
  - In 'subjectMatter': start with "II. Content" then include:
    "Topic:", "References:" (with 2–4 realistic references for this subject/topic), and "Learning Materials:".
  - In 'procedure.activity': begin with "I. Preliminaries (5 minutes):" then preliminaries (greetings, prayer, classroom management, attendance, grouping, simple review) that make sense for this subject. Then "Review Questions" and "Possible Answer/s" that review prior knowledge related to the topic. Then "Follow-up Questions". Then "II. Procedure" and "A. Motivational Activity (X minutes):" with "Mechanics of the Game/Activity", "Sample Prompts or Situations", and "Check-up Question / Scaffolding Question / Possible Answers" tailored to the topic.
  - In 'procedure.analysis': include "B. Activity (X minutes):" and "C. Analysis and Abstract (X minutes):" with "Processing Questions" and "Possible Answer" that help learners discover and articulate the key concept for this topic. You may include short comparison tables, prior-knowledge checks, clarifying misconceptions, and practice rounds, but they must be about the requested topic.
  - In 'procedure.application': include "D. Application (X minutes):" with detailed "Mechanics of the Activity", 3–5 sample tasks/situations aligned to the topic, an "Analytic Rubrics:" MARKDOWN TABLE for the application task, and "Processing Questions" asking learners to reflect on their performance and learning.
  - In 'assessment': include "E. Assessment (X minutes):" with "Mechanics of the Assessment", "Group Assessment", "Individual Assessment", "Checking of Answers", and "Final Computation of Scores". Include BOTH:
    "Group Test Questionnaire (5 items)" AND "Individual Test Questionnaire (5 items)" with directions and 5 items each that actually assess the topic at the appropriate grade level.
    End with "Group Rubrics" as a MARKDOWN TABLE that matches what is actually assessed (e.g., accuracy, cooperation, use of target skill/content).
  - In 'assignment': include "F. Assignment (X minutes):" with a reflective or performance-based task connected to the topic, include "Parts of the Task" (similar to parts of the reflective essay in the sample but adapted to the new topic), include an "Assignment Rubric" as a MARKDOWN TABLE, then "G. Concluding Activities (X minutes):" with 5–6 "Reflection Questions:" and a concluding quote that relate directly to the lesson’s topic and values.

RUBRICS MUST BE CONNECTED:
- Every rubric criterion MUST directly evaluate outputs/behaviors that are explicitly required by the activity/assessment/assignment mechanics in this same lesson plan.
- Do NOT include generic rubric criteria that are not used in the described tasks.

CONTENT REQUIREMENTS PER FIELD:
- 'objectives': Start with 'I. Learning Objectives\\n\\nThrough varied teaching and learning activities, after the discussion, the learners, with 85% accuracy will be able to:\\n\\n'. Then list explicit objectives for Knowledge, Skill, Attitude, and Values that are truly aligned to the given subject and topic.
- 'subjectMatter': Fill topic, references, materials (e.g., PowerPoint, Worksheets, Incentives) that fit the subject and topic.
- 'procedure.activity': Use the CTU-style Preliminaries, Review Questions, and Motivational Activity, but design all questions, games, and prompts so they naturally introduce THIS topic for THIS grade and school level.
- 'procedure.analysis': Use CLT-style facilitation questions to analyze the learners’ activity work and guide them to the formal concept for THIS topic.
- 'procedure.abstraction': Present and clarify the core concept(s) for the topic, address likely misconceptions, and include short guided practice rounds specific to the topic.
- 'procedure.application': Detail a collaborative game or task where learners apply the new concept/skill from the topic. Include mechanics, sample prompts, an analytic rubric table, and processing questions aligned to that task.
- 'assessment': Detail group + individual assessments that check whether learners met the objectives, using item types appropriate to the subject (e.g., situations, problems, short responses, etc.). Provide answer keys and clear scoring.
- 'assignment': Provide a homework or performance task that extends the topic into real-life application, list its parts, and include a matching analytic rubric. End with Concluding Activities that help learners reflect on the importance of THIS topic.`;

      prompt = `Write a complete, highly-detailed, formal 4A's lesson plan using the CLT approach for a ${grade} class in ${schoolLevel} under the ${curriculum}. Subject: ${subject}. Topic: ${topic}. Ensure all objectives, activities, questions, examples, assessments, and rubrics are specifically tailored to this Subject and Topic and are appropriate for ${grade} learners. Follow the required JSON structure and narrative writing style exactly. DO NOT omit the assessment, assignment, and table rubrics.`;
      
      generationConfig.responseMimeType = "application/json";
      generationConfig.responseSchema = {
        type: Type.OBJECT,
        properties: {
          // Optional metadata (if model includes them, UI can render later)
          learningCompetency: { type: Type.STRING },
          competencyCodesTopic: { type: Type.STRING },
          quarter: { type: Type.STRING },
          week: { type: Type.STRING },
          timeAllotment: { type: Type.STRING },
          instructor: { type: Type.STRING },
          objectives: { type: Type.STRING },
          subjectMatter: {
            type: Type.OBJECT,
            properties: {
              topic: { type: Type.STRING },
              references: { type: Type.STRING },
              materials: { type: Type.STRING }
            },
            required: ["topic", "references", "materials"]
          },
          procedure: {
            type: Type.OBJECT,
            properties: {
              activity: { type: Type.STRING },
              analysis: { type: Type.STRING },
              abstraction: { type: Type.STRING },
              application: { type: Type.STRING }
            },
            required: ["activity", "analysis", "abstraction", "application"]
          },
          assessment: { type: Type.STRING },
          assignment: { type: Type.STRING }
        },
        required: ["objectives", "subjectMatter", "procedure", "assessment", "assignment"]
      };

    } else if (mode === "polish") {
      const { sectionId, content } = data;
      systemInstruction = `You are a professional educational editor who revises lesson plan content for classroom teachers. Polish the text, fix grammar, and improve clarity. You may use numbered lists (1., 2., 3.) or bullet dashes (-) formatted on new lines using \\n. STRICT RULES: Never use markdown symbols for bold or headers.`;
      prompt = `Please polish the following content for the "${sectionId}" section of a lesson plan:\n\n${content}`;
      
    } else if (mode === "refine") {
      const { selectedText, instruction, sectionId } = data;
      systemInstruction = `You are a professional educational editor helping a teacher refine specific parts of a formal lesson plan. Apply ONLY the teacher's instruction to the selected text. You may use numbered lists (1., 2., 3.) or bullet dashes (-) using \\n for line breaks. NEVER use markdown bold or headers.`;
      prompt = `This text is from the "${sectionId}" section of a lesson plan.\n\nSelected text:\n${selectedText}\n\nTeacher's instruction: ${instruction}\n\nReturn only the revised replacement text.`;
    } else {
      return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite-preview', 
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        ...generationConfig
      }
    });

    const rawText = response.text.trim();

    if (mode === "generate") {
      try {
        const parsed = JSON.parse(rawText);
        const normalized = normalizeAllStrings(parsed);
        return NextResponse.json({ result: normalized, type: "structured" });
      } catch (e) {
        console.error("JSON Parsing Error:", e);
        return NextResponse.json({ result: normalizeInlineNumberedLists(rawText), type: "raw" });
      }
    }

    return NextResponse.json({ result: normalizeInlineNumberedLists(rawText), type: "raw" });

  } catch (error) {
    console.error("Gemini API Error:", error);
    return NextResponse.json({ error: "Failed to generate content" }, { status: 500 });
  }
}