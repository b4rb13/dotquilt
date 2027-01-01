'use client';
import { LoadingRegion, SkeletonBlock } from '@dotquilt/react';
import { useState } from 'react';

/** A photo that keeps its placeholder until the file is there. */
export function Photo({ src, alt }: { src?: string; alt?: string }) {
  // The address goes with the answer, so a new photo starts over.
  const [answer, setAnswer] = useState<{ src: string; failed: boolean }>();
  const { failed } = answer ?? {};
  const settled = src !== undefined && answer?.src === src;

  return (
    <LoadingRegion
      aria-label={alt ?? 'Photo'}
      state={settled ? 'ready' : 'pending'}
      timing={settled && failed ? { duration: 0 } : undefined}
      // A photo the browser already has shows no placeholder.
      delay={150}
      placeholder={<SkeletonBlock className="photo" />}
    >
      {settled && failed ? (
        <p className="photo missing">No photo</p>
      ) : (
        src && (
          <img
            className="photo"
            src={src}
            alt={alt ?? ''}
            width={600}
            height={400}
            loading="lazy"
            // In HTML from a server it can finish before React listens.
            ref={(image) => {
              if (image?.complete && answer?.src !== src)
                setAnswer({ src, failed: !image.naturalWidth });
            }}
            onLoad={() => setAnswer({ src, failed: false })}
            onError={() => setAnswer({ src, failed: true })}
          />
        )
      )}
    </LoadingRegion>
  );
}
