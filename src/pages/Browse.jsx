import React, { useEffect, useState, useRef } from 'react';
import { db } from '../firebase';
import { collection, query, where, getDocs, orderBy, getCountFromServer } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { Heart, ChevronDown, Check, MessageCircle, ChevronLeft, ChevronRight } from 'lucide-react';
import { PoemModal } from './Home';

const Browse = () => {
  const { currentUser } = useAuth();
  const [poems, setPoems] = useState([]);
  const [filteredPoems, setFilteredPoems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPoem, setSelectedPoem] = useState(null);

  const [filterType, setFilterType] = useState('All');
  const [sortType, setSortType] = useState('Newest');
  
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isSortOpen, setIsSortOpen] = useState(false);
  
  const filterRef = useRef(null);
  const sortRef = useRef(null);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 9;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (sortRef.current && !sortRef.current.contains(event.target)) {
        setIsSortOpen(false);
      }
      if (filterRef.current && !filterRef.current.contains(event.target)) {
        setIsFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const fetchPoems = async () => {
      try {
        const q = query(
          collection(db, 'poems'),
          where('isPublic', '==', true),
          orderBy('createdAt', 'desc')
        );
        const snapshot = await getDocs(q);
        
        const poemsData = await Promise.all(snapshot.docs.map(async (docSnap) => {
            const data = docSnap.data();
            const commentsColl = collection(db, 'poems', docSnap.id, 'comments');
            const countSnapshot = await getCountFromServer(commentsColl);
            const realCommentCount = countSnapshot.data().count;

            return { 
                id: docSnap.id, 
                ...data, 
                commentCount: realCommentCount
            };
        }));

        setPoems(poemsData);
        setFilteredPoems(poemsData);
      } catch (err) {
        console.error("Error fetching gallery:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchPoems();
  }, []);

  useEffect(() => {
    let result = [...poems];

    if (filterType !== 'All') {
      result = result.filter((p) => p.type === filterType);
    }

    if (sortType === 'Newest') {
      result.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    } else if (sortType === 'Most Popular') {
      result.sort((a, b) => (b.likes?.length || 0) - (a.likes?.length || 0));
    } else if (sortType === 'Most Discussed') {
      result.sort((a, b) => (b.commentCount || 0) - (a.commentCount || 0));
    }

    setFilteredPoems(result);
    setCurrentPage(1);
  }, [filterType, sortType, poems]);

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

  return (
    <div className="mx-auto w-full max-w-[1180px] px-6 py-12 min-h-screen">
      <div className="flex flex-col md:flex-row justify-between items-end mb-10 gap-6">
        <div>
          <h1 className="text-4xl font-serif font-bold mb-2">Poem Gallery</h1>
          <p className="text-gray-500">Explore the anthology of our community.</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto items-center">
          <div className="relative z-30" ref={filterRef}>
            <button
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className="flex items-center gap-2 bg-white border border-gray-200 px-4 py-2 rounded-lg shadow-sm hover:border-black transition-all group min-w-[180px] justify-between"
            >
              <div className="flex flex-col items-start">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Filter By</span>
                <span className="text-sm font-bold text-gray-900">
                  {filterType === 'All' ? 'All Types' : filterType}
                </span>
              </div>
              <ChevronDown
                size={14}
                className={`text-gray-400 transition-transform duration-200 ${
                  isFilterOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isFilterOpen && (
              <div className="absolute right-0 top-full mt-2 w-full min-w-[180px] bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-200">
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

          <div className="relative z-20" ref={sortRef}>
            <button
              onClick={() => setIsSortOpen(!isSortOpen)}
              className="flex items-center gap-2 bg-white border border-gray-200 px-4 py-2 rounded-lg shadow-sm hover:border-black transition-all group min-w-[180px] justify-between"
            >
              <div className="flex flex-col items-start">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Sort By</span>
                <span className="text-sm font-bold text-gray-900">
                  {sortType === 'Newest' && 'Newest'}
                  {sortType === 'Most Popular' && 'Popular'}
                  {sortType === 'Most Discussed' && 'Discussed'}
                </span>
              </div>
              <ChevronDown
                size={14}
                className={`text-gray-400 transition-transform duration-200 ${
                  isSortOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isSortOpen && (
              <div className="absolute right-0 top-full mt-2 w-full min-w-[180px] bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-200">
                {[
                  { label: 'Newest First', value: 'Newest' },
                  { label: 'Most Popular', value: 'Most Popular' },
                  { label: 'Most Discussed', value: 'Most Discussed' },
                ].map((option) => (
                  <button
                    key={option.value}
                    onClick={() => {
                      setSortType(option.value);
                      setIsSortOpen(false);
                    }}
                    className="w-full text-left px-4 py-3 text-sm hover:bg-gray-50 flex items-center justify-between group transition-colors"
                  >
                    <span className={sortType === option.value ? 'font-bold text-black' : 'text-gray-600'}>
                      {option.label}
                    </span>
                    {sortType === option.value && <Check size={14} className="text-black" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-gray-400">Loading gallery...</div>
      ) : (
        <>
          <div className="grid gap-6 w-full grid-cols-1 sm:justify-start sm:[grid-template-columns:repeat(auto-fill,360px)]">
            {currentPoems.length === 0 && (
              <div className="col-span-full text-center py-20 text-gray-400">
                No poems found matching your criteria.
              </div>
            )}

            {currentPoems.map((poem) => (
              <div
                key={poem.id}
                onClick={() => setSelectedPoem(poem)}
                className="group bg-white p-8 border border-gray-100 rounded-xl hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between h-[320px] relative overflow-hidden w-full sm:w-[360px]"
              >
                <div className="absolute top-0 right-0 w-20 h-20 bg-gray-50 rounded-bl-full -z-0 group-hover:bg-purple-50 transition-colors"></div>

                <div className="z-10">
                  <span className="inline-block text-[10px] font-bold tracking-widest text-purple-600 uppercase border border-purple-100 px-2 py-1 rounded mb-4 bg-white">
                    {poem.type}
                  </span>

                  <h3 className="text-2xl font-serif font-bold mb-3 line-clamp-1 group-hover:text-purple-900 transition-colors">
                    {poem.title}
                  </h3>

                  <p className="font-serif text-gray-600 line-clamp-4 leading-loose text-sm whitespace-pre-line">
                    {poem.content}
                  </p>
                </div>

                <div className="z-10 pt-6 mt-auto border-t border-gray-50 flex items-center justify-between text-gray-400 text-xs font-medium uppercase tracking-wide">
                  <span>By {poem.userName}</span>
                  <div className="flex gap-3">
                    <span className="flex items-center gap-1" title="Likes">
                      <Heart size={14} /> {poem.likes?.length || 0}
                    </span>
                    <span className="flex items-center gap-1" title="Comments">
                      <MessageCircle size={14} /> {poem.commentCount || 0}
                    </span>
                  </div>
                </div>
              </div>
            ))}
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
                      currentPage === number
                        ? 'bg-black text-white'
                        : 'text-gray-500 hover:bg-gray-50'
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
        </>
      )}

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

export default Browse;