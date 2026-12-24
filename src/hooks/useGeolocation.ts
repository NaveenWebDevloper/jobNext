import { useCallback, useEffect, useState } from 'react';
import { findNearestDistrict } from '../utils/domainLogic';

const GEO_STORAGE_KEY = 'jobznext_geo_coords';

export interface GeoCoords {
  lat: number;
  lng: number;
}

export function useGeolocation() {
  const [coords, setCoords] = useState<GeoCoords | null>(() => {
    try {
      const saved = localStorage.getItem(GEO_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as GeoCoords) : null;
    } catch {
      return null;
    }
  });
  const [status, setStatus] = useState<'idle' | 'requesting' | 'granted' | 'denied' | 'unsupported'>(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return 'unsupported';
    return coords ? 'granted' : 'idle';
  });

  const nearest = coords ? findNearestDistrict(coords.lat, coords.lng) : null;

  useEffect(() => {
    if (!coords) return;
    try {
      localStorage.setItem(GEO_STORAGE_KEY, JSON.stringify(coords));
    } catch {
      // ignore storage errors
    }
  }, [coords]);

  const requestLocation = useCallback((): Promise<GeoCoords | null> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unsupported');
      return Promise.resolve(null);
    }
    setStatus('requesting');
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setCoords(next);
          setStatus('granted');
          resolve(next);
        },
        () => {
          setStatus('denied');
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 }
      );
    });
  }, []);

  const clearLocation = useCallback(() => {
    setCoords(null);
    setStatus('idle');
    try {
      localStorage.removeItem(GEO_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return {
    coords,
    nearestDistrict: nearest?.district || null,
    nearestState: nearest?.state || null,
    status,
    requestLocation,
    clearLocation,
  };
}

