'use client';
import { LoadingRegion, SkeletonText } from '@dotquilt/react';
import { useEffect, useState } from 'react';
import { Photo } from './photo';

interface Place {
  id: string;
  name: string;
  photo: string;
}

export function Places() {
  const [places, setPlaces] = useState<Place[]>();

  useEffect(() => {
    const request = new AbortController();
    fetch('/api/places', { signal: request.signal })
      .then((response) => response.json())
      .then(setPlaces, () => {});
    return () => request.abort();
  }, []);

  return (
    <div className="places">
      {(places ?? [undefined, undefined, undefined]).map((place, index) => (
        // The name hands over with the data, each photo when it is there. The
        // key stays the same, so a placeholder turns into its place.
        <div key={index} className="place">
          <Photo src={place?.photo} alt={place?.name} />
          <LoadingRegion
            aria-label={place?.name ?? 'Place'}
            state={place ? 'ready' : 'pending'}
            placeholder={<SkeletonText lines={1} />}
          >
            <p>{place?.name}</p>
          </LoadingRegion>
        </div>
      ))}
    </div>
  );
}
