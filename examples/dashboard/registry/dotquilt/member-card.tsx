import { LoadingRegion, SkeletonCircle, SkeletonLine } from '@dotquilt/react';
import { Card, CardContent } from '@/components/ui/card';

export interface Member {
  name: string;
  role: string;
  bio?: string;
}

export interface MemberCardProps {
  /** The member. Leave it out while it loads. */
  member?: Member;
  /** Whether to keep room for a line of bio while it loads. */
  bio?: boolean;
  /** Names the current request, so a stale answer can't settle a newer one. */
  cycle?: string;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * A profile card. While it loads, an avatar and lines of marks hold its
 * shape; when the member arrives, the marks take the real text's shape and
 * hand over. https://dotquilt.dev/docs/components/skeleton/
 */
export function MemberCard({ member, bio = true, cycle }: MemberCardProps) {
  return (
    <Card>
      <CardContent>
        <LoadingRegion
          aria-label="Team member"
          state={member ? 'ready' : 'pending'}
          cycle={cycle}
          placeholder={
            <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2">
              <SkeletonCircle className="row-span-2 size-12" />
              <SkeletonLine />
              <SkeletonLine className="w-3/5" />
              {bio ? <SkeletonLine className="col-span-2 mt-2 h-5" /> : null}
            </div>
          }
        >
          {member ? (
            <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1">
              <div
                aria-hidden="true"
                className="row-span-2 grid size-12 place-items-center rounded-full bg-muted font-medium"
              >
                {initials(member.name)}
              </div>
              <p className="font-medium leading-none">{member.name}</p>
              <p className="text-sm text-muted-foreground">{member.role}</p>
              {member.bio ? (
                <p className="col-span-2 mt-3 text-sm">{member.bio}</p>
              ) : null}
            </div>
          ) : null}
        </LoadingRegion>
      </CardContent>
    </Card>
  );
}
