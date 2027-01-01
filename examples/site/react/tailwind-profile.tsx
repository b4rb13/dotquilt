'use client';
import {
  LoadingRegion,
  SkeletonCircle,
  SkeletonLine,
  SkeletonText,
} from '@dotquilt/react';

interface Person {
  name: string;
  bio: string;
  photo: string;
}

export function Profile({ person }: { person: Person | null }) {
  return (
    <LoadingRegion
      aria-label="Profile"
      state={person ? 'ready' : 'pending'}
      className="rounded-xl border p-4"
      placeholder={
        <div className="flex gap-4">
          <SkeletonCircle className="size-12" />
          <div className="grid flex-1 gap-2">
            <SkeletonLine className="w-2/5" />
            <SkeletonText lines={2} className="text-sm" />
          </div>
        </div>
      }
    >
      {person && (
        <div className="flex gap-4">
          <img src={person.photo} alt="" className="size-12 rounded-full" />
          <div className="grid flex-1 gap-2">
            <h3 className="font-semibold">{person.name}</h3>
            <p className="text-sm">{person.bio}</p>
          </div>
        </div>
      )}
    </LoadingRegion>
  );
}
