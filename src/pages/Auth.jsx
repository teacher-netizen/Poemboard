import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { Feather, ArrowRight, Loader2 } from 'lucide-react';

const Auth = ({ isSignup = false }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState(''); // Only for signup
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { signup, login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isSignup) {
        await signup(email, password, name);
        navigate('/'); 
      } else {
        await login(email, password);
        navigate('/'); 
      }
    } catch (err) {
      setError('Failed to ' + (isSignup ? 'create an account' : 'sign in') + ': ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
      try {
          await loginWithGoogle();
          navigate('/');
      } catch(e) { setError('Google sign in failed'); }
  }

  return (
    <div className="min-h-[calc(100vh-80px)] flex items-center justify-center bg-[#fdfbf7] p-4">
      <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-xl border border-gray-100">
        <div className="text-center mb-8">
            <h2 className="text-3xl font-serif font-bold mb-2">{isSignup ? "Join the Circle" : "Welcome Back"}</h2>
            <p className="text-gray-500 text-sm">
                {isSignup ? "Start your poetic journey today." : "Continue writing your anthology."}
            </p>
        </div>

        {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm mb-6">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignup && (
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Pen Name</label>
              <input type="text" required className="w-full p-3 border border-gray-200 rounded-lg outline-none focus:border-black transition" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Email</label>
            <input type="email" required className="w-full p-3 border border-gray-200 rounded-lg outline-none focus:border-black transition" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Password</label>
            <input type="password" required className="w-full p-3 border border-gray-200 rounded-lg outline-none focus:border-black transition" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>

          <button type="submit" disabled={loading} className="w-full bg-black text-white py-3 rounded-lg font-bold flex justify-center items-center gap-2 hover:bg-gray-800 transition">
            {loading ? <Loader2 className="animate-spin" size={20}/> : (isSignup ? "Sign Up" : "Sign In")} <ArrowRight size={16}/>
          </button>
        </form>
        
        <div className="mt-6">
            <div className="relative">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200"></div></div>
                <div className="relative flex justify-center text-sm"><span className="px-2 bg-white text-gray-500">Or continue with</span></div>
            </div>
            <button onClick={handleGoogle} className="mt-4 w-full bg-white border border-gray-200 text-gray-700 py-3 rounded-lg font-medium hover:bg-gray-50 transition flex justify-center items-center gap-2">
                 <span className="font-bold">G</span> Google
            </button>
        </div>

        <div className="mt-6 text-center text-sm">
            {isSignup ? (
                <p className="text-gray-500">Already have an account? <Link to="/login" className="font-bold text-black underline">Sign In</Link></p>
            ) : (
                <p className="text-gray-500">Don't have an account? <Link to="/signup" className="font-bold text-black underline">Sign Up</Link></p>
            )}
        </div>
      </div>
    </div>
  );
};

export default Auth;