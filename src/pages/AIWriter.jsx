import React, { useState, useEffect } from 'react';
import { Wand2, Loader2, Save, Sparkles, RefreshCcw, Quote, Feather, Info, AlertCircle } from 'lucide-react';
import { db } from '../firebase';
import { collection, addDoc, serverTimestamp, getDocs, query, orderBy } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

const PROFANITY_LIST = [
    'fuck', 'shit', 'bitch', 'asshole', 'damn', 'cunt', 'dick', 'pussy', 'cock', 'bastard',
    'slut', 'whore', 'fag', 'dyke', 'nigger', 'nigga', 'retard', 'spastic', 'prick', 'twat',
    'wanker', 'bollocks', 'crap', 'piss', 'douche', 'idiot', 'moron', 'imbecile', 'scum',
    'trash', 'suck', 'stupid', 'sex', 'kill', 'murder', 'suicide', 'death', 'hate'
];

const VALID_INPUT_REGEX = /^[a-zA-Z0-9\s.,?!'"\-\u3131-\uD79D]+$/;

const AIWriter = () => {
    const { currentUser } = useAuth();
    const navigate = useNavigate();

    const [topic, setTopic] = useState("");
    const [type, setType] = useState("Free Verse");
    const [result, setResult] = useState("");
    const [extractedTopic, setExtractedTopic] = useState("");
    const [loading, setLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [inputError, setInputError] = useState("");

    const [mode, setMode] = useState('new');
    const [myPoems, setMyPoems] = useState([]);
    const [selectedSourcePoem, setSelectedSourcePoem] = useState("");

    const poemTypes = ["Free Verse", "Haiku", "Sonnet", "Villanelle"];

    useEffect(() => {
        if(currentUser) {
            const fetchMyPoems = async () => {
                const q = query(
                    collection(db, "users", currentUser.uid, "poems"),
                    orderBy("createdAt", "desc")
                );
                const snap = await getDocs(q);
                setMyPoems(snap.docs.map(d => ({id: d.id, ...d.data()})));
            };
            fetchMyPoems();
        }
    }, [currentUser]);

    const validateInput = (text) => {
        if (!text) return "";
        const lower = text.toLowerCase();
        const foundBadWord = PROFANITY_LIST.find(bad => lower.includes(bad));
        if (foundBadWord) return "Inappropriate language detected.";
        if (text.length < 5) return "Topic is too short (minimum 5 characters).";
        if (!VALID_INPUT_REGEX.test(text)) return "Emojis and special characters are not allowed.";
        return "";
    };

    const handleTopicChange = (e) => {
        const val = e.target.value;
        setTopic(val);
        setInputError(validateInput(val));
    };

    const generatePoem = async () => {
        if (mode === 'new') {
            if (!topic) return;
            const error = validateInput(topic);
            if (error) { setInputError(error); return; }
        }
        if (mode === 'remix' && !selectedSourcePoem) return;

        setLoading(true);
        setResult("");
        setExtractedTopic("");

        try {
            const functionBaseUrl = import.meta.env.VITE_FIREBASE_FUNCTION_URL;
            const functionUrl = `${functionBaseUrl}/generatePoemContent`;

            const reqMode = mode === 'remix' ? 'extract' : 'simple';
            const promptContent = mode === 'remix' ? selectedSourcePoem : topic;

            const response = await fetch(functionUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt: promptContent, type, mode: reqMode })
            });

            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

            const data = await response.json();
            if (data.result) {
                setResult(data.result);
                if(data.extractedTopic) setExtractedTopic(data.extractedTopic);
            } else {
                throw new Error("No result in response data");
            }
        } catch (error) {
            console.error("Generation Failed:", error);
            setResult(`Error generating poem. \nDetails: ${error.message}`);
        } finally {
            setLoading(false);
        }
    };

    const saveGeneratedPoem = async () => {
        if (!currentUser) return alert("Login required");
        setIsSaving(true);
        try {
            const finalTitle = extractedTopic ? extractedTopic : (topic || 'Remix');
            await addDoc(collection(db, "users", currentUser.uid, "poems"), {
                userId: currentUser.uid, userName: currentUser.displayName, userPhoto: currentUser.photoURL,
                title: finalTitle, content: result, type: type, isPublic: false, isAI: true, likes: [], createdAt: serverTimestamp(),
            });
            alert("Saved to your anthology!");
            navigate('/dashboard');
        } catch (e) { console.error(e); }
        finally { setIsSaving(false); }
    };

    const getStructureGuide = (selectedType) => {
        switch(selectedType) {
            case "Haiku":
                return (
                    <div className="mt-4 text-sm text-gray-500 bg-gray-50 p-4 rounded-xl flex items-start gap-3 animate-in fade-in border border-gray-100">
                        <Info size={18} className="shrink-0 mt-0.5 text-purple-500"/>
                        <span>A strict 3-line structure with a <strong>5-7-5</strong> syllable count. Often focuses on nature or a specific moment in time.</span>
                    </div>
                );
            case "Sonnet":
                return (
                     <div className="mt-4 text-sm text-gray-500 bg-gray-50 p-4 rounded-xl flex items-start gap-3 animate-in fade-in border border-gray-100">
                        <Info size={18} className="shrink-0 mt-0.5 text-purple-500"/>
                        <span>A 14-line poem, traditionally in iambic pentameter. A Shakespearean sonnet follows an <strong>ABAB CDCD EFEF GG</strong> rhyme scheme, ending with a rhyming couplet.</span>
                    </div>
                );
            case "Villanelle":
                 return (
                     <div className="mt-4 text-sm text-gray-500 bg-gray-50 p-4 rounded-xl flex items-start gap-3 animate-in fade-in border border-gray-100">
                        <Info size={18} className="shrink-0 mt-0.5 text-purple-500"/>
                        <span>A highly structured 19-line poem with two repeating rhymes and two refrains. It consists of five tercets (3 lines) followed by a quatrain (4 lines).</span>
                    </div>
                );
            default: return null;
        }
    };

    return (
        <div className="min-h-[calc(100vh-80px)] flex flex-col lg:flex-row bg-white">
            <div className="w-full lg:w-[450px] border-r border-gray-100 p-8 lg:p-10 flex flex-col bg-white z-10 shadow-xl shadow-gray-100/50 h-auto lg:h-[calc(100vh-80px)] overflow-y-auto">
                <div className="mb-10">
                    <h1 className="text-3xl font-serif flex items-center gap-2 mb-2">
                        <Sparkles className="text-purple-600 w-6 h-6"/> AI Atelier
                    </h1>
                    <p className="text-gray-400 text-sm">Collaborate with artificial muse.</p>
                </div>

                <div className="flex bg-gray-100 p-1 rounded-xl mb-8">
                    <button
                        onClick={() => { setMode('new'); setSelectedSourcePoem(""); setInputError(""); setResult(""); setExtractedTopic(""); }}
                        className={`flex-1 py-3 text-sm font-bold rounded-lg transition-all duration-200 flex items-center justify-center gap-2
                        ${mode === 'new' ? 'bg-white text-black shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                    >
                        <Feather size={16}/> New Inspiration
                    </button>
                    <button
                        onClick={() => { setMode('remix'); setInputError(""); setResult(""); setExtractedTopic(""); }}
                        className={`flex-1 py-3 text-sm font-bold rounded-lg transition-all duration-200 flex items-center justify-center gap-2
                        ${mode === 'remix' ? 'bg-white text-black shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                    >
                        <RefreshCcw size={16}/> Remix My Work
                    </button>
                </div>

                <div className="space-y-8 flex-1">
                    {mode === 'new' ? (
                        <div className="animate-in fade-in slide-in-from-left-4 duration-500">
                            <label className="block text-xs font-bold text-gray-400 mb-2 uppercase tracking-widest">Topic</label>
                            <textarea
                                className={`w-full border-2 bg-white p-4 rounded-xl text-lg font-serif transition resize-none placeholder:text-gray-300 outline-none
                                ${inputError ? 'border-red-500 focus:border-red-500' : 'border-gray-100 focus:border-black'}`}
                                placeholder="What is on your mind?&#10;e.g. A city underwater..."
                                rows={4}
                                value={topic}
                                onChange={handleTopicChange}
                            />
                            {inputError && (
                                <div className="mt-2 text-red-500 text-xs font-bold flex items-center gap-1 animate-in fade-in slide-in-from-top-1">
                                    <AlertCircle size={12} /> {inputError}
                                </div>
                            )}
                            <div className="mt-2 text-gray-400 text-xs flex justify-between">
                                <span>Min. 5 characters</span>
                                <span>No special chars/emojis</span>
                            </div>
                        </div>
                    ) : (
                        <div className="animate-in fade-in slide-in-from-right-4 duration-500">
                             <label className="block text-xs font-bold text-gray-400 mb-2 uppercase tracking-widest">Select Source</label>
                             <div className="relative">
                                <select
                                    className="w-full appearance-none bg-white border-2 border-gray-100 p-4 rounded-xl text-sm font-medium focus:border-black outline-none transition"
                                    onChange={(e) => setSelectedSourcePoem(e.target.value)}
                                    value={selectedSourcePoem}
                                >
                                    <option value="" disabled>Choose from your anthology...</option>
                                    {myPoems.map(p => (
                                        <option key={p.id} value={p.content}>
                                            {p.title || "Untitled"} ({p.type})
                                        </option>
                                    ))}
                                </select>
                                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                                    <Quote size={16}/>
                                </div>
                             </div>
                             {selectedSourcePoem && (
                                 <div className="mt-4 p-4 bg-purple-50 rounded-xl border border-purple-100 animate-in fade-in">
                                     <p className="text-xs text-purple-800 font-medium leading-relaxed line-clamp-4 italic font-serif">
                                         "{selectedSourcePoem}"
                                     </p>
                                 </div>
                             )}
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-bold text-gray-400 mb-2 uppercase tracking-widest">Structure</label>
                        <div className="grid grid-cols-2 gap-3">
                            {poemTypes.map(t => (
                                <button
                                    key={t}
                                    onClick={() => {
                                        setType(t);
                                        setResult("");
                                        setExtractedTopic("");
                                    }}
                                    className={`py-3 px-2 text-sm font-medium border-2 rounded-xl transition-all text-center
                                    ${type === t ? 'border-black bg-black text-white' : 'border-gray-100 text-gray-500 hover:border-gray-300 hover:text-black'}`}
                                >
                                    {t}
                                </button>
                            ))}
                        </div>

                        {getStructureGuide(type)}
                    </div>
                </div>

                <button
                    onClick={generatePoem}
                    disabled={loading || (mode === 'new' && (!topic.trim() || !!inputError)) || (mode === 'remix' && !selectedSourcePoem)}
                    className="mt-10 w-full bg-black text-white py-5 rounded-xl font-bold hover:bg-gray-900 disabled:bg-gray-100 disabled:text-gray-400 transition-all flex justify-center items-center gap-3 shadow-xl hover:shadow-2xl hover:-translate-y-1 text-lg"
                >
                    {loading ? <Loader2 className="animate-spin" size={24}/> : <><Wand2 size={24}/> Generate Poem</>}
                </button>
            </div>

            <div className="flex-1 bg-[#F9F9F7] flex items-center justify-center p-6 lg:p-16 overflow-y-auto relative min-h-[500px] lg:min-h-auto">
                <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/cream-paper.png')]"></div>

                <div className="max-w-2xl w-full z-10">
                    {result ? (
                        <div className="animate-in fade-in zoom-in-95 duration-700">
                             {extractedTopic && (
                                <div className="mb-8 flex flex-col items-center gap-0">
                                    <span className="text-[10px] font-bold text-gray-400 tracking-widest bg-white border border-gray-100 px-3 py-1 rounded-full z-10 -mb-3 shadow-sm">
                                        Theme
                                    </span>
                                    <div className="w-full bg-white/60 backdrop-blur border border-purple-100 text-purple-900 px-6 py-5 rounded-xl text-sm font-medium text-center shadow-sm">
                                        {extractedTopic}
                                    </div>
                                </div>
                            )}

                            <div className="bg-white p-8 md:p-16 rounded-lg shadow-2xl shadow-gray-200/50 relative border-t-4 border-black/5">
                                <div className={`font-serif whitespace-pre-wrap break-words text-xl md:text-2xl leading-loose text-gray-800 relative z-10 
                                    ${type === 'Haiku' ? 'text-center' : 'text-left'}`}>
                                    {result}
                                </div>

                                <div className="mt-12 pt-8 border-t border-gray-100 flex justify-center">
                                    <button
                                        onClick={saveGeneratedPoem}
                                        disabled={isSaving}
                                        className="group flex items-center gap-3 px-8 py-4 rounded-full bg-black text-white hover:bg-gray-900 transition-all shadow-lg hover:shadow-xl font-bold text-sm"
                                    >
                                        <Save size={18} className="group-hover:scale-110 transition-transform"/>
                                        {isSaving ? "Saving..." : "Keep this Poem"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="text-center opacity-30 select-none">
                            <Feather className="w-24 h-24 mx-auto mb-6 text-gray-400" strokeWidth={1} />
                            <h2 className="text-3xl md:text-4xl font-serif text-gray-400 mb-3">The canvas is empty.</h2>
                            <p className="text-gray-500 font-serif text-lg">Ignite a spark on the left to begin.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AIWriter;