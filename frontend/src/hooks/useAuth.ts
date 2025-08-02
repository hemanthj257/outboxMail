/* eslint-disable @typescript-eslint/no-unused-vars */
import { useEffect, useState } from "react";

interface AuthResponse {
  user: {
    email: string;
    name?: string;
  };
  authenticated: boolean;
}

export function useAuth() {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [user, setUser] = useState<AuthResponse["user"] | null>(null);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch("/auth/user", {
          credentials: "include",
        });

        if (!res.ok) throw new Error("Not authenticated");

        const data: AuthResponse = await res.json();
        setAuthenticated(data.authenticated);   
        setUser(data.user);
      } catch (err) {
        setAuthenticated(false);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  return { loading, authenticated, user };
}
