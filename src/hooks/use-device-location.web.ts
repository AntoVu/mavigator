import { useEffect } from 'react';

import { locationPermissionStore, setGpsLocation } from '@/state/user-location';

/**
 * Asks for the browser's location once and then follows it; see use-device-location.ts, the native
 * version. Straight to the browser, because expo-location passes it options it ignores: the "every 10
 * meters" filter never applied, so every noisy fix came through (now gps-filter.ts's job), and without
 * `enableHighAccuracy` a phone may answer from Wi-Fi and cell towers instead of GPS.
 */
export function useDeviceLocation() {
  useEffect(() => {
    // Browsers have no geolocation at all outside HTTPS.
    if (!navigator.geolocation) {
      locationPermissionStore.set('unavailable');
      return;
    }
    const watch = navigator.geolocation.watchPosition(
      ({ coords, timestamp }) => {
        locationPermissionStore.set('granted');
        setGpsLocation({ lat: coords.latitude, lng: coords.longitude }, coords.accuracy, coords.speed, timestamp);
      },
      (error) => {
        // A timeout or a lost signal comes and goes; keep the last position and keep watching.
        if (error.code === error.PERMISSION_DENIED) locationPermissionStore.set('denied');
        else if (locationPermissionStore.get() === 'unknown') locationPermissionStore.set('unavailable');
      },
      { enableHighAccuracy: true, maximumAge: 5_000 }
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, []);
}
