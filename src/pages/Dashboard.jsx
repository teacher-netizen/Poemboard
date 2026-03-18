import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../firebase';
import {
  collection,
  query,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  addDoc,
  where,
  onSnapshot
} from 'firebase/firestore';
import {
  Lock,
  Globe,
  Fingerprint,
  Activity,
  Type,
  Eye,
  ChevronDown,
  Edit3,
  HelpCircle,
  Sparkles,
  Filter,
  Check,
  ChevronLeft,
  ChevronRight,
  Download
} from 'lucide-react';
import { format } from 'date-fns';
import { PoemModal } from './Home';
import { useNavigate } from 'react-router-dom';

const tagStyle =
  'px-3 py-1 bg-gray-50 border border-gray-200 text-gray-600 text-xs font-medium rounded-full inline-block';

const StyleVisualizer = ({ data }) => {
  if (!data || !data.signature)
    return (
      <div className="text-gray-400 text-sm p-4 text-center">
        Write more poems to unlock your AI Style Analysis.
      </div>
    );

  const { signature, formatting, lexicon } = data;

  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-8 w-full animate-in fade-in min-w-0">
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Fingerprint className="w-5 h-5 text-purple-600 shrink-0" />
          <h4 className="font-serif font-bold text-gray-800 text-base">Signature Tone</h4>
        </div>

        <div className="space-y-4">
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-2">
              Tone
            </span>
            <div className="flex flex-wrap gap-2">
              {signature.tone?.map((t) => (
                <span
                  key={t}
                  className="px-2 py-1 bg-purple-50 text-purple-700 text-xs font-bold uppercase rounded-md border border-purple-100"
                >
                  {t}
                </span>
              ))}
            </div>
          </div>
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-2">
              Voice
            </span>
            <span className={tagStyle}>{signature.voice || signature.pov || 'Unknown'}</span>
          </div>
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-2">
              Style
            </span>
            <div className="flex flex-wrap gap-2 min-w-0">
              {signature.style && signature.style.length > 0 ? (
                signature.style.map((s, i) => (
                  <span key={i} className={tagStyle}>
                    {s}
                  </span>
                ))
              ) : (
                <span className="text-gray-400 italic text-xs">Analyzing...</span>
              )}
            </div>
          </div>
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-2">
              Themes
            </span>
            <div className="flex flex-wrap gap-2 min-w-0">
              {signature.themes && signature.themes.length > 0 ? (
                signature.themes.map((theme, i) => (
                  <span key={i} className={tagStyle}>
                    {theme}
                  </span>
                ))
              ) : (
                <span className="text-gray-400 italic text-xs">Analyzing...</span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="h-px bg-gray-100 w-full"></div>

      <div className="grid grid-cols-1 gap-4 min-w-0">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Activity className="w-4 h-4 text-blue-600 shrink-0" />
            <h4 className="font-bold text-xs text-gray-500 uppercase">Formatting</h4>
          </div>
          <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-50">
            <div className="flex justify-between items-center">
              <span className="text-xs text-gray-600">Avg words per line</span>
              <span className="font-mono font-bold text-lg text-blue-900">
                {Math.round(formatting?.avgLineLength || 0)}
              </span>
            </div>
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-2">
            <Type className="w-4 h-4 text-green-600 shrink-0" />
            <h4 className="font-bold text-xs text-gray-500 uppercase">Lexicon</h4>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-2 min-w-0">
            {lexicon?.topTokens?.map((token, i) => (
              <span
                key={i}
                className="text-sm font-serif text-gray-800 border-b border-gray-300 hover:border-black transition-colors break-words max-w-full"
              >
                {token}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const Dashboard = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [poems, setPoems] = useState([]);
  const [filteredPoems, setFilteredPoems] = useState([]);
  const [styleProfile, setStyleProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedPoem, setSelectedPoem] = useState(null);
  const [dropdownOpenId, setDropdownOpenId] = useState(null);

  const [filterType, setFilterType] = useState('All');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef(null);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const ADMIN_EMAILS = ['eunseoo1726@gmail.com', 'teacher@logncoding.com', 'qapp123123@gmail.com'];
  const isAdmin = currentUser && ADMIN_EMAILS.includes(currentUser.email);

  const downloadSurveyCSV = async () => {
    try {
      const poemsSnap = await getDocs(collection(db, 'poems'));
      let csvContent = "Poem Title,Poem Author,Survey User,Survey Type,Emotion,Intent,Opinion\n";

      for (const poemDoc of poemsSnap.docs) {
        const poemData = poemDoc.data();
        const surveysSnap = await getDocs(collection(db, 'poems', poemDoc.id, 'surveys'));

        surveysSnap.forEach(surveyDoc => {
          const s = surveyDoc.data();
          const escape = (str) => `"${(str || '').toString().replace(/"/g, '""')}"`;
          csvContent += `${escape(poemData.title)},${escape(poemData.userName)},${escape(s.userName)},${escape(s.type)},${escape(s.emotion)},${escape(s.intent)},${escape(s.opinion)}\n`;
        });
      }

      const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", "survey_results.csv");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      console.error("CSV Download Error:", e);
      alert("Failed to download surveys.");
    }
  };

  useEffect(() => {
    async function fetchData() {
      if (!currentUser) return;
      try {
        const q = query(collection(db, 'users', currentUser.uid, 'poems'));
        const querySnapshot = await getDocs(q);
        const fetchedPoems = querySnapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        fetchedPoems.sort((a, b) => b.createdAt?.seconds - a.createdAt?.seconds);
        setPoems(fetchedPoems);
        setFilteredPoems(fetchedPoems);

        const userDocRef = doc(db, 'users', currentUser.uid);
        const unsubscribe = onSnapshot(userDocRef, (docSnap) => {
          if (docSnap.exists() && docSnap.data().styleProfile) {
            setStyleProfile(docSnap.data().styleProfile);
          }
        });
        return () => unsubscribe();
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [currentUser]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (filterRef.current && !filterRef.current.contains(event.target)) {
        setIsFilterOpen(false);
      }
      if (dropdownOpenId && !event.target.closest('.visibility-dropdown')) {
        setDropdownOpenId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [dropdownOpenId]);

  useEffect(() => {
    let result = [...poems];
    if (filterType !== 'All') {
      result = result.filter((p) => p.type === filterType);
    }
    setFilteredPoems(result);
    setCurrentPage(1);
  }, [filterType, poems]);

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentPoems = filteredPoems.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredPoems.length / itemsPerPage);

  const handlePageChange = (pageNumber) => {
    if (pageNumber >= 1 && pageNumber <= totalPages) {
      setCurrentPage(pageNumber);
      window.scrollTo(0, 0);
    }
  };

  const getPoetLevel = (count) => {
    if (count >= 10) return 'Laureate';
    if (count >= 5) return 'Pro';
    if (count >= 1) return 'Aspiring';
    return 'Novice';
  };

  const handleVisibilityChange = async (poem, newStatus) => {
    setDropdownOpenId(null);
    if (poem.isPublic === newStatus) return;
    try {
      const poemRef = doc(db, 'users', currentUser.uid, 'poems', poem.id);
      await updateDoc(poemRef, { isPublic: newStatus });
      const publicPoemsRef = collection(db, 'poems');

      if (newStatus === false) {
        const q = query(publicPoemsRef, where('originalId', '==', poem.id));
        const snapshot = await getDocs(q);
        snapshot.forEach(async (d) => {
          await deleteDoc(doc(db, 'poems', d.id));
        });
      } else {
        const { id, ...data } = poem;
        await addDoc(publicPoemsRef, { ...data, isPublic: true, originalId: poem.id });
      }

      const updatedPoems = poems.map((p) => (p.id === poem.id ? { ...p, isPublic: newStatus } : p));
      setPoems(updatedPoems);
    } catch (err) {
      alert('Failed to update visibility.');
    }
  };

  const openPoemModal = async (poem) => {
    if (poem.isPublic) {
      try {
        const q = query(collection(db, 'poems'), where('originalId', '==', poem.id));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const publicDoc = snap.docs[0];
          setSelectedPoem({ ...publicDoc.data(), id: publicDoc.id });
        } else {
          setSelectedPoem(poem);
        }
      } catch (e) {
        console.error('Failed to sync discussion:', e);
        setSelectedPoem(poem);
      }
    } else {
      setSelectedPoem(poem);
    }
  };

  if (!currentUser) return <div className="p-20 text-center">Please log in.</div>;
  if (loading) return <div className="p-10 text-center">Loading your poetic footprint...</div>;

  const level = getPoetLevel(poems.length);

  return (
    <div className="w-full max-w-6xl mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-[256px_minmax(0,1fr)] lg:grid-cols-[272px_minmax(0,1fr)] gap-12">
      <div className="w-full min-w-0">
        <div className="flex items-center gap-4 mb-8 min-w-0">
          <img
            src={
              currentUser.photoURL ||
              `https://api.dicebear.com/7.x/initials/svg?seed=${currentUser.displayName}`
            }
            className="w-16 h-16 rounded-full border-2 border-gray-100 shrink-0"
            alt="User"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-4 mb-1">
              <h2 className="font-bold text-lg truncate">{currentUser.displayName}</h2>
              {isAdmin && (
                <button onClick={downloadSurveyCSV} className="flex items-center gap-1.5 px-3 py-1 bg-green-600 text-white text-xs font-bold rounded-full hover:bg-green-700 transition">
                  <Download size={12} /> Surveys CSV
                </button>
              )}
            </div>
            <div className="flex items-center gap-1 relative group cursor-help">
              <p className="text-xs text-gray-500">
                Poet Level: <span className="text-black font-semibold">{level}</span>
              </p>
              <HelpCircle size={12} className="text-gray-400" />
              <div className="absolute left-0 top-full mt-2 w-48 bg-gray-900 text-white p-3 rounded-lg shadow-xl z-50 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
                <div className="text-[10px] font-bold uppercase mb-2 border-b border-gray-700 pb-1">
                  Level System
                </div>
                <ul className="space-y-1 text-xs">
                  <li className="flex justify-between">
                    <span>Novice</span> <span className="text-gray-400">0 poems</span>
                  </li>
                  <li className="flex justify-between">
                    <span>Aspiring</span> <span className="text-gray-400">1+ poems</span>
                  </li>
                  <li className="flex justify-between">
                    <span>Pro</span> <span className="text-gray-400">5+ poems</span>
                  </li>
                  <li className="flex justify-between text-yellow-400">
                    <span>Laureate</span> <span>10+ poems</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
        <div className="sticky top-24 min-w-0">
          <h3 className="font-bold text-xs text-gray-400 uppercase tracking-widest mb-4">
            AI Style Analysis
          </h3>
          <StyleVisualizer data={styleProfile} />
        </div>
      </div>

      <div className="w-full min-w-0">
        <div className="mb-8 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_256px] gap-4 items-end sm:items-center w-full">
          <h3 className="font-serif text-3xl flex items-center gap-3 min-w-0">
            <span className="truncate">My Anthology</span>
            <span className="text-sm font-sans bg-gray-100 px-3 py-1 rounded-full text-gray-600 shrink-0">
              {poems.length}
            </span>
          </h3>

          <div className="relative z-30 justify-self-end w-[256px] min-w-[256px] max-w-[256px]" ref={filterRef}>
            <button
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className="flex items-center gap-2 bg-white border border-gray-200 px-3 py-2 rounded-lg shadow-sm hover:border-black transition-all group w-[256px] min-w-[256px] max-w-[256px] justify-between"
            >
              <div className="flex items-center gap-2 overflow-hidden min-w-0">
                <Filter size={14} className="text-gray-400 shrink-0" />
                <span className="text-sm font-bold text-gray-900 truncate">
                  {filterType === 'All' ? 'All Types' : filterType}
                </span>
              </div>
              <ChevronDown
                size={14}
                className={`text-gray-400 transition-transform duration-200 shrink-0 ${
                  isFilterOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isFilterOpen && (
              <div className="absolute right-0 top-full mt-2 w-[256px] min-w-[256px] max-w-[256px] bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-200 z-50">
                {['All', 'Free Verse', 'Haiku', 'Sonnet', 'Villanelle'].map((type) => (
                  <button
                    key={type}
                    onClick={() => {
                      setFilterType(type);
                      setIsFilterOpen(false);
                    }}
                    className="w-full text-left px-4 py-3 text-sm hover:bg-gray-50 flex items-center justify-between group transition-colors"
                  >
                    <span className={filterType === type ? 'font-bold text-black' : 'text-gray-600'}>
                      {type === 'All' ? 'All Types' : type}
                    </span>
                    {filterType === type && <Check size={14} className="text-black" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4 w-full min-w-0">
          {filteredPoems.length === 0 && (
            <div className="text-gray-400 py-10 text-center bg-gray-50 rounded-xl border border-dashed border-gray-200">
              {poems.length === 0
                ? 'No poems yet. Write one to see your style analysis!'
                : 'No poems found matching this filter.'}
            </div>
          )}

          {currentPoems.map((poem) => {
            const isAI =
              poem.isAI ||
              (poem.title && (poem.title.startsWith('AI:') || poem.title.startsWith('AI Var:')));
            const displayTitle = poem.title
              ? poem.title.replace(/^AI: Var: |^AI: |^AI Var: /, '')
              : 'Untitled Poem';

            return (
              <div
                key={poem.id}
                className="group border border-gray-100 p-6 rounded-xl hover:border-black transition-all bg-white hover:shadow-lg relative w-full min-w-0"
              >
                <div className="flex justify-between items-start mb-4 gap-4 min-w-0">
                  <div className="min-w-0 flex-1">
                    <h4 className="font-serif text-xl font-medium mb-1 truncate">{displayTitle}</h4>
                    <p className="text-xs text-gray-400 truncate">
                      {poem.type} •{' '}
                      {poem.createdAt ? format(poem.createdAt.toDate(), 'MMM d, yyyy') : 'Just now'}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 whitespace-nowrap">
                    {isAI && (
                      <div className="flex items-center gap-1 bg-[#F3E8FF] text-[#7E22CE] px-3 py-1.5 rounded-full text-xs font-bold border border-purple-100/50 whitespace-nowrap">
                        <Sparkles size={12} className="shrink-0" fill="currentColor" />
                        <span>AI Atelier</span>
                      </div>
                    )}

                    <div className="relative visibility-dropdown">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDropdownOpenId(dropdownOpenId === poem.id ? null : poem.id);
                        }}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition border whitespace-nowrap ${
                          poem.isPublic
                            ? 'bg-green-50 text-green-700 border-green-100'
                            : 'bg-gray-50 text-gray-600 border-gray-100'
                        }`}
                      >
                        {poem.isPublic ? <Globe size={12} /> : <Lock size={12} />}{' '}
                        {poem.isPublic ? 'Public' : 'Private'} <ChevronDown size={12} />
                      </button>
                      {dropdownOpenId === poem.id && (
                        <div className="absolute right-0 top-full mt-2 w-32 bg-white rounded-lg shadow-xl border border-gray-100 overflow-hidden z-20">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleVisibilityChange(poem, true);
                            }}
                            className="w-full text-left px-4 py-2 text-xs hover:bg-gray-50 flex items-center gap-2 text-green-700"
                          >
                            <Globe size={12} /> Public
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleVisibilityChange(poem, false);
                            }}
                            className="w-full text-left px-4 py-2 text-xs hover:bg-gray-50 flex items-center gap-2 text-gray-600"
                          >
                            <Lock size={12} /> Private
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <p className="font-serif text-gray-600 line-clamp-2 text-sm mb-4 leading-relaxed whitespace-pre-wrap">
                  {poem.content}
                </p>
                <div className="flex justify-end gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate('/write', { state: { editPoem: poem } });
                    }}
                    className="text-xs font-bold cursor-pointer hover:underline flex items-center gap-1 text-gray-500 hover:text-black"
                  >
                    <Edit3 size={12} /> Edit Draft
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openPoemModal(poem);
                    }}
                    className="text-xs font-bold cursor-pointer hover:underline flex items-center gap-1 text-gray-500 hover:text-black"
                  >
                    <Eye size={12} /> View Full
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {totalPages > 1 && (
          <div className="flex justify-center items-center mt-12 gap-2">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-30 disabled:hover:bg-white transition"
            >
              <ChevronLeft size={16} />
            </button>

            <div className="flex gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((number) => (
                <button
                  key={number}
                  onClick={() => handlePageChange(number)}
                  className={`w-8 h-8 flex items-center justify-center rounded-lg text-sm font-bold transition ${
                    currentPage === number ? 'bg-black text-white' : 'text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  {number}
                </button>
              ))}
            </div>

            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-30 disabled:hover:bg-white transition"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      {selectedPoem && (
        <PoemModal
          poem={selectedPoem}
          currentUser={currentUser}
          onClose={() => setSelectedPoem(null)}
          onLike={() => {}}
        />
      )}
    </div>
  );
};

export default Dashboard;