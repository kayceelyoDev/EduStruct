"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Copy, Download, Loader2, Sparkles, Edit3, FileText,
  File as FileIcon, CheckCheck, X, Wand2, Plus, Trash2, 
  ChevronUp, ChevronDown, ListPlus, LayoutGrid, PlusCircle, MinusCircle, 
  GripVertical, Library, Shapes
} from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, BorderStyle, ShadingType, AlignmentType,
} from "docx";
import { saveAs } from "file-saver";

// ─── Preset quick-action chips ────────────────────────────────────────────────
const QUICK_ACTIONS = [
  "Make this shorter",
  "Simplify language",
  "Make more formal",
  "Add example",
  "Expand idea",
];

// ─── Markdown Table Helpers ─────────────────────────────
function isMarkdownTableRow(line) {
  const t = (line ?? "").trim();
  if (!t) return false;
  const pipeCount = (t.match(/\|/g) || []).length;
  if (pipeCount < 2) return false;
  return t.startsWith("|") || (t.includes("|") && !t.startsWith("- "));
}

function parseContentWithTables(text) {
  if (!text) return [{ type: 'text', content: '' }];
  const lines = text.split('\n');
  const blocks = [];
  let textBuffer = [];
  let tableRows = [];

  const flushText = () => {
    if (textBuffer.length > 0) {
      blocks.push({ type: 'text', content: textBuffer.join('\n') });
      textBuffer = [];
    }
  };

  const flushTable = () => {
    if (tableRows.length > 0) {
      const parseRow = (r) => {
        let cols = r.split('|');
        if (cols[0].trim() === '') cols.shift();
        if (cols.length > 0 && cols[cols.length - 1].trim() === '') cols.pop();
        return cols.map(c => c.trim());
      };
      const headers = parseRow(tableRows[0]);
      const hasSeparator = tableRows.length > 1 && tableRows[1].includes('---');
      const startIdx = hasSeparator ? 2 : 1;
      const bodyRows = tableRows.slice(startIdx).map(parseRow);
      blocks.push({ type: 'table', headers, bodyRows });
      tableRows = [];
    }
  };

  for (const line of lines) {
    if (isMarkdownTableRow(line)) {
      flushText();
      tableRows.push(line.trim());
    } else {
      flushTable();
      textBuffer.push(line);
    }
  }
  flushText();
  flushTable();
  return blocks;
}

function buildMarkdownTable(headers, bodyRows) {
  if (!headers || headers.length === 0) return "";
  const normalizeRow = (row) => headers.map((_, i) => (row?.[i] ?? "").trim());
  const headerLine = `| ${normalizeRow(headers).map(c => c || " ").join(" | ")} |`;
  const sepLine = `| ${headers.map(() => "---").join(" | ")} |`;
  const bodyLines = bodyRows.map((r) => `| ${normalizeRow(r).map(c => c || " ").join(" | ")} |`);
  return [headerLine, sepLine, ...bodyLines].join("\n");
}

function blocksToMarkdown(blocks) {
  return blocks.map(b => {
    if (b.type === 'table') return buildMarkdownTable(b.headers, b.bodyRows);
    return b.content;
  }).join('\n\n').trim();
}

function renderFormattedText(text) {
  if (!text) return null;
  const blocks = parseContentWithTables(text);
  
  return (
    <div className="space-y-4">
      {blocks.map((block, idx) => {
        if (block.type === 'text') {
          return <div key={idx} className="whitespace-pre-wrap leading-relaxed text-slate-600 text-sm">{block.content}</div>;
        } else if (block.type === 'table') {
          return (
            <div key={idx} className="my-4 overflow-x-auto rounded-lg border border-slate-200">
              <table className="min-w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    {block.headers.map((h, i) => (
                      <th key={i} className="px-4 py-2 font-semibold text-slate-700 border-r border-slate-200 last:border-0">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.bodyRows.map((row, rIdx) => (
                    <tr key={rIdx} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-4 py-3 text-slate-600 border-r border-slate-100 last:border-0 align-top whitespace-pre-wrap">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
      })}
    </div>
  );
}

function TableBlockEditor({ block, onChange, onSetSelection, currentSel }) {
  const { headers, bodyRows } = block;
  const update = (h, b) => onChange({ ...block, headers: h, bodyRows: b });

  const handleHeaderChange = (i, val) => {
    const next = [...headers];
    next[i] = val;
    update(next, bodyRows);
  };

  const handleCellChange = (r, c, val) => {
    const nextBody = bodyRows.map((row, ri) => 
      ri === r ? row.map((cell, ci) => (ci === c ? val : cell)) : row
    );
    update(headers, nextBody);
  };

  const addRow = (idx) => {
    const next = [...bodyRows];
    next.splice(idx + 1, 0, new Array(headers.length).fill(""));
    update(headers, next);
  };

  const removeRow = (idx) => {
    if (bodyRows.length <= 1) return;
    const next = bodyRows.filter((_, i) => i !== idx);
    update(headers, next);
  };

  const addCol = (idx) => {
    const nextH = [...headers];
    nextH.splice(idx + 1, 0, "Header");
    const nextB = bodyRows.map(row => {
      const nextR = [...row];
      nextR.splice(idx + 1, 0, "");
      return nextR;
    });
    update(nextH, nextB);
  };

  const removeCol = (idx) => {
    if (headers.length <= 1) return;
    const nextH = headers.filter((_, i) => i !== idx);
    const nextB = bodyRows.map(row => row.filter((_, i) => i !== idx));
    update(nextH, nextB);
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden my-4">
      <div className="px-4 py-2 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
         <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Table Editor</span>
         <div className="flex items-center gap-3">
            <button onClick={() => addCol(headers.length - 1)} className="text-[10px] text-emerald-600 hover:text-emerald-700 font-semibold">+ Column</button>
            <button onClick={() => addRow(bodyRows.length - 1)} className="text-[10px] text-emerald-600 hover:text-emerald-700 font-semibold">+ Row</button>
         </div>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {headers.map((h, i) => (
                <th key={i} className="p-2 border-r border-slate-100 min-w-[120px] relative group/header">
                  <div className="flex items-center gap-1">
                    <input 
                      value={h}
                      onChange={(e) => handleHeaderChange(i, e.target.value)}
                      className="w-full bg-transparent font-semibold text-xs text-slate-700 outline-none p-1 rounded"
                    />
                    <button onClick={() => removeCol(i)} className="opacity-0 group-hover/header:opacity-100 p-1 text-slate-300 hover:text-red-500 transition-opacity">
                      <X className="w-3 h-3"/>
                    </button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bodyRows.map((row, rIdx) => (
              <tr key={rIdx} className="border-b border-slate-100 last:border-0 group/row">
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="p-2 border-r border-slate-100 align-top relative">
                    <textarea 
                      value={cell}
                      onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                      onMouseUp={(e) => {
                        const start = e.target.selectionStart;
                        const end = e.target.selectionEnd;
                        if (start !== end) {
                          onSetSelection(cell.substring(start, end), start, end, rIdx, cIdx);
                        }
                      }}
                      className="w-full min-h-[60px] bg-transparent text-xs text-slate-600 outline-none p-2 rounded resize-y"
                      placeholder="Type content..."
                    />
                    {cIdx === headers.length - 1 && (
                      <div className="absolute top-1 right-1 opacity-0 group-hover/row:opacity-100 flex gap-1">
                        <button onClick={() => addRow(rIdx)} className="p-1 bg-white border border-slate-200 rounded text-slate-400 hover:text-blue-500"><Plus className="w-3 h-3"/></button>
                        <button onClick={() => removeRow(rIdx)} className="p-1 bg-white border border-slate-200 rounded text-slate-400 hover:text-red-500"><Trash2 className="w-3 h-3"/></button>
                      </div>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function EditableCell({ value, onChange, sectionId }) {
  const [editing, setEditing] = useState(false);
  const [blocks, setBlocks] = useState([]);
  const [sel, setSel] = useState(null); 
  const [customInput, setCustomInput] = useState("");
  const [refining, setRefining] = useState(false);
  const [preview, setPreview] = useState(null); 

  useEffect(() => {
    if (editing) setBlocks(parseContentWithTables(value));
  }, [editing, value]);

  const handleBlockChange = (idx, nextBlock) => {
    const nextBlocks = [...blocks];
    nextBlocks[idx] = nextBlock;
    setBlocks(nextBlocks);
    setPreview(null);
  };

  const addBlock = (idx, type) => {
    const nextBlocks = [...blocks];
    if (type === 'text') nextBlocks.splice(idx + 1, 0, { type: 'text', content: '' });
    else nextBlocks.splice(idx + 1, 0, { type: 'table', headers: ["Criteria", "Score"], bodyRows: [["", ""]] });
    setBlocks(nextBlocks);
  };

  const removeBlock = (idx) => {
    if (blocks.length <= 1) return;
    setBlocks(blocks.filter((_, i) => i !== idx));
  };

  const runInstruction = async (instruction) => {
    if (!instruction.trim() || !sel) return;
    setRefining(true);
    setPreview(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "refine", data: { sectionId, selectedText: sel.text, instruction } }),
      });
      const data = await res.json();
      if (data.result) setPreview(data.result);
    } catch (e) { console.error(e); }
    finally { setRefining(false); }
  };

  const applyAiResult = (mode) => {
    if (!preview || !sel) return;
    const { blockIdx, rowIdx, colIdx, start, end } = sel;
    const nextBlocks = [...blocks];
    const block = { ...nextBlocks[blockIdx] };
    const updateContent = (old) => {
      if (mode === 'replace') return old.substring(0, start) + preview + old.substring(end);
      return old.substring(0, end) + "\n" + preview + old.substring(end);
    };
    if (block.type === 'text') block.content = updateContent(block.content);
    else {
      const nextRows = [...block.bodyRows];
      const nextRow = [...nextRows[rowIdx]];
      nextRow[colIdx] = updateContent(nextRow[colIdx]);
      nextRows[rowIdx] = nextRow;
      block.bodyRows = nextRows;
    }
    nextBlocks[blockIdx] = block;
    setBlocks(nextBlocks);
    setSel(null);
    setPreview(null);
  };

  if (!editing) {
    return (
      <div 
        className="group relative cursor-text text-sm p-4 rounded-lg hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100" 
        onClick={() => setEditing(true)} 
      >
        {renderFormattedText(value)}
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 text-slate-400">
           <Edit3 className="w-4 h-4" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative space-y-4 bg-white p-5 rounded-xl border border-emerald-100 shadow-sm animate-in fade-in zoom-in duration-200">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-1 text-left">
        <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-tight">Editing Section</h3>
        <div className="flex gap-2">
           <button onClick={() => setEditing(false)} className="text-xs text-slate-400 hover:text-slate-600 font-medium px-2 py-1">Cancel</button>
           <button onClick={() => { onChange(blocksToMarkdown(blocks)); setEditing(false); }} className="text-xs bg-slate-900 text-white px-4 py-1.5 rounded-lg hover:bg-slate-800 font-semibold">Done</button>
        </div>
      </div>

      <div className="space-y-4">
        {blocks.map((block, idx) => (
          <div key={idx} className="relative group/block text-left">
            {block.type === 'text' ? (
              <textarea 
                autoFocus={blocks.length === 1 && !block.content}
                className="w-full text-sm text-slate-700 border border-slate-200 rounded-lg p-3 min-h-[100px] outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-50 transition-all font-sans"
                value={block.content}
                onChange={(e) => handleBlockChange(idx, { ...block, content: e.target.value })}
                onMouseUp={(e) => {
                   const start = e.target.selectionStart;
                   const end = e.target.selectionEnd;
                   if (start !== end) setSel({ text: block.content.substring(start, end), start, end, blockIdx: idx });
                }}
                placeholder="Write content here..."
              />
            ) : (
              <TableBlockEditor 
                block={block} 
                onChange={(next) => handleBlockChange(idx, next)}
                onSetSelection={(text, start, end, r, c) => setSel({ text, start, end, blockIdx: idx, rowIdx: r, colIdx: c })}
              />
            )}
            <div className="flex justify-center gap-2 opacity-0 group-hover/block:opacity-100 transition-all py-1">
               <button onClick={() => addBlock(idx, 'text')} className="text-[10px] text-slate-400 hover:text-emerald-500 font-semibold">+ Text</button>
               <button onClick={() => addBlock(idx, 'table')} className="text-[10px] text-slate-400 hover:text-emerald-500 font-semibold">+ Table</button>
               {blocks.length > 1 && <button onClick={() => removeBlock(idx)} className="text-[10px] text-slate-400 hover:text-red-500 font-semibold">Delete</button>}
            </div>
          </div>
        ))}
      </div>

      {sel && !preview && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/20 p-4 animate-in slide-in-from-bottom-2 shadow-sm">
            <div className="flex items-center justify-between mb-3 text-left">
              <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider flex items-center gap-1.5 leading-none">
                <Sparkles className="w-3 h-3" /> Selection Reference
              </span>
              <button onClick={() => setSel(null)} className="text-slate-300 hover:text-slate-500 transition-colors"><X className="w-3 h-3" /></button>
            </div>
            
            <div className="bg-white border border-emerald-50 rounded-lg p-3 text-xs text-slate-500 italic mb-4 leading-relaxed border-l-2 border-l-emerald-200">
               "{sel.text}"
            </div>

            <div className="flex flex-wrap gap-2 mb-4">
              {QUICK_ACTIONS.map((action) => (
                <button key={action} disabled={refining} onClick={() => runInstruction(action)}
                  className="text-xs bg-white border border-emerald-200 px-3 py-1.5 rounded-full text-emerald-700 hover:bg-emerald-600 hover:text-white transition-all">
                  {action}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={customInput} onChange={(e) => setCustomInput(e.target.value)} placeholder="How else can I help?"
                className="flex-1 text-xs border border-emerald-200 rounded-lg px-3 outline-none focus:ring-2 focus:ring-emerald-100" />
              <button disabled={refining || !customInput} onClick={() => runInstruction(customInput)}
                className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-xs font-semibold">
                {refining ? <Loader2 className="w-4 h-4 animate-spin"/> : <Sparkles className="w-4 h-4"/>}
              </button>
            </div>
        </div>
      )}

      {sel && preview && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/30 p-4 animate-in zoom-in-95 text-left">
            <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-2">Refined Result</div>
            <div className="text-xs text-slate-700 leading-relaxed mb-4">{preview}</div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => applyAiResult('insert')} className="text-xs text-slate-500 font-medium px-3 py-1">Insert After</button>
              <button onClick={() => applyAiResult('replace')} className="text-xs bg-emerald-600 text-white px-4 py-1.5 rounded-lg font-semibold">Replace</button>
            </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function Home() {
  const [mode, setMode] = useState("auto");
  const [curriculum, setCurriculum] = useState("MATATAG Curriculum");
  const [schoolLevel, setSchoolLevel] = useState("Junior High School");
  const [grade, setGrade] = useState("Grade 9");
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState(null);
  const [editablePlan, setEditablePlan] = useState(null);

  const [polishContent, setPolishContent] = useState({ Objectives: "", "Subject Matter": "", Procedure: "", Assessment: "", Assignment: "" });
  const [polishingSection, setPolishingSection] = useState(null);

  // ─── Persistence ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const saved = localStorage.getItem("edu_plan_state");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.mode) setMode(parsed.mode);
        if (parsed.curriculum) setCurriculum(parsed.curriculum);
        if (parsed.schoolLevel) setSchoolLevel(parsed.schoolLevel);
        if (parsed.grade) setGrade(parsed.grade);
        if (parsed.subject) setSubject(parsed.subject);
        if (parsed.topic) setTopic(parsed.topic);
        if (parsed.generatedPlan) setGeneratedPlan(parsed.generatedPlan);
        if (parsed.editablePlan) setEditablePlan(parsed.editablePlan);
        if (parsed.polishContent) setPolishContent(parsed.polishContent);
      } catch (e) { console.error("Failed to load saved state", e); }
    }
  }, []);

  useEffect(() => {
    const state = { mode, curriculum, schoolLevel, grade, subject, topic, generatedPlan, editablePlan, polishContent };
    localStorage.setItem("edu_plan_state", JSON.stringify(state));
  }, [mode, curriculum, schoolLevel, grade, subject, topic, generatedPlan, editablePlan, polishContent]);

  const gradeOptions = {
    "Elementary": ["Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5", "Grade 6"],
    "Junior High School": ["Grade 7", "Grade 8", "Grade 9", "Grade 10"],
    "Senior High School": ["Grade 11", "Grade 12"],
  };
  const handleSchoolLevelChange = (newLevel) => {
    setSchoolLevel(newLevel);
    setGrade(gradeOptions[newLevel][0]);
  };

  const handleGenerate = async () => {
    if (!subject || !topic) return;
    setIsLoading(true); setGeneratedPlan(null); setEditablePlan(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "generate", data: { curriculum, schoolLevel, grade, subject, topic } }),
      });
      const data = await res.json();
      setGeneratedPlan(data);
      if (data.type === "structured") setEditablePlan({ ...data.result });
    } catch (e) { alert("Generation failed"); }
    finally { setIsLoading(false); }
  };

  const handlePolish = async (section) => {
    if (!polishContent[section]) return;
    setPolishingSection(section);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "polish", data: { sectionId: section, content: polishContent[section] } }),
      });
      const data = await res.json();
      if (data.result) setPolishContent((p) => ({ ...p, [section]: data.result }));
    } catch (e) { alert("Polishing failed"); }
    finally { setPolishingSection(null); }
  };

  const updateField = (path, value) => {
    setEditablePlan((prev) => {
      const next = { ...prev };
      if (path.includes(".")) {
        const [parent, child] = path.split(".");
        next[parent] = { ...next[parent], [child]: value };
      } else next[path] = value;
      return next;
    });
  };

  const buildRows = (plan) => [
    ["I. OBJECTIVES", plan.objectives],
    ["II. SUBJECT MATTER", `Topic: ${plan.subjectMatter?.topic}\n\nReferences: ${plan.subjectMatter?.references}\n\nMaterials: ${plan.subjectMatter?.materials}`],
    ["III. PROCEDURE", ""],
    ["  A. Activity", plan.procedure?.activity],
    ["  B. Analysis", plan.procedure?.analysis],
    ["  C. Abstraction", plan.procedure?.abstraction],
    ["  D. Application", plan.procedure?.application],
    ["IV. ASSESSMENT", plan.assessment],
    ["V. ASSIGNMENT", plan.assignment],
  ];

  const planToText = () => {
    const src = editablePlan || (generatedPlan?.type === "raw" ? null : generatedPlan?.result);
    if (!src) return generatedPlan?.result ?? "";
    return buildRows(src).map(([l, c]) => c ? `${l}\n${c}` : l).join("\n\n");
  };

  const handleCopy = (text) => {
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => alert("Copied to clipboard!"))
        .catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
  };

  const fallbackCopy = (text) => {
    try {
      const textArea = document.createElement("textarea");
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
      alert("Copied to clipboard!");
    } catch (err) {
      alert("Copy failed. Please select and copy manually.");
    }
  };

  const exportToTxt = (text, filename) => {
    const el = document.createElement("a");
    el.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    el.download = filename;
    document.body.appendChild(el); el.click(); document.body.removeChild(el);
  };

  // ─── PDF EXPORT WITH NESTED TABLE SUPPORT ────────────────────────────────
  const getExportData = (plan) => {
    if (plan) return plan;
    if (mode === "polish") {
      return {
        objectives: polishContent.Objectives,
        subjectMatter: { topic: polishContent["Subject Matter"], references: "", materials: "" },
        procedure: { activity: polishContent.Procedure, analysis: "", abstraction: "", application: "" },
        assessment: polishContent.Assessment,
        assignment: polishContent.Assignment
      };
    }
    return null;
  };

  const exportToPdf = (plan, filename) => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageWidth = 210;
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 10; // Reduced margin for more space
    const firstColWidth = 35; // Narrower label column
    const secondColWidth = pageWidth - (margin * 2) - firstColWidth;
    const tableWidth = firstColWidth + secondColWidth;


    const exportPlan = getExportData(plan);
    if (!exportPlan) { doc.save(filename); return; }

    doc.setFontSize(14); doc.setFont("helvetica", "bold");
    doc.text("DETAILED LESSON PLAN", 105, 15, { align: "center" });
    doc.setFontSize(9); doc.setFont("helvetica", "normal");
    doc.text(`Subject: ${subject}   |   Level: ${schoolLevel} (${grade})   |   Curriculum: ${curriculum}`, 105, 22, { align: "center" });
    doc.text(`Topic: ${topic}`, 105, 27, { align: "center" });
    
    let currentY = 32;


    // Table settings shared across all sections for consistency
    const commonTableConfig = {
      styles: {
        font: "helvetica",
        fontSize: 9.5,
        cellPadding: 3,
        lineColor: [0, 0, 0],
        lineWidth: 0.2,
        overflow: "linebreak",
        halign: "left",
        valign: "top",
      },
      columnStyles: {
        0: { cellWidth: firstColWidth, fontStyle: "bold", halign: "left", valign: "top" },
        1: { cellWidth: secondColWidth, halign: "left", valign: "top" },
      },
      margin: { left: margin, right: margin },
      tableWidth: tableWidth,
    };

    const NESTED_PADDING = 1.2; // mm inside the content cell

    const buildNestedPdfConfig = (nestedWidth, block) => {
      const numCols = block.headers.length || 1;
      if (numCols === 1) {
        return {
          head: [block.headers],
          body: block.bodyRows,
          styles: {
            font: "helvetica",
            fontSize: 8,
            cellPadding: 2,
            lineColor: [150, 150, 150],
            lineWidth: 0.1,
            overflow: "linebreak",
            halign: "left",
            valign: "top",
          },
          headStyles: {
            fillColor: [240, 240, 240],
            textColor: [0, 0, 0],
            fontStyle: "bold",
            halign: "center",
            valign: "middle",
          },
          tableWidth: nestedWidth,
        };
      }

      const criteriaWidth = nestedWidth * 0.32;
      const ratingWidth = (nestedWidth - criteriaWidth) / (numCols - 1);
      const columnStyles = {};
      columnStyles[0] = { cellWidth: criteriaWidth, halign: "left", valign: "top" };
      for (let i = 1; i < numCols; i++) {
        columnStyles[i] = { cellWidth: ratingWidth, halign: "left", valign: "top" };
      }

      return {
        head: [block.headers],
        body: block.bodyRows,
        styles: {
          font: "helvetica",
          fontSize: 8,
          cellPadding: 2,
          lineColor: [150, 150, 150],
          lineWidth: 0.1,
          overflow: "linebreak",
          halign: "left",
          valign: "top",
        },
        headStyles: {
          fillColor: [240, 240, 240],
          textColor: [0, 0, 0],
          fontStyle: "bold",
          halign: "center",
          valign: "middle",
        },
        tableWidth: nestedWidth,
        columnStyles,
      };
    };

    const measureNestedTableHeight = (nestedWidth, block) => {
      const tmp = new jsPDF({ unit: "mm", format: "a4" });
      const cfg = buildNestedPdfConfig(nestedWidth, block);
      autoTable(tmp, {
        startY: 10,
        margin: { left: 10, right: 10 },
        ...cfg,
      });
      const endY = tmp.lastAutoTable?.finalY ?? 10;
      return Math.max(0, endY - 10);
    };

    autoTable(doc, {
      ...commonTableConfig,
      startY: currentY,
      head: [["Section", "Content"]],
      body: [], 
      headStyles: { fillColor: [245, 245, 245], textColor: [0, 0, 0], fontStyle: "bold", lineColor: [0, 0, 0], lineWidth: 0.3, halign: 'left' },
    });

    currentY = doc.lastAutoTable.finalY;

    buildRows(exportPlan).forEach(([label, content]) => {
      if (label === "III. PROCEDURE") {
        autoTable(doc, {
          ...commonTableConfig,
          startY: currentY,
          body: [[{ content: "III. PROCEDURE — 4A's", colSpan: 2, styles: { fontStyle: "bold", halign: "left", fillColor: [240, 240, 240] } }]],
        });
        currentY = doc.lastAutoTable.finalY + 0.5;
        return;
      }

      const blocks = parseContentWithTables(content || "");
      
      blocks.forEach((block, index) => {
        if (block.type === 'text') {
           const leftLabel = index === 0 ? label : "";
           if (!block.content.trim() && index > 0) return;
           
           autoTable(doc, {
             ...commonTableConfig,
             startY: currentY,
             body: [[leftLabel, block.content]],
             showHead: false,
           });
           currentY = doc.lastAutoTable.finalY;
        } else if (block.type === 'table') {
          const leftLabel = index === 0 ? label : "";
          const nestedWidth = secondColWidth - NESTED_PADDING * 2;
          const nestedHeight = measureNestedTableHeight(nestedWidth, block);
          const minRowHeight = nestedHeight + NESTED_PADDING * 2;

          const remaining = pageHeight - margin - currentY;
          if (minRowHeight > remaining) {
            doc.addPage();
            currentY = margin;
          }

          autoTable(doc, {
            ...commonTableConfig,
            startY: currentY,
            showHead: false,
            body: [[leftLabel, { __nestedTable: block }]],
            didParseCell: (data) => {
              if (
                data.section === "body" &&
                data.column.index === 1 &&
                data.cell.raw &&
                data.cell.raw.__nestedTable
              ) {
                data.cell.styles.minCellHeight = Math.max(
                  data.cell.styles.minCellHeight || 0,
                  minRowHeight
                );
              }
            },
            didDrawCell: (data) => {
              if (
                data.section === "body" &&
                data.column.index === 1 &&
                data.cell.raw &&
                data.cell.raw.__nestedTable
              ) {
                const b = data.cell.raw.__nestedTable;
                const x = data.cell.x + NESTED_PADDING;
                const y = data.cell.y + NESTED_PADDING;
                const w = data.cell.width - NESTED_PADDING * 2;

                const cfg = buildNestedPdfConfig(w, b);
                autoTable(doc, {
                  startY: y,
                  margin: { left: x, right: margin },
                  ...cfg,
                });
              }
            },
          });
          currentY = doc.lastAutoTable.finalY + 1;
        }
      });
    });
    doc.save(filename);
  };

  const exportToDocx = async (plan, filename) => {
    const border = { style: BorderStyle.SINGLE, size: 6, color: "000000" };
    const cellBorders = { top: border, bottom: border, left: border, right: border };
    
    const exportPlan = getExportData(plan);
    if (!exportPlan) return;

    const OUTER_TABLE_WIDTH = 9500;
    const FIRST_COL_WIDTH = 2500;
    const SECOND_COL_WIDTH = 7000;

    const makeCell = (content, bold = false, shade = false, colSpan = 1) => {
      let children = [];
      if (typeof content === 'string') {
        children = [new Paragraph({ 
          alignment: AlignmentType.JUSTIFIED,
          children: [new TextRun({ text: content ?? "", bold, font: "Calibri", size: 20 })] 
        })];
      } else if (Array.isArray(content)) {
        children = content;
      }
      return new TableCell({
        borders: cellBorders,
        columnSpan: colSpan,
        width: { size: colSpan === 1 ? (bold && !shade ? FIRST_COL_WIDTH : (colSpan === 2 ? OUTER_TABLE_WIDTH : SECOND_COL_WIDTH)) : OUTER_TABLE_WIDTH, type: WidthType.DXA },
        shading: shade ? { type: ShadingType.CLEAR, fill: "F5F5F5" } : undefined,
        children: children,
        verticalAlign: AlignmentType.TOP,
        margins: { top: 100, bottom: 100, left: 100, right: 100 },
      });
    };

    let tableRows = [new TableRow({ children: [makeCell("Section", true, true), makeCell("Content", true, true)] })];
    
    buildRows(exportPlan).forEach(([label, content]) => {
      if (label === "III. PROCEDURE") {
        tableRows.push(new TableRow({ children: [makeCell("III. PROCEDURE — 4A's", true, true, 2)] }));
      } else {
        const blocks = parseContentWithTables(content ?? "");
        const contentChildren = [];
        
        blocks.forEach(block => {
          if (block.type === 'text') {
            if (block.content.trim()) {
              block.content.split('\n').forEach(line => {
                contentChildren.push(new Paragraph({ 
                  alignment: AlignmentType.JUSTIFIED,
                  children: [new TextRun({ text: line, font: "Calibri", size: 20 })] 
                }));
              });
            }
          } else if (block.type === 'table') {
            const nestedRows = [];
            const numCols = block.headers.length;
            const NESTED_TOTAL = 6800;
            const NESTED_FIRST = 2200;
            const NESTED_REST = Math.floor((NESTED_TOTAL - NESTED_FIRST) / (numCols - 1));
            const nestedColWidths = [NESTED_FIRST];
            for (let i = 1; i < numCols; i++) nestedColWidths.push(NESTED_REST);

            nestedRows.push(new TableRow({
              children: block.headers.map((h, i) => new TableCell({
                width: { size: nestedColWidths[i], type: WidthType.DXA },
                shading: { type: ShadingType.CLEAR, fill: "E0E0E0" },
                borders: { top: border, bottom: border, left: border, right: border },
                children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, font: "Calibri", size: 18 })] })]
              }))
            }));

            block.bodyRows.forEach(row => {
              nestedRows.push(new TableRow({
                children: row.map((c, i) => new TableCell({
                  width: { size: nestedColWidths[i], type: WidthType.DXA },
                  borders: { top: border, bottom: border, left: border, right: border },
                  children: [new Paragraph({ 
                    alignment: AlignmentType.JUSTIFIED,
                    children: [new TextRun({ text: c, font: "Calibri", size: 18 })] 
                  })]
                }))
              }));
            });

            contentChildren.push(new Table({ 
              width: { size: NESTED_TOTAL, type: WidthType.DXA }, 
              columnWidths: nestedColWidths,
              rows: nestedRows 
            }));
            contentChildren.push(new Paragraph({ text: "" })); 
          }
        });

        tableRows.push(new TableRow({ 
          children: [
            new TableCell({
              width: { size: FIRST_COL_WIDTH, type: WidthType.DXA },
              borders: cellBorders,
              children: [new Paragraph({ children: [new TextRun({ text: label, bold: true, font: "Calibri", size: 20 })] })]
            }),
            makeCell(contentChildren)
          ] 
        }));
      }
    });

    const docFile = new Document({
      sections: [{
        properties: { page: { margin: { top: 720, right: 720, bottom: 720, left: 720 } } },
        children: [
          new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "DETAILED LESSON PLAN", bold: true, size: 28, font: "Calibri" })] }),
          new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Subject: ${subject}  |  Level: ${schoolLevel} (${grade})  |  Curriculum: ${curriculum}`, size: 20, font: "Calibri" })] }),
          new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Topic: ${topic}`, size: 20, font: "Calibri" })] }),
          new Paragraph({ text: "" }),
          new Table({ 
            width: { size: OUTER_TABLE_WIDTH, type: WidthType.DXA }, 
            columnWidths: [FIRST_COL_WIDTH, SECOND_COL_WIDTH],
            rows: tableRows 
          }),
        ],
      }],
    });
    saveAs(await Packer.toBlob(docFile), filename);
  };

  const ActionButtons = ({ plan }) => (
    <div className="flex flex-wrap items-center gap-2">
      <button 
        onClick={() => handleCopy(planToText())} 
        className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:border-slate-300 transition-all active:scale-95 shadow-sm"
        title="Copy to clipboard"
      >
        <Copy className="w-3.5 h-3.5" />
        <span className="hidden md:inline">Copy</span>
      </button>
      
      <button 
        onClick={() => exportToTxt(planToText(), "LessonPlan.txt")} 
        className="flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-all active:scale-95 shadow-sm"
      >
        <FileText className="w-3.5 h-3.5 text-slate-500" />
        <span>.TXT</span>
      </button>

      <button 
        onClick={() => exportToPdf(plan, "LessonPlan.pdf")} 
        className="flex items-center gap-2 px-3 py-2 bg-rose-50 border border-rose-100 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-all active:scale-95 shadow-sm"
      >
        <FileIcon className="w-3.5 h-3.5 text-rose-500" />
        <span>PDF</span>
      </button>

      <button 
        onClick={() => exportToDocx(plan, "LessonPlan.docx")} 
        className="flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-100 rounded-xl text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-all active:scale-95 shadow-sm"
      >
        <Download className="w-3.5 h-3.5 text-blue-500" />
        <span>Word</span>
      </button>
    </div>
  );

  const renderStructuredPlan = () => {
    const p = editablePlan;
    const Card = ({ label, field, value }) => (
      <div className="bg-white rounded-xl border border-slate-100 flex flex-col md:flex-row min-h-[60px] text-left">
        <div className="w-full md:w-48 p-4 bg-slate-50/50 border-b md:border-b-0 md:border-r border-slate-100">
           <span className="text-[10px] font-bold text-slate-400 block uppercase mb-1">{label.split('.')[0]}</span>
           <span className="text-xs font-semibold text-slate-700">{label.includes('.') ? label.split('.').slice(1).join('.') : label}</span>
        </div>
        <div className="flex-1">
          <EditableCell value={value} sectionId={label} onChange={(v) => updateField(field, v)} />
        </div>
      </div>
    );
    return (
      <div className="space-y-6">
        <Card label="I. OBJECTIVES" field="objectives" value={p.objectives} />
          <div className="bg-white rounded-xl border border-slate-100 p-0 overflow-hidden text-left">
           {[{ k: "Topic", p: "subjectMatter.topic", v: p.subjectMatter?.topic }, { k: "References", p: "subjectMatter.references", v: p.subjectMatter?.references }, { k: "Materials", p: "subjectMatter.materials", v: p.subjectMatter?.materials }].map(({ k, p: path, v }) => (
             <div key={k} className="flex flex-col md:flex-row border-b last:border-0 border-slate-100">
               <div className="w-full md:w-48 p-4 bg-slate-50/50 border-b md:border-b-0 md:border-r border-slate-100">
                 <span className="text-xs font-semibold text-slate-600">Material / {k}</span>
               </div>
               <div className="flex-1"><EditableCell value={v} sectionId={`SM/${k}`} onChange={(val) => updateField(path, val)} /></div>
             </div>
           ))}
        </div>
        <div className="text-xs font-bold text-slate-400 uppercase tracking-widest py-2 text-left px-4 italic">— Procedure (4A&apos;s)</div>
        <Card label="A. ACTIVITY" field="procedure.activity" value={p.procedure?.activity} />
        <Card label="B. ANALYSIS" field="procedure.analysis" value={p.procedure?.analysis} />
        <Card label="C. ABSTRACTION" field="procedure.abstraction" value={p.procedure?.abstraction} />
        <Card label="D. APPLICATION" field="procedure.application" value={p.procedure?.application} />
        <Card label="IV. ASSESSMENT" field="assessment" value={p.assessment} />
        <Card label="V. ASSIGNMENT" field="assignment" value={p.assignment} />
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-white bg-[radial-gradient(#f1f5f9_1px,transparent_1px)] [background-size:20px_20px]">
      <header className="sticky top-0 z-[60] bg-white/80 backdrop-blur-md border-b border-slate-100 px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
           <div className="w-9 h-9 bg-slate-900 rounded-xl flex items-center justify-center shadow-lg shadow-slate-200">
             <Library className="w-5 h-5 text-emerald-400" />
           </div>
           <div>
             <span className="font-black text-slate-900 tracking-tighter text-lg block leading-none">EduStruct</span>
             <span className="text-[9px] font-bold text-emerald-600 uppercase tracking-widest">Architect of Learning</span>
           </div>
        </div>
        <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
           {[["auto", "Generator"], ["polish", "Polisher"]].map(([v, l]) => (
             <button key={v} onClick={() => setMode(v)} className={`text-[10px] font-bold px-4 py-1.5 rounded-md transition-all uppercase ${mode === v ? "bg-white text-slate-900 shadow-sm" : "text-slate-400 hover:text-slate-600"}`}>{l}</button>
           ))}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12 md:py-20 text-center relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-12 bg-gradient-to-b from-emerald-200 to-transparent" />
        <h1 className="text-4xl md:text-6xl font-black text-slate-900 mb-6 tracking-tighter">Structured lessons,<br/><span className="text-emerald-600">built effortlessly.</span></h1>
        <p className="text-slate-500 text-sm md:text-base mb-12 max-w-lg mx-auto leading-relaxed font-semibold">The architectural framework for modern educators.</p>
        
        {mode === "auto" ? (
          <div className="space-y-12">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-6 text-left shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                   {[{ l: "Curriculum", v: curriculum, s: setCurriculum, o: ["MATATAG Curriculum", "K-12 DepEd Curriculum"] }, { l: "Level", v: schoolLevel, s: handleSchoolLevelChange, o: ["Elementary", "Junior High School", "Senior High School"] }, { l: "Grade", v: grade, s: setGrade, o: gradeOptions[schoolLevel] }].map(({ l, v, s, o }) => (
                     <div key={l}>
                       <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">{l}</label>
                       <select value={v} onChange={(e) => s(e.target.value)} className="w-full text-sm border-b border-slate-200 pb-2 bg-transparent outline-none focus:border-emerald-500 transition-colors">{o.map(opt => <option key={opt}>{opt}</option>)}</select>
                     </div>
                   ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                   {[{ l: "Subject", v: subject, s: setSubject, p: "e.g. English" }, { l: "Topic", v: topic, s: setTopic, p: "e.g. Grammar" }].map(({ l, v, s, p }) => (
                     <div key={l}>
                       <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">{l}</label>
                       <input value={v} onChange={(e) => s(e.target.value)} placeholder={p} className="w-full text-sm border-b border-slate-200 pb-2 bg-transparent outline-none focus:border-emerald-500 transition-colors" />
                     </div>
                   ))}
                </div>
                <button onClick={handleGenerate} disabled={isLoading || !subject || !topic} className="w-full bg-emerald-600 text-white font-bold py-4 rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 disabled:opacity-30 flex items-center justify-center gap-2">
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin"/> : <Sparkles className="w-3 h-3"/>}
                  <span>Generate Detailed Plan</span>
                </button>
            </div>
            {generatedPlan && !isLoading && (
              <div className="animate-slide-up">
                <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-100 text-left">
                  <h3 className="text-xl font-bold text-slate-800 tracking-tight">Generated Output</h3>
                  <ActionButtons plan={editablePlan || generatedPlan?.result} />
                </div>
                {generatedPlan.type === "structured" ? renderStructuredPlan() : <div className="bg-slate-50 p-6 rounded-xl text-left text-sm border border-slate-100">{generatedPlan.result}</div>}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-8 text-left animate-slide-up shadow-sm">
            <h3 className="text-xl font-bold text-slate-800 mb-2">Content Polish Studio</h3>
            <div className="space-y-6">
              {Object.keys(polishContent).map(s => (
                <div key={s} className="relative group">
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">{s}</label>
                    <button onClick={() => handlePolish(s)} className="text-[10px] font-bold text-emerald-600 uppercase tracking-wide hover:text-emerald-800 transition-colors">Polish</button>
                  </div>
                  <textarea value={polishContent[s]} onChange={(e) => setPolishContent(p => ({ ...p, [s]: e.target.value }))} className="w-full border border-slate-100 rounded-xl p-4 text-sm bg-slate-50/30 outline-none focus:border-emerald-300 min-h-[120px] transition-all" />
                  {polishingSection === s && <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] flex items-center justify-center rounded-xl"><Loader2 className="w-6 h-6 text-emerald-600 animate-spin"/></div>}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
      <footer className="py-16 border-t border-slate-100 text-center bg-slate-50/50">
         <div className="flex flex-col items-center gap-4">
           <div className="flex items-center gap-2 grayscale brightness-50 opacity-20">
             <Library className="w-4 h-4" />
             <span className="font-bold tracking-tighter">EduStruct</span>
           </div>
           <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em] leading-none">Architecting Education · {new Date().getFullYear()}</p>
         </div>
      </footer>
    </div>
  );
}