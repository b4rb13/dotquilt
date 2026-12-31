'use client';

import { LoadingRegion, SkeletonText } from '@dotquilt/react';
import { useEffect, useState } from 'react';

export function Summary() {
  const [text, setText] = useState<string>();

  useEffect(() => {
    fetch('/api/summary')
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((summary) => setText(summary.text))
      .catch(() => setText('The summary couldn’t be loaded.'));
  }, []);

  return (
    <LoadingRegion
      state={text ? 'ready' : 'pending'}
      aria-label="Quarterly summary"
      placeholder={<SkeletonText lines={3} />}
    >
      <p>{text}</p>
    </LoadingRegion>
  );
}
