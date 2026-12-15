import { Skeleton, SkeletonGroup, repeat } from '../../Skeleton';

/** Mêmes tailles que le contenu : rien ne saute à l'arrivée des chiffres. */
export default function DashboardSkeleton() {
  return (
    <SkeletonGroup label="Chargement des chiffres…" className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,36fr)_minmax(0,22fr)_minmax(0,21fr)_minmax(0,21fr)]">
        {repeat(4, (i) => <Skeleton key={i} className="h-[172px] rounded-2xl" />)}
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,66fr)_minmax(0,34fr)]">
        <Skeleton className="h-[470px] rounded-2xl" />
        <Skeleton className="h-[470px] rounded-2xl" />
      </div>
    </SkeletonGroup>
  );
}
