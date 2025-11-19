import { useEffect, useRef } from 'react';

// Hook to track if component is mounted
export function useMounted() {
  const mountedRef = useRef(false);
  
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  
  return mountedRef;
}

