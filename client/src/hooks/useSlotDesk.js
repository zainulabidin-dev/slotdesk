import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api.js";

// Loads everything the views share. Public data (business, bookable
// services, team) loads for everyone; the diary, stats and hidden services
// only load with a signed-in staff/admin session. Bookings/stats are
// re-fetched after any change so the diary, KPIs and occupancy never drift.
export function useSlotDesk() {
  const [business, setBusiness] = useState(null);
  const [services, setServices] = useState([]);
  const [staff, setStaff] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [stats, setStats] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const userRef = useRef(null);
  userRef.current = user;

  const clearDiary = useCallback(() => {
    setBookings([]);
    setStats(null);
  }, []);

  const refreshDiary = useCallback(async () => {
    if (!userRef.current) return; // diary is signed-in only
    try {
      const [nextBookings, nextStats] = await Promise.all([api.listBookings(), api.stats()]);
      setBookings(nextBookings);
      setStats(nextStats);
    } catch (err) {
      if (err.status === 401) {
        // Session expired or the in-memory demo accounts reset.
        setUser(null);
        clearDiary();
        return;
      }
      throw err;
    }
  }, [clearDiary]);

  const refreshServices = useCallback(async () => {
    // Signed-in users also see hidden (inactive) services for management.
    setServices(await api.listServices(Boolean(userRef.current)));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextBusiness, nextServices, nextStaff, nextUser] = await Promise.all([
        api.business(),
        api.listServices(false),
        api.listStaff(),
        api.me().catch((err) => {
          if (err.status === 401) return null; // signed out is a normal state
          throw err;
        }),
      ]);
      setBusiness(nextBusiness);
      setStaff(nextStaff);
      setUser(nextUser);
      userRef.current = nextUser;
      if (nextUser) {
        setServices(await api.listServices(true));
        await refreshDiary();
      } else {
        setServices(nextServices);
        clearDiary();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [clearDiary, refreshDiary]);

  useEffect(() => {
    load();
  }, [load]);

  const afterSignIn = useCallback(async (nextUser) => {
    setUser(nextUser);
    userRef.current = nextUser;
    await Promise.all([refreshServices(), refreshDiary()]);
    return nextUser;
  }, [refreshDiary, refreshServices]);

  const login = useCallback(
    async (email, password) => afterSignIn(await api.login(email, password)),
    [afterSignIn]
  );

  const register = useCallback(
    async (name, email, password) => afterSignIn(await api.register(name, email, password)),
    [afterSignIn]
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      userRef.current = null;
      clearDiary();
      setServices(await api.listServices(false).catch(() => []));
    }
  }, [clearDiary]);

  return {
    business, services, staff, bookings, stats, user, loading, error,
    reload: load, refreshDiary, refreshServices, login, register, logout,
  };
}
