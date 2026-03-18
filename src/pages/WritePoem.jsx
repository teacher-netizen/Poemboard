import React, { useState, useEffect, useRef } from 'react';
import { syllable } from 'syllable';
import { db } from '../firebase';
import { collection, addDoc, serverTimestamp, updateDoc, doc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { Globe, Info, Loader2, Sparkles, AlertCircle, BookOpen, Star, Layers, AlignLeft, Type, PenTool, HelpCircle, CheckCircle, XCircle, Eye, EyeOff, AlertTriangle } from 'lucide-react';

const PROFANITY_LIST = ['fuck', 'shit', 'bitch', 'asshole', 'damn'];

const WritePoem = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const textareaRef = useRef(null);

  const poemTypes = [
      { id: "Free Verse", desc: "No rules. Just rhythm." },
      { id: "Haiku", desc: "5 - 7 - 5 Syllables" },
      { id: "Sonnet", desc: "14 Lines, Shakespearean" },
      { id: "Villanelle", desc: "19 Lines, Refrains" }
  ];
  
  const [poemType, setPoemType] = useState('Free Verse');
  const [title, setTitle] = useState('');
  
  const [contentFree, setContentFree] = useState('');
  const [lines, setLines] = useState(['', '', '']);
  const [villanelleLines, setVillanelleLines] = useState(Array(19).fill(''));
  
  const [isSaving, setIsSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [gradeResult, setGradeResult] = useState(null);
  const [showGrade, setShowGrade] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  const [selectionRect, setSelectionRect] = useState(null);
  const [selectedText, setSelectedText] = useState("");
  const [synonyms, setSynonyms] = useState([]);
  const [showSynonyms, setShowSynonyms] = useState(false);
  
  const [showSyllables, setShowSyllables] = useState(true);

  const haikuRules = [5, 7, 5];
  
  const villanelleRules = {
      A1: [0, 5, 11, 17], 
      A2: [2, 8, 14, 18],
      b: [1, 4, 7, 10, 13, 16]
  };

  useEffect(() => {
    if (location.state && location.state.editPoem) {
        const { title, content, type, id } = location.state.editPoem;
        setTitle(title);
        setPoemType(type);
        setEditingId(id);
        
        if (type === 'Haiku') {
            setLines(content.split('\n'));
        } else if (type === 'Villanelle') {
            const splitLines = content.split('\n');
            const padded = Array(19).fill('').map((_, i) => splitLines[i] || '');
            setVillanelleLines(padded);
        } else {
            setContentFree(content);
            setTimeout(() => adjustTextareaHeight(), 100);
        }
    }
  }, [location.state]);

  const adjustTextareaHeight = () => {
    if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  };

  useEffect(() => {
    if (poemType === 'Free Verse' || poemType === 'Sonnet') {
        adjustTextareaHeight();
    }
  }, [contentFree, poemType]);

  const getSyllableCount = (text) => syllable(text);
  
  const isRuleBroken = (index, text) => {
    if (poemType !== 'Haiku') return false;
    if (!text || text.length === 0) return false;
    return getSyllableCount(text) !== haikuRules[index];
  };

  const checkVillanelleRule = (index, text) => {
      const A1Indices = villanelleRules.A1;
      const A2Indices = villanelleRules.A2;
      
      if (A1Indices.includes(index) && index !== 0) {
          const refLine = villanelleLines[0].trim().toLowerCase();
          const currLine = text.trim().toLowerCase();
          if (!refLine) return null;
          return currLine === refLine;
      }
      
      if (A2Indices.includes(index) && index !== 2) {
           const refLine = villanelleLines[2].trim().toLowerCase();
           const currLine = text.trim().toLowerCase();
           if (!refLine) return null;
           return currLine === refLine;
      }
      return null;
  };

  const hasProfanity = (text) => {
      const lower = text.toLowerCase();
      return PROFANITY_LIST.some(bad => lower.includes(bad));
  };

  const getLineCount = () => {
    if (poemType === 'Haiku') return 3;
    if (poemType === 'Villanelle') return 19;
    
    return contentFree
        .split(/\r\n|\r|\n/)
        .filter(line => line.trim() !== "")
        .length;
    };

  const callAiAssistant = async (action, text, context = "", scope = null, extraParams = {}) => {
    try {
        const functionUrl = import.meta.env.VITE_FIREBASE_FUNCTION_URL + '/aiPoemAssistant';
        const response = await fetch(functionUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, text, context, type: poemType, scope, ...extraParams })
        });
        return await response.json();
    } catch (e) { console.error(e); return null; }
  };

  const handleSuggest = async (scope, lineIndexInput = null) => {
      setAiLoading(true);
      const currentIndex = lineIndexInput !== null ? lineIndexInput : getLineCount();
      
      let currentContext = "";
      let extraParams = {};

      if (poemType === 'Haiku') {
          currentContext = `Full Poem:\n${lines.join('\n')}\n\nTask: Generate content for line ${currentIndex + 1}.`;
          const target = haikuRules[currentIndex] || 5; 
          extraParams.targetSyllables = target; 
          extraParams.lineIndex = currentIndex;

      } else if (poemType === 'Villanelle') {
          currentContext = villanelleLines.join('\n');
          const constraint = {};
          
          if (villanelleRules.A1.includes(currentIndex) && currentIndex !== 0) {
              constraint.type = 'repeat';
              constraint.contentToMatch = villanelleLines[0]; 
              constraint.refrainType = 'A1';
          } 
          else if (villanelleRules.A2.includes(currentIndex) && currentIndex !== 2) {
              constraint.type = 'repeat';
              constraint.contentToMatch = villanelleLines[2];
              constraint.refrainType = 'A2';
          }
          else {
              if (villanelleRules.b.includes(currentIndex)) {
                   constraint.type = 'rhyme';
                   constraint.rhymeTarget = villanelleLines[1];
                   constraint.rhymeScheme = 'b';
              } else {
                   constraint.type = 'rhyme';
                   constraint.rhymeTarget = villanelleLines[0];
                   constraint.rhymeScheme = 'a';
              }
          }
          extraParams.villanelleConstraint = constraint;
          extraParams.lineIndex = currentIndex;

      } else {
          currentContext = contentFree;
          
          if (poemType === 'Sonnet') {
              extraParams.lineIndex = currentIndex; 
              
              if (scope === 'line') {
                  const sonnetConstraint = {};
                  const lines = contentFree.split('\n');
                  const getLineContent = (idx) => lines[idx] ? lines[idx].trim() : "";

                  if ([2, 6, 10].includes(currentIndex)) {
                      const target = getLineContent(currentIndex - 2);
                      if (target) {
                          sonnetConstraint.type = 'rhyme';
                          sonnetConstraint.rhymeTarget = target;
                          sonnetConstraint.scheme = 'ABAB/CDCD/EFEF logic';
                      }
                  } else if ([3, 7, 11].includes(currentIndex)) {
                       const target = getLineContent(currentIndex - 2);
                       if (target) {
                          sonnetConstraint.type = 'rhyme';
                          sonnetConstraint.rhymeTarget = target;
                          sonnetConstraint.scheme = 'Alternating Rhyme';
                       }
                  } else if (currentIndex === 13) {
                       const target = getLineContent(12);
                       if (target) {
                          sonnetConstraint.type = 'rhyme';
                          sonnetConstraint.rhymeTarget = target;
                          sonnetConstraint.scheme = 'Couplet (GG)';
                       }
                  }
                  
                  if (sonnetConstraint.type) {
                      extraParams.sonnetConstraint = sonnetConstraint;
                  }
              }
          }
      }
      
      const data = await callAiAssistant('suggest', '', currentContext, scope, extraParams);
      
      if (data && data.result) {
          const suggestion = data.result.trim();
          if (poemType === 'Haiku') {
              const newLines = [...lines];
              if (currentIndex !== null && currentIndex < 3) {
                  if (scope === 'word') newLines[currentIndex] = (newLines[currentIndex] + " " + suggestion).trim();
                  else newLines[currentIndex] = suggestion;
              }
              setLines(newLines);
          } else if (poemType === 'Villanelle') {
               const newLines = [...villanelleLines];
               if (currentIndex !== null && currentIndex < 19) newLines[currentIndex] = suggestion;
               setVillanelleLines(newLines);
          } else {
              setContentFree(prev => {
                  let spacer = "";
                  if (scope === 'word') spacer = (!prev || prev.endsWith(' ') || prev.endsWith('\n')) ? "" : " ";
                  else if (scope === 'line') spacer = (!prev || prev.endsWith('\n')) ? "" : "\n";
                  else if (scope === 'stanza') spacer = (!prev) ? "" : "\n\n";
                  return prev + spacer + suggestion;
              });
          }
      }
      setAiLoading(false);
  };

  const handleGradePoem = async () => {
      let content = contentFree;
      if (poemType === 'Haiku') content = lines.join('\n');
      if (poemType === 'Villanelle') content = villanelleLines.join('\n');
      
      if (!content.trim()) return alert("Write something first!");
      setAiLoading(true);
      setShowGrade(false);
      const data = await callAiAssistant('grade', content, '', poemType);
      if (data) { setGradeResult(data); setShowGrade(true); }
      setAiLoading(false);
  };

  const handleTextSelect = () => {
      const selection = window.getSelection();
      if (!selection || selection.toString().length === 0) { setSelectionRect(null); setShowSynonyms(false); return; }
      const text = selection.toString().trim();
      if (text.includes(' ') || text.length > 20) return;
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setSelectedText(text);
      setSelectionRect({ top: rect.top + window.scrollY - 50, left: rect.left + window.scrollX + (rect.width / 2) });
      setShowSynonyms(false);
  };

  const fetchSynonyms = async () => {
      if (!selectedText) return;
      const data = await callAiAssistant('synonym', selectedText, '');
      if (data && data.result) {
          setSynonyms(data.result.split(',').map(s => s.trim()));
          setShowSynonyms(true);
      }
  };

  const handleSave = async (isPublic) => {
    if (!currentUser) return alert("Login required");
    if (!title) return alert("Title required");
    if (hasProfanity(title)) return alert("Title contains inappropriate language.");
    
    let finalContent = contentFree;
    
    if (poemType === 'Haiku') {
        finalContent = lines.join('\n');
    } else if (poemType === 'Villanelle') {
        let formatted = "";
        villanelleLines.forEach((line, i) => {
            formatted += line;
            if (i < 18) {
                if ([2, 5, 8, 11, 14].includes(i)) {
                    formatted += "\n\n"; 
                } else {
                    formatted += "\n";
                }
            }
        });
        finalContent = formatted;
    }

    if (hasProfanity(finalContent)) return alert("Content contains inappropriate language. Please revise.");

    setIsSaving(true);
    try {
        const poemData = {
            userId: currentUser.uid, userName: currentUser.displayName, userPhoto: currentUser.photoURL,
            title, content: finalContent, type: poemType, isPublic, likes: [], createdAt: serverTimestamp(),
        };

        if (editingId) {
             const docRef = doc(db, "users", currentUser.uid, "poems", editingId);
             await updateDoc(docRef, { title, content: finalContent, type: poemType, isPublic, updatedAt: serverTimestamp() });
        } else {
             const userRef = await addDoc(collection(db, "users", currentUser.uid, "poems"), poemData);
             if (isPublic) await addDoc(collection(db, "poems"), { ...poemData, originalId: userRef.id });
        }
        
        const updateUrl = import.meta.env.VITE_FIREBASE_FUNCTION_URL + '/updateUserStyle';
        fetch(updateUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ poemContent: finalContent, userId: currentUser.uid }) });
        navigate('/dashboard');
    } catch (e) { console.error(e); }
    finally { setIsSaving(false); }
  };

  const renderHaikuWordAnalysis = (text) => {
      if (!text || !text.trim()) return null;
      const words = text.trim().split(/\s+/);
      
      return (
          <div className="flex flex-wrap gap-x-4 gap-y-2 mt-3 px-2 animate-in fade-in slide-in-from-top-1">
              {words.map((word, i) => (
                  <div key={i} className="flex flex-col items-center group">
                      <span className="text-lg font-serif text-gray-800 border-b border-gray-300 pb-1">{word}</span>
                      <span className="text-[10px] font-bold text-gray-400 mt-1">({syllable(word)})</span>
                  </div>
              ))}
          </div>
      );
  };

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-6 py-8 md:py-12 relative flex flex-col min-h-[calc(100vh-80px)]" onMouseUp={handleTextSelect}>
      
      {selectionRect && (
          <div className="absolute z-50 transform -translate-x-1/2 bg-black text-white rounded-lg shadow-xl px-2 py-1.5 flex items-center gap-2" style={{ top: selectionRect.top, left: selectionRect.left }}>
              {!showSynonyms ? (
                  <button onClick={fetchSynonyms} className="flex items-center gap-1 text-xs font-bold px-2 py-1 hover:bg-gray-800 rounded transition"><BookOpen size={12} /> Thesaurus</button>
              ) : (
                  <div className="flex gap-2 px-2 max-w-xs overflow-x-auto no-scrollbar">
                      {synonyms.map((word, i) => <span key={i} className="text-xs whitespace-nowrap hover:text-purple-300 cursor-pointer">{word}</span>)}
                  </div>
              )}
              <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-black rotate-45"></div>
          </div>
      )}
      
      <div className="mb-6 shrink-0 w-full">
        <h1 className="text-3xl md:text-4xl font-serif mb-6 flex items-center gap-3">
          {editingId ? "Edit Draft" : "Compose"} <PenTool className="text-gray-300" size={24}/>
        </h1>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8 w-full">
            {poemTypes.map((t) => (
                <button
                    key={t.id}
                    onClick={() => { 
                        setGradeResult(null);
                        setShowGrade(false);
                        
                        setPoemType(t.id); 
                        if(t.id==='Haiku') setLines(['','','']); 
                        else if(t.id==='Villanelle') setVillanelleLines(Array(19).fill(''));
                        else setContentFree(''); 
                    }}
                    className={`p-4 rounded-xl border text-left transition-all duration-200 w-full
                    ${poemType === t.id ? 'border-black bg-black text-white shadow-lg transform -translate-y-1' : 'border-gray-200 bg-white text-gray-500 hover:border-gray-400 hover:text-black'}`}
                >
                    <div className="text-sm font-bold mb-1 font-serif">{t.id}</div>
                    <div className={`text-[10px] uppercase tracking-wide opacity-70`}>{t.desc}</div>
                </button>
            ))}
        </div>
        
        <div className="flex items-start gap-4 mb-2 w-full">
            <div className="flex-1 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm focus-within:border-black focus-within:ring-1 focus-within:ring-black transition-all">
                 <input
                    type="text"
                    placeholder="Poem Title..."
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full text-2xl md:text-3xl font-serif placeholder-gray-300 outline-none bg-transparent text-gray-900"
                />
            </div>
            
            <button 
                onClick={handleGradePoem} 
                disabled={aiLoading} 
                className="hidden md:flex flex-col items-center justify-center w-24 h-full min-h-[88px] rounded-2xl bg-white border border-gray-200 hover:border-black hover:shadow-md transition-all text-gray-400 hover:text-black group"
            >
                {aiLoading ? (
                    <div className="flex flex-col items-center gap-2">
                        <Loader2 size={24} className="animate-spin text-purple-600"/>
                        <span className="text-[10px] font-bold tracking-widest uppercase">AI...</span>
                    </div>
                ) : (
                    <>
                        <Star size={24} className="mb-2 group-hover:scale-110 transition-transform"/>
                        <span className="text-[10px] font-bold tracking-widest uppercase">Grade</span>
                    </>
                )}
            </button>
        </div>
      </div>

      {showGrade && gradeResult && (
        <div className="mb-8 w-full animate-in fade-in slide-in-from-top-4 shrink-0">
            <div className="bg-[#FCFAFF] rounded-[24px] p-6 md:p-8 flex flex-col md:flex-row gap-6 md:gap-8 relative border border-[#F3E8FF] shadow-sm w-full">
                
                <div className="absolute top-6 right-6 text-gray-300/50 pointer-events-none">
                    <CheckCircle size={24} />
                </div>

                <div className="flex flex-row md:items-center gap-5 shrink-0">
                    <div className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)] flex items-center justify-center border border-[#F3E8FF] shrink-0">
                        <span className="text-3xl md:text-4xl font-serif font-bold text-[#4A1D96]">
                            {gradeResult.score}
                        </span>
                    </div>

                    <div className="flex flex-col justify-center min-w-[140px]">
                        <h4 className="font-serif text-xl font-bold text-[#4A1D96] mb-1">
                            AI Critique
                        </h4>
                        <p className="text-xs md:text-sm font-medium text-[#9333EA] leading-tight">
                            Feedback based on<br/>{poemType} rules
                        </p>
                    </div>
                </div>

                <div className="hidden md:block w-[1px] bg-[#E9D5FF] self-stretch my-1"></div>

                <div className="flex-1 flex flex-col justify-center gap-5">
                    <div className="text-sm italic text-gray-700 leading-relaxed whitespace-pre-wrap">
                        "{gradeResult.feedback}"
                    </div>

                    {gradeResult.suggestions && (
                        <div className="bg-white rounded-xl p-5 border border-[#F3E8FF] shadow-sm flex items-start gap-3 w-full">
                            <Sparkles size={16} className="text-[#9333EA] shrink-0 mt-1" />
                            <div className="text-[14px] text-[#6B21A8] leading-relaxed font-medium">
                                {Array.isArray(gradeResult.suggestions) 
                                    ? gradeResult.suggestions.join(' ') 
                                    : gradeResult.suggestions}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )}

      
      <div className="animate-in fade-in duration-500 flex-1 flex flex-col mb-4 w-full">
        {poemType === 'Haiku' ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 shadow-sm space-y-8 w-full min-h-[500px]">
             <div className="flex items-center justify-between bg-gray-50 rounded-lg p-3 border border-gray-100 mb-2 relative w-full">
                 <div className="flex items-center gap-2 text-xs text-gray-600">
                     <Info size={14} className="text-purple-500"/>
                     <span>Strict <strong>5 - 7 - 5</strong> syllable structure.</span>
                 </div>
                 <div className="flex items-center gap-4 relative group">
                     <button 
                        onClick={() => setShowSyllables(!showSyllables)}
                        className="flex items-center gap-1 text-[10px] font-bold text-gray-400 hover:text-black transition"
                        title={showSyllables ? "Hide Syllable Breakdown" : "Show Syllable Breakdown"}
                     >
                        {showSyllables ? <Eye size={14}/> : <EyeOff size={14}/>} 
                        <span>{showSyllables ? "Hide Breakdown" : "Show Breakdown"}</span>
                     </button>

                    <div className="flex items-center gap-2 cursor-help group-hover:text-black text-gray-400">
                        <span className="text-[10px] font-bold">AI HELP</span>
                        <HelpCircle size={14} className="text-purple-500"/>
                    </div>
                    
                    <div className="absolute right-0 top-full mt-2 w-64 bg-gray-900 text-white text-xs p-3 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-20">
                        <div className="font-bold mb-1 border-b border-gray-700 pb-1">Stuck on a line?</div>
                        Use the icons next to each row:
                        <div className="flex gap-4 mt-2 text-gray-300">
                             <span className="flex items-center gap-1"><Type size={10}/> Word</span>
                             <span className="flex items-center gap-1"><AlignLeft size={10}/> Line</span>
                        </div>
                    </div>
                 </div>
             </div>

            {lines.map((line, index) => {
                const broken = isRuleBroken(index, line);
                return (
                  <div key={index} className="flex flex-col gap-2 w-full">
                      <div className="flex items-center gap-4 w-full">
                        <span className="text-[10px] font-bold text-gray-400 uppercase w-12 pt-4">Line {index + 1}</span>
                        <div className="flex-1 flex flex-col">
                            <input
                                type="text" 
                                value={line}
                                onChange={(e) => { const newLines = [...lines]; newLines[index] = e.target.value; setLines(newLines); }}
                                className={`w-full text-xl font-serif py-3 px-4 rounded-xl outline-none transition-all border-b-2 bg-transparent
                                ${broken ? 'border-red-300 focus:border-red-500' : 'border-gray-100 focus:border-black'}`}
                            />
                            
                            {showSyllables && (
                                <div className="min-h-[20px]">
                                    {renderHaikuWordAnalysis(line)}
                                    {broken && line && (
                                        <div className="text-[10px] text-red-500 font-bold mt-2 px-2 text-right">
                                            Total: {getSyllableCount(line)} / {haikuRules[index]}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                        
                        <div className="flex items-center gap-1 pt-2 self-start">
                            <button onClick={() => handleSuggest('word', index)} className="p-2.5 bg-gray-50 hover:bg-black hover:text-white rounded-lg text-gray-400 transition-colors border border-gray-100" title="Suggest Word"><Type size={16}/></button>
                            <button onClick={() => handleSuggest('line', index)} className="p-2.5 bg-gray-50 hover:bg-black hover:text-white rounded-lg text-gray-400 transition-colors border border-gray-100" title="Suggest Line"><AlignLeft size={16}/></button>
                        </div>
                      </div>
                  </div>
                );
            })}
          </div>
        ) : poemType === 'Villanelle' ? (
           <div className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 shadow-sm space-y-4 w-full min-h-[500px]">
              <div className="bg-orange-50 p-4 rounded-xl border border-orange-100 mb-4 text-xs text-orange-800 w-full">
                  <div className="font-bold mb-2 flex items-center gap-2"><Info size={14}/> Villanelle Rules</div>
                  <p>19 lines. Two refrains (A1, A2). A1 repeats on lines 6, 12, 18. A2 repeats on lines 9, 15, 19.</p>
              </div>
              {villanelleLines.map((line, index) => {
                   const isA1 = villanelleRules.A1.includes(index);
                   const isA2 = villanelleRules.A2.includes(index);
                   const isRefrainOrigin = index === 0 || index === 2;
                   const matchStatus = checkVillanelleRule(index, line);
                   
                   let label = `Line ${index+1}`;
                   if(index===0) label="Line 1 (A1)";
                   else if(index===2) label="Line 3 (A2)";
                   else if(isA1) label=`Line ${index+1} (A1)`;
                   else if(isA2) label=`Line ${index+1} (A2)`;

                   return (
                       <div key={index} className={`flex items-center gap-4 ${[5, 11, 17].includes(index) ? 'mt-6' : ''} w-full`}>
                           <span className={`text-[10px] font-bold uppercase w-20 ${isA1 ? 'text-orange-500' : isA2 ? 'text-blue-500' : 'text-gray-400'}`}>{label}</span>
                           <div className="relative flex-1">
                               <input 
                                   type="text"
                                   value={line}
                                   onChange={(e) => { const newL = [...villanelleLines]; newL[index] = e.target.value; setVillanelleLines(newL); }}
                                   className={`w-full text-base font-serif py-2 px-3 rounded-lg border outline-none focus:border-black 
                                    ${(isA1||isA2) && !isRefrainOrigin ? 'bg-gray-50' : ''}`}
                               />
                               {!isRefrainOrigin && matchStatus !== null && (
                                   <div className="absolute right-2 top-1/2 -translate-y-1/2">
                                       {matchStatus ? <CheckCircle size={16} className="text-green-500"/> : <XCircle size={16} className="text-red-300"/>}
                                   </div>
                               )}
                           </div>
                           <button onClick={() => handleSuggest('line', index)} className="p-2 bg-gray-50 hover:bg-black hover:text-white rounded-lg text-gray-400"><AlignLeft size={14}/></button>
                       </div>
                   )
              })}
           </div>
        ) : (
          <div className="flex flex-col rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden min-h-[500px] w-full">
              <div className="bg-gray-50 border-b border-gray-100 p-2 flex items-center gap-4 overflow-x-auto w-full">
                 <div className="flex items-center gap-2 px-2 text-xs font-bold text-purple-600 bg-purple-50 py-1 rounded-md border border-purple-100 shrink-0"><Sparkles size={12}/> <span>AI Muse</span></div>
                 <div className="flex gap-2">
                    <button onClick={() => handleSuggest('word')} className="flex items-center gap-2 px-3 py-1 text-xs font-medium text-gray-600 hover:text-black whitespace-nowrap"><Type size={14}/> Suggest Word</button>
                    <button onClick={() => handleSuggest('line')} className="flex items-center gap-2 px-3 py-1 text-xs font-medium text-gray-600 hover:text-black whitespace-nowrap"><AlignLeft size={14}/> Suggest Line</button>
                    <button onClick={() => handleSuggest('stanza')} className="flex items-center gap-2 px-3 py-1 text-xs font-medium text-gray-600 hover:text-black whitespace-nowrap"><Layers size={14}/> Suggest Stanza</button>
                 </div>
              </div>

              {poemType === 'Sonnet' && getLineCount() !== 14 && (
                 <div className="bg-yellow-50 border-b border-yellow-100 px-4 py-3 flex items-start gap-3 text-xs text-yellow-900 animate-in fade-in w-full">
                     <AlertCircle size={16} className="mt-0.5 shrink-0 text-yellow-600"/>
                     <span className="leading-relaxed">
                         <strong>Structure Alert:</strong> This poem does not currently meet the sonnet format. 
                         A sonnet must be exactly 14 lines. Please add or remove lines to continue.
                         (Current: {getLineCount()})
                     </span>
                 </div>
              )}

              <textarea
                ref={textareaRef}
                value={contentFree}
                onChange={(e) => setContentFree(e.target.value)}
                className="w-full flex-1 text-lg md:text-xl font-serif leading-loose resize-none outline-none p-6 md:p-8 bg-white"
                placeholder={poemType === 'Sonnet' ? "Shall I compare thee to a summer's day..." : "Let your thoughts flow..."}
              />
          </div>
        )}
      </div>

      <div className="flex justify-center mb-32 px-4 animate-in fade-in slide-in-from-bottom-2 w-full">
          <div className="bg-yellow-50/50 border border-yellow-100 rounded-lg px-4 py-2 flex items-center gap-2 max-w-fit mx-auto">
            <AlertTriangle size={14} className="text-yellow-600 shrink-0" />
            <p className="text-[10px] md:text-xs text-yellow-800/80">
                <span className="font-bold">AI Assistant Note:</span> AI suggestions may occasionally drift from strict rules. Final structural polish is up to you.
            </p>
          </div>
      </div>

      <div className="fixed bottom-0 left-0 w-full bg-white/80 backdrop-blur-xl border-t border-gray-100 p-4 z-40">
        <div className="max-w-4xl mx-auto flex justify-end gap-4">
            <button onClick={() => handleSave(false)} disabled={isSaving} className="px-6 py-3 rounded-full text-sm font-bold border border-gray-200 text-gray-600 hover:bg-gray-50">{isSaving ? "Saving..." : "Save Draft"}</button>
            <button onClick={() => handleSave(true)} disabled={isSaving} className="px-8 py-3 bg-black text-white rounded-full text-sm font-bold hover:bg-gray-800 flex items-center gap-2"><Globe size={16}/> Publish</button>
        </div>
      </div>
    </div>
  );
};

export default WritePoem;