import React, { useState, useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { db } from './firebase'; 
import { collection, query, where, onSnapshot, orderBy, doc, updateDoc, deleteDoc } from 'firebase/firestore'; 
import Home from './pages/Home';
import WritePoem from './pages/WritePoem';
import Dashboard from './pages/Dashboard';
import AIWriter from './pages/AIWriter';
import Auth from './pages/Auth';
import Browse from './pages/Browse'; 
import { Menu, X, Bell, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const UserNav = ({ mobile = false, closeMenu }) => {
  const { currentUser, logout } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [showNotiDropdown, setShowNotiDropdown] = useState(false);
  const notiRef = useRef(null);

  useEffect(() => {
    if (!currentUser) return;
    const q = query(
        collection(db, "notifications"), 
        where("targetUserId", "==", currentUser.uid), 
        where("read", "==", false),
        orderBy("createdAt", "desc")
    );
    const unsubscribe = onSnapshot(q, (snap) => { 
        setNotifications(snap.docs.map(doc => ({ id: doc.id, ...doc.data() }))); 
    });
    return () => unsubscribe();
  }, [currentUser]);

  useEffect(() => {
      const handleClickOutside = (event) => {
          if (notiRef.current && !notiRef.current.contains(event.target)) {
              setShowNotiDropdown(false);
          }
      };
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const markAsRead = async (notiId) => {
      try {
          await updateDoc(doc(db, "notifications", notiId), { read: true });
      } catch(e) { console.error("Error marking read:", e); }
  };

  if (currentUser) {
    return (
      <div className={`flex ${mobile ? 'flex-col items-start gap-6' : 'items-center gap-6'}`}>
        {/* 알림 아이콘 및 드롭다운 */}
        <div className="relative" ref={notiRef}>
            <button 
                onClick={() => setShowNotiDropdown(!showNotiDropdown)} 
                className="relative p-1 text-gray-500 hover:text-black transition"
            >
                <Bell size={20} />
                {notifications.length > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                    </span>
                )}
            </button>

            {/* 알림 드롭다운 메뉴 */}
            {showNotiDropdown && (
                <div className={`absolute right-0 mt-3 w-80 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden z-50 ${mobile ? 'left-0' : ''}`}>
                    <div className="p-3 border-b border-gray-50 bg-gray-50/50 flex justify-between items-center">
                        <span className="text-xs font-bold uppercase text-gray-500">Notifications</span>
                        <span className="text-xs font-bold text-black">{notifications.length}</span>
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                        {notifications.length === 0 ? (
                            <div className="p-8 text-center text-sm text-gray-400">No new notifications.</div>
                        ) : (
                            notifications.map(noti => (
                                <div key={noti.id} className="p-4 border-b border-gray-50 hover:bg-gray-50 transition flex justify-between gap-3 items-start group">
                                    <div className="text-sm">
                                        <p className="text-gray-800">
                                            <span className="font-bold">{noti.fromUser}</span> 
                                            {noti.type === 'comment' ? ' commented on ' : ' reacted to '} 
                                            <span className="font-serif italic text-gray-600">"{noti.poemTitle}"</span>
                                        </p>
                                        <p className="text-[10px] text-gray-400 mt-1">
                                            {noti.createdAt ? formatDistanceToNow(noti.createdAt.toDate()) + ' ago' : 'Just now'}
                                        </p>
                                    </div>
                                    <button 
                                        onClick={() => markAsRead(noti.id)} 
                                        className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition"
                                        title="Mark as read"
                                    >
                                        <X size={14} />
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>

        {/* 프로필 및 대시보드 링크 */}
        <Link to="/dashboard" onClick={closeMenu} className="flex items-center gap-3 group">
            <img src={currentUser.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${currentUser.displayName}`} alt="Profile" className="w-8 h-8 rounded-full border border-gray-200 group-hover:border-black transition" />
            {mobile && <span className="font-medium">My Dashboard</span>}
        </Link>
        
        <button onClick={() => { logout(); closeMenu && closeMenu(); }} className="text-sm font-medium text-gray-500 hover:text-black">Logout</button>
      </div>
    );
  }

  return (
    <div className={`flex ${mobile ? 'flex-col gap-2' : 'items-center gap-4'}`}>
        <Link to="/login" onClick={closeMenu} className={`text-sm font-medium text-gray-600 hover:text-black ${mobile ? 'py-2' : ''}`}>Sign In</Link>
        <Link to="/signup" onClick={closeMenu} className={`bg-black text-white rounded-full font-medium hover:bg-gray-800 transition ${mobile ? 'w-full py-3 text-center' : 'px-4 py-2 text-sm'}`}>Sign Up</Link>
    </div>
  );
};

const Navigation = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => { setIsMenuOpen(false); }, [location]);
  
  const closeMenu = () => setIsMenuOpen(false);
  const getLinkClass = (path) => {
    const isActive = location.pathname === path;
    return `relative hover:text-black transition py-2 ${isActive ? 'text-black font-semibold after:content-[""] after:absolute after:left-0 after:bottom-0 after:w-full after:h-[2px] after:bg-black' : 'text-gray-500'}`;
  };

  return (
    <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur-md w-full border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center relative z-50">
        <Link to="/" className="text-2xl font-serif font-bold tracking-tighter" onClick={closeMenu}>Poet&apos;s Corner.</Link>

        <div className="hidden md:flex items-center gap-8">
          <div className="flex gap-6 text-sm font-medium">
            <Link to="/browse" className={getLinkClass('/browse')}>Browse</Link> {/* [추가] 상단 네비에도 Browse 추가 */}
            <Link to="/write" className={getLinkClass('/write')}>Write</Link>
            <Link to="/ai-writer" className={getLinkClass('/ai-writer')}>AI Writer</Link>
          </div>
          <UserNav />
        </div>

        <button className="md:hidden p-1 relative z-50" onClick={() => setIsMenuOpen(!isMenuOpen)}>
          {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {isMenuOpen && (
        <div className="fixed inset-0 z-40 bg-white/95 backdrop-blur-xl h-screen w-full flex flex-col pt-24 px-6 gap-8 md:hidden animate-in fade-in duration-200">
          <div className="flex flex-col gap-6 text-2xl font-serif font-medium text-gray-900">
            <Link to="/" onClick={closeMenu} className="border-b border-gray-100 pb-4">Home</Link>
            <Link to="/browse" onClick={closeMenu} className="border-b border-gray-100 pb-4">Gallery</Link>
            <Link to="/write" onClick={closeMenu} className="border-b border-gray-100 pb-4">Write a Poem</Link>
            <Link to="/ai-writer" onClick={closeMenu} className="border-b border-gray-100 pb-4">AI Collaborator</Link>
          </div>
          <div className="mt-auto mb-12"><UserNav mobile={true} closeMenu={closeMenu} /></div>
        </div>
      )}
    </nav>
  );
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="min-h-screen flex flex-col text-gray-900 font-sans">
          <Navigation />
          <main className="flex-grow flex flex-col">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/browse" element={<Browse />} /> {/* [추가] 라우트 추가 */}
              <Route path="/write" element={<WritePoem />} />
              <Route path="/ai-writer" element={<AIWriter />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/login" element={<Auth isSignup={false} />} />
              <Route path="/signup" element={<Auth isSignup={true} />} />
            </Routes>
          </main>
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;