import React, { useEffect, useState } from 'react';
import { db } from '../firebase';
import { collection, query, where, getDocs, orderBy, updateDoc, doc, arrayUnion, arrayRemove, addDoc, onSnapshot, serverTimestamp, deleteDoc, limit, increment } from 'firebase/firestore'; 
import { useAuth } from '../contexts/AuthContext';
import { Heart, X, Send, Pause, Trash2, Edit2, Volume2, Sparkles, MessageSquare, ClipboardList, BarChart2, User, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';

const Home = () => {
  const { currentUser } = useAuth();
  const [poems, setPoems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPoem, setSelectedPoem] = useState(null);

  useEffect(() => {
    const fetchPoems = async () => {
        try {
            const q = query(
                collection(db, "poems"),
                where("isPublic", "==", true),
                orderBy("createdAt", "desc"),
                limit(6) 
            );
            const snapshot = await getDocs(q);
            setPoems(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        } catch (err) {
            console.error("Error fetching feed:", err);
        } finally {
            setLoading(false);
        }
    };
    fetchPoems();
  }, []);

  const toggleLike = async (e, poem) => {
    e.stopPropagation();
    if (!currentUser) return alert("Please log in to like poems.");
    const poemRef = doc(db, "poems", poem.id);
    const isLiked = poem.likes?.includes(currentUser.uid);

    const newLikes = isLiked ? poem.likes.filter(id => id !== currentUser.uid) : [...(poem.likes || []), currentUser.uid];
    setPoems(poems.map(p => p.id === poem.id ? { ...p, likes: newLikes } : p));
    if (selectedPoem?.id === poem.id) setSelectedPoem({ ...selectedPoem, likes: newLikes });

    await updateDoc(poemRef, { likes: isLiked ? arrayRemove(currentUser.uid) : arrayUnion(currentUser.uid) });
  };

  useEffect(() => {
    if (selectedPoem) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = 'unset';
    return () => { document.body.style.overflow = 'unset'; }
  }, [selectedPoem]);

  return (
    <div className="max-w-6xl mx-auto px-6 py-12 md:py-16">
      <div className="text-center mb-16 md:mb-24 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <h1 className="text-4xl md:text-6xl font-serif mb-6 leading-tight text-gray-900">
          Where words find their <br/> <span className="italic text-gray-400">rhythm.</span>
        </h1>
        <p className="text-gray-500 mb-8 md:mb-10 text-base md:text-lg font-light px-4">
            A modern space for Haikus, Sonnets, and Free Verse.<br className="hidden md:block"/>
            Read, write, and connect through verses.
        </p>
        <div className="flex flex-col md:flex-row justify-center gap-4 px-8 md:px-0">
          <Link to="/write" className="px-8 py-3 bg-black text-white rounded-full hover:bg-gray-800 transition shadow-lg font-medium">
            Start Writing
          </Link>
          <Link to="/ai-writer" className="px-8 py-3 border border-gray-200 rounded-full hover:border-black transition flex justify-center items-center gap-2 font-medium text-gray-600 hover:text-black">
            <Sparkles size={18}/> Ask AI
          </Link>
        </div>
      </div>

      <div className="mb-12">
        <div className="flex justify-between items-end border-b pb-4 mb-8">
            <h2 className="text-2xl font-serif flex items-center gap-3">
                Latest Works 
            </h2>
            <Link to="/browse" className="text-sm font-bold flex items-center gap-1 hover:gap-2 transition-all text-gray-500 hover:text-black">
                View all <ArrowRight size={16}/>
            </Link>
        </div>

        {loading ? (
            <div className="text-center py-20 text-gray-400">Loading verses...</div>
        ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {poems.map(poem => (
                <div
                    key={poem.id}
                    onClick={() => setSelectedPoem(poem)}
                    className="group bg-white p-6 md:p-8 border border-gray-100 rounded-xl md:rounded-none hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between h-[280px] md:h-[320px] relative overflow-hidden"
                >
                    <div className="absolute top-0 right-0 w-20 h-20 bg-gray-50 rounded-bl-full -z-0 group-hover:bg-gray-100 transition-colors"></div>
                    <div className="z-10 relative">
                        <div className="flex justify-between items-start mb-4">
                             <span className="text-[10px] font-bold tracking-widest text-purple-600 uppercase border border-purple-100 px-2 py-1 rounded">{poem.type}</span>
                        </div>
                        <h3 className="text-xl md:text-2xl font-serif font-bold mb-3 line-clamp-1 group-hover:text-purple-900 transition-colors">{poem.title}</h3>
                        <p className="font-serif text-gray-600 line-clamp-4 md:line-clamp-5 leading-loose text-sm whitespace-pre-line">
                            {poem.content}
                        </p>
                    </div>
                    <div className="z-10 pt-4 md:pt-6 mt-auto border-t border-gray-50 flex items-center justify-between text-gray-400 text-xs font-medium uppercase tracking-wide">
                         <span>By {poem.userName}</span>
                         <span className={`flex items-center gap-1 ${poem.likes?.includes(currentUser?.uid) ? 'text-red-500' : ''}`}>
                             <Heart size={14} fill={poem.likes?.includes(currentUser?.uid) ? "currentColor" : "none"}/> {poem.likes?.length || 0}
                         </span>
                    </div>
                </div>
            ))}
            </div>
        )}
      </div>

      {selectedPoem && (
        <PoemModal
            poem={selectedPoem}
            currentUser={currentUser}
            onClose={() => setSelectedPoem(null)}
            onLike={(e) => toggleLike(e, selectedPoem)}
        />
      )}
    </div>
  );
};

export const PoemModal = ({ poem, currentUser, onClose, onLike, readOnly = false }) => {
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState("");
    const [audioUrl, setAudioUrl] = useState(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [audioElement, setAudioElement] = useState(null);
    const [editingCommentId, setEditingCommentId] = useState(null);
    const [editText, setEditText] = useState("");
    
    const [activeTab, setActiveTab] = useState('comments');
    const [surveyData, setSurveyData] = useState({ emotion: '', intent: '', opinion: '' });
    const [surveySubmitted, setSurveySubmitted] = useState(false);
    const [adminSurveys, setAdminSurveys] = useState([]);

    const ADMIN_EMAILS = ['eunseoo1726@gmail.com', 'teacher@logncoding.com', 'qapp123123@gmail.com'];
    const isAdmin = currentUser && ADMIN_EMAILS.includes(currentUser.email);
    
    const isAuthor = currentUser && poem.userId === currentUser.uid;

    useEffect(() => {
        try {
            const q = query(collection(db, "poems", poem.id, "comments"), orderBy("createdAt", "asc"));
            const unsubscribe = onSnapshot(q, (snapshot) => {
                setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            });
            return () => unsubscribe();
        } catch(e) { console.log("Comments not available"); }
    }, [poem.id]);

    useEffect(() => {
        if (isAdmin && activeTab === 'survey') {
            const fetchSurveys = async () => {
                try {
                    const q = query(collection(db, "poems", poem.id, "surveys"), orderBy("createdAt", "desc"));
                    const snapshot = await getDocs(q);
                    setAdminSurveys(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
                } catch(e) { console.error(e); }
            };
            fetchSurveys();
        }
    }, [isAdmin, activeTab, poem.id]);

    const handleSendComment = async (e) => {
        e.preventDefault();
        if (!currentUser || !newComment.trim()) return;
        
        try {
            await addDoc(collection(db, "poems", poem.id, "comments"), {
                userId: currentUser.uid, userName: currentUser.displayName, text: newComment, createdAt: serverTimestamp()
            });

            await updateDoc(doc(db, "poems", poem.id), {
                commentCount: increment(1)
            });

            if (poem.userId && poem.userId !== currentUser.uid) {
                await addDoc(collection(db, "notifications"), {
                    targetUserId: poem.userId, fromUser: currentUser.displayName, type: 'comment', poemTitle: poem.title, read: false, createdAt: serverTimestamp()
                });
            }
        } catch(e) { console.error(e); }
        setNewComment("");
    };

    const handleDeleteComment = async (commentId) => {
        if(window.confirm("Delete this comment?")) {
            await deleteDoc(doc(db, "poems", poem.id, "comments", commentId));
            await updateDoc(doc(db, "poems", poem.id), {
                commentCount: increment(-1)
            });
        }
    };

    const handleUpdateComment = async (commentId) => {
        await updateDoc(doc(db, "poems", poem.id, "comments", commentId), { text: editText });
        setEditingCommentId(null);
    };

    const handleSurveySubmit = async (e) => {
        e.preventDefault();
        if (!currentUser) return alert("Please log in to participate.");
        if (!surveyData.emotion || !surveyData.intent || !surveyData.opinion) return alert("Please fill in all fields.");

        try {
            await addDoc(collection(db, "poems", poem.id, "surveys"), {
                userId: currentUser.uid, userName: currentUser.displayName, email: currentUser.email,
                type: isAuthor ? "self-reflection" : "reader-survey", ...surveyData, createdAt: serverTimestamp()
            });
            setSurveySubmitted(true);
        } catch(e) { alert("Failed to submit survey."); }
    };

    const playAIReading = async () => {
        if (isPlaying && audioElement) { audioElement.pause(); setIsPlaying(false); return; }
        if (audioUrl && audioElement) { audioElement.play(); setIsPlaying(true); return; }

        try {
            const response = await fetch(import.meta.env.VITE_FIREBASE_FUNCTION_URL + '/generateReading', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: poem.content })
            });
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            audio.onended = () => setIsPlaying(false);
            audio.play();
            setAudioUrl(url); setAudioElement(audio); setIsPlaying(true);
        } catch (e) { alert("Failed to generate AI audio."); }
    };
    
    const handleLikeClick = (e) => { if(onLike) onLike(e); }
    const isLiked = poem.likes?.includes(currentUser?.uid);

    return (
        <div className="fixed inset-0 z-[100] flex md:items-center md:justify-center bg-white md:bg-black/40 md:backdrop-blur-sm md:p-4 overflow-hidden" onClick={onClose}>
            <div className="w-full h-full md:w-full md:max-w-5xl md:h-[90vh] bg-white md:rounded-xl shadow-2xl flex flex-col md:flex-row overflow-hidden relative" onClick={e => e.stopPropagation()}>
                <button onClick={onClose} className="absolute top-4 right-4 z-20 md:hidden p-2 bg-gray-100 rounded-full"><X size={20}/></button>

                <div className="w-full md:w-3/5 p-6 md:p-10 overflow-y-auto bg-white relative pb-20 md:pb-10">
                    <div className="flex justify-between items-start mb-4 mt-8 md:mt-0">
                        <span className="text-xs font-bold tracking-widest text-gray-400 uppercase">{poem.type}</span>
                        <button onClick={handleLikeClick} className={`p-2 rounded-full transition ${isLiked ? 'text-red-500 bg-red-50' : 'text-gray-400 hover:bg-gray-100 hover:text-red-500'}`}>
                            <Heart size={24} fill={isLiked ? "currentColor" : "none"}/>
                        </button>
                    </div>

                    <h2 className="text-3xl md:text-4xl font-serif font-bold text-gray-900 mb-6 md:mb-8 pr-10">{poem.title}</h2>

                    <button onClick={playAIReading} className="mb-8 flex items-center gap-2 px-4 py-2 bg-black text-white text-xs rounded-full hover:bg-gray-800 transition w-fit">
                        {isPlaying ? <Pause size={12}/> : <Volume2 size={12}/>}
                        {isPlaying ? "Pause AI Reading" : "Listen to AI Reading"}
                    </button>

                    <div className="font-serif text-lg leading-loose text-gray-800 whitespace-pre-wrap mb-10 break-words">{poem.content}</div>

                    <div className="flex items-center gap-3 text-sm text-gray-500 border-t pt-6">
                        <span className="font-medium">Written by {poem.userName}</span>
                        <span>•</span>
                        <span>{poem.createdAt ? formatDistanceToNow(poem.createdAt.toDate()) + ' ago' : ''}</span>
                    </div>
                </div>

                <div className="w-full md:w-2/5 flex flex-col border-t md:border-t-0 md:border-l border-gray-100 bg-gray-50/50 h-[500px] md:h-auto">
                    <div className="bg-white border-b border-gray-200">
                        <div className="flex items-center justify-between p-4">
                            <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
                                <button onClick={() => setActiveTab('comments')} className={`px-4 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-2 ${activeTab === 'comments' ? 'bg-white shadow-sm text-black' : 'text-gray-500 hover:text-gray-700'}`}>
                                    <MessageSquare size={14}/> Discussion
                                </button>
                                <button onClick={() => setActiveTab('survey')} className={`px-4 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-2 ${activeTab === 'survey' ? 'bg-white shadow-sm text-black' : 'text-gray-500 hover:text-gray-700'}`}>
                                    {isAdmin ? <BarChart2 size={14}/> : isAuthor ? <User size={14}/> : <ClipboardList size={14}/>} 
                                    {isAdmin ? 'Results' : isAuthor ? 'Self Reflection' : 'Survey'}
                                </button>
                            </div>
                            <button onClick={onClose} className="hidden md:block"><X size={20} className="text-gray-400 hover:text-black"/></button>
                        </div>
                    </div>

                    {activeTab === 'comments' ? (
                        <>
                            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                                {comments.map(c => (
                                    <div key={c.id} className="bg-white p-3 rounded-xl shadow-sm border border-gray-100">
                                        <div className="flex justify-between items-start mb-1">
                                            <span className="text-xs font-bold text-gray-900">{c.userName}</span>
                                            <span className="text-[10px] text-gray-400">{c.createdAt ? formatDistanceToNow(c.createdAt.toDate()) : 'just now'}</span>
                                        </div>
                                        {editingCommentId === c.id ? (
                                            <div className="mt-2">
                                                <input className="w-full border p-1 text-sm rounded" value={editText} onChange={e => setEditText(e.target.value)} />
                                                <div className="flex justify-end gap-2 mt-2">
                                                    <button onClick={() => setEditingCommentId(null)} className="text-xs text-gray-400">Cancel</button>
                                                    <button onClick={() => handleUpdateComment(c.id)} className="text-xs text-black font-bold">Save</button>
                                                </div>
                                            </div>
                                        ) : (
                                            <p className="text-sm text-gray-700">{c.text}</p>
                                        )}
                                        {currentUser?.uid === c.userId && !editingCommentId && (
                                            <div className="flex justify-end gap-3 mt-2">
                                                <button onClick={() => { setEditingCommentId(c.id); setEditText(c.text); }} className="text-gray-400 hover:text-blue-500"><Edit2 size={12}/></button>
                                                <button onClick={() => handleDeleteComment(c.id)} className="text-gray-400 hover:text-red-500"><Trash2 size={12}/></button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                            {!readOnly && (
                                <form onSubmit={handleSendComment} className="p-4 border-t border-gray-200 bg-white flex gap-2">
                                    <input type="text" placeholder={currentUser ? "Add a comment..." : "Login to comment"} className="flex-1 bg-gray-100 border-0 rounded-lg px-4 text-sm outline-none focus:bg-white focus:ring-1 focus:ring-black" value={newComment} onChange={e => setNewComment(e.target.value)} disabled={!currentUser}/>
                                    <button type="submit" disabled={!currentUser || !newComment.trim()} className="p-2 bg-black text-white rounded-lg hover:bg-gray-800 disabled:opacity-50"><Send size={16}/></button>
                                </form>
                            )}
                        </>
                    ) : (
                        <div className="flex-1 overflow-y-auto p-4">
                            {isAdmin ? (
                                <div className="space-y-4">
                                    <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-2"><BarChart2 size={16}/> Survey Responses ({adminSurveys.length})</h3>
                                    {adminSurveys.length === 0 ? <p className="text-sm text-gray-400 italic">No surveys submitted yet.</p> : null}
                                    {adminSurveys.map(s => (
                                        <div key={s.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 text-sm">
                                            <div className="flex justify-between border-b pb-2 mb-2">
                                                <span className="font-bold">{s.userName}</span>
                                                <span className="text-gray-400 text-xs">{s.type === 'self-reflection' ? '(Author)' : ''} {s.createdAt ? formatDistanceToNow(s.createdAt.toDate()) : ''}</span>
                                            </div>
                                            <div className="space-y-3">
                                                <div><span className="text-[10px] font-bold text-purple-600 uppercase">Emotion</span><p className="text-gray-700 mt-0.5">{s.emotion}</p></div>
                                                <div><span className="text-[10px] font-bold text-blue-600 uppercase">Intent</span><p className="text-gray-700 mt-0.5">{s.intent}</p></div>
                                                <div><span className="text-[10px] font-bold text-green-600 uppercase">Opinion</span><p className="text-gray-700 mt-0.5">{s.opinion}</p></div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                surveySubmitted ? (
                                    <div className="h-full flex flex-col items-center justify-center text-center p-6 text-gray-500 animate-in fade-in">
                                        <div className="w-12 h-12 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-4"><Sparkles size={24}/></div>
                                        <h3 className="font-serif text-xl text-gray-900 mb-2">Thank you!</h3>
                                        <p className="text-sm">Your {isAuthor ? 'reflection' : 'interpretation'} has been recorded.</p>
                                    </div>
                                ) : (
                                    <form onSubmit={handleSurveySubmit} className="space-y-4 animate-in slide-in-from-right-4">
                                        <div className="bg-purple-50 p-4 rounded-xl mb-4 border border-purple-100">
                                            <h4 className="font-serif font-bold text-purple-900 mb-1">{isAuthor ? "Self Reflection" : "Poetic Interpretation"}</h4>
                                            <p className="text-xs text-purple-700">{isAuthor ? "Record your creative intent and feelings." : "Share your subjective experience. Your response is private."}</p>
                                        </div>
                                        <div className="space-y-4">
                                            {['emotion', 'intent', 'opinion'].map(field => (
                                                <div key={field}>
                                                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">{field === 'emotion' ? 'What emotions did you feel?' : field === 'intent' ? 'What is the intent?' : 'Your Opinion'}</label>
                                                    <textarea 
                                                        className="w-full p-3 bg-white border border-gray-200 rounded-lg text-sm focus:border-black outline-none resize-none" 
                                                        rows={2} 
                                                        value={surveyData[field]}
                                                        onChange={e => setSurveyData({...surveyData, [field]: e.target.value})}
                                                    />
                                                </div>
                                            ))}
                                            <button type="submit" disabled={!currentUser} className="w-full py-3 bg-black text-white rounded-lg font-bold text-sm hover:bg-gray-800 transition disabled:bg-gray-200 disabled:text-gray-400">
                                                {currentUser ? (isAuthor ? "Save Reflection" : "Submit Interpretation") : "Login to Participate"}
                                            </button>
                                        </div>
                                    </form>
                                )
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Home;