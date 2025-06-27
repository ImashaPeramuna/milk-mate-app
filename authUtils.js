import { auth, db } from './firebaseConfig';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

// Check authentication state and fetch user data
export const checkAuthState = (callback) => {
  return onAuthStateChanged(auth, async (user) => {
    if (user) {
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          callback({
            isLoggedIn: true,
            user: {
              uid: user.uid,
              email: user.email,
              ...userDoc.data(),
            },
          });
        } else {
          callback({ isLoggedIn: true, user: { uid: user.uid, email: user.email } });
        }
      } catch (error) {
        console.error('Error fetching user data:', error);
        callback({ isLoggedIn: false, user: null, error: error.message });
      }
    } else {
      callback({ isLoggedIn: false, user: null });
    }
  });
};

// Sign out the user
export const logoutUser = async (navigation) => {
  try {
    await signOut(auth);
    navigation.navigate('Login');
  } catch (error) {
    console.error('Logout error:', error);
    throw error;
  }
};