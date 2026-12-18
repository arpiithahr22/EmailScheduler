import { useCallback, useState } from "react";
import { jwtDecode } from "jwt-decode";
import { setAuthToken } from "../api";

const TOKEN_KEY = "reachinbox_token";

export const googleEnabled = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);

export interface User {
  name: string;
  email: string;
  picture?: string;
}

interface Claims {
  name?: string;
  email: string;
  picture?: string;
  exp: number;
}

const demoUser: User = { name: "Demo User", email: "demo@reachinbox.local" };

const toUser = (claims: Claims): User => ({
  name: claims.name ?? claims.email,
  email: claims.email,
  picture: claims.picture,
});

function readStoredUser(): User | null {
  if (!googleEnabled) return demoUser;

  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return null;

  try {
    const claims = jwtDecode<Claims>(token);

    if (claims.exp * 1000 <= Date.now()) {
      localStorage.removeItem(TOKEN_KEY);
      return null;
    }

    setAuthToken(token);
    return toUser(claims);
  } catch {
    localStorage.removeItem(TOKEN_KEY);
    return null;
  }
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(readStoredUser);

  const login = useCallback((token: string) => {
    localStorage.setItem(TOKEN_KEY, token);
    setAuthToken(token);
    setUser(toUser(jwtDecode<Claims>(token)));
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setAuthToken(null);
    setUser(googleEnabled ? null : demoUser);
  }, []);

  return { user, login, logout };
}
