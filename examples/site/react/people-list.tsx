'use client';
import { LoadingRegion, SkeletonCircle, SkeletonText } from '@dotquilt/react';

interface Person {
  id: string;
  name: string;
  role: string;
  photo: string;
}

interface Props {
  /** Names the request, such as the team's id: a new one loads again. */
  team: string;
  /** What your data library gives you. Leave it out until it arrives. */
  people?: Person[] | undefined;
  failed: boolean;
}

export function PeopleList({ team, people, failed }: Props) {
  return (
    <LoadingRegion
      aria-label="People"
      state={people || failed ? 'ready' : 'pending'}
      cycle={team}
      // An error replaces the placeholder at once, without the handoff.
      timing={failed ? { duration: 0 } : undefined}
      // The same list and row classes as the content, so the layout matches.
      placeholder={
        <ul className="people">
          {['a', 'b', 'c'].map((key) => (
            <li key={key} className="person">
              <SkeletonCircle style={{ width: 40 }} />
              <SkeletonText lines={2} />
            </li>
          ))}
        </ul>
      }
    >
      {failed ? (
        <p role="alert">We couldn't load the team. Try again later.</p>
      ) : (
        <ul className="people">
          {people?.map((person) => (
            <li key={person.id} className="person">
              <img src={person.photo} alt="" width={40} height={40} />
              <p>
                {person.name}
                <br />
                {person.role}
              </p>
            </li>
          ))}
        </ul>
      )}
    </LoadingRegion>
  );
}
