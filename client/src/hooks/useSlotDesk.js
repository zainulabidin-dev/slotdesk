import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api.js";

// Loads everything the three views share. Bookings/stats are re-fetched
// after any change so the diary, KPIs and occupancy never drift apart.
export function useSlotDesk() {
  const [business, setBusiness] = useState(null);
  const [services, setServices] = useState([]);
  const [staff, setStaff] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshDiary = useCallback(async () => {
    const [nextBookings, nextStats] = await Promise.all([api.listBookings(), api.stats()]);
    setBookings(nextBookings);
    setStats(nextStats);
  }, []);

  const refreshServices = useCallback(async () => {
    setServices(await api.listServices(true));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextBusiness, nextServices, nextStaff] = await Promise.all([
        api.business(),
        api.listServices(true),
        api.listStaff(),
      ]);
      setBusiness(nextBusiness);
      setServices(nextServices);
      setStaff(nextStaff);
      await refreshDiary();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [refreshDiary]);

  useEffect(() => {
    load();
  }, [load]);

  return {
    business, services, staff, bookings, stats, loading, error,
    reload: load, refreshDiary, refreshServices,
  };
}
