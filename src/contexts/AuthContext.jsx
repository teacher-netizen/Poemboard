import React, { createContext, useContext, useEffect, useState } from "react";
import { auth, googleProvider, createUserWithEmailAndPassword, signInWithEmailAndPassword } from "../firebase";
import { signInWithPopup, signOut, onAuthStateChanged, updateProfile } from "firebase/auth";

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  function signup(email, password, name) {
    return createUserWithEmailAndPassword(auth, email, password).then(async (result) => {
        if(name) {
            await updateProfile(result.user, { displayName: name, photoURL: "https://api.dicebear.com/7.x/initials/svg?seed=" + name });
        }
        return result;
    });
  }

  function login(email, password) {
    return signInWithEmailAndPassword(auth, email, password);
  }

  function loginWithGoogle() {
    return signInWithPopup(auth, googleProvider);
  }

  function logout() {
    return signOut(auth);
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const value = {
    currentUser,
    signup,
    login,
    loginWithGoogle,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}