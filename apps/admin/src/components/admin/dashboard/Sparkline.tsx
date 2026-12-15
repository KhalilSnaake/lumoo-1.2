import { useId } from 'react';
import { smoothPath } from './series';

const W = 120;
const H = 40;

/** Autant de valeurs ou moins : des barres, comme dans le grand graphique (une courbe inventerait une tendance). */
const FEW = 3;

/** Mini-courbe de tendance. `null` = pas de valeur à cet endroit (ex. panier moyen sans commande). */
export default function Sparkline({ values, className, area = false }: { values: (number | null)[]; className?: string; area?: boolean }) {
  const id = useId();
  const known = values.flatMap((v, i) => (v === null ? [] : [[i, v] as const]));
  // Moins de deux valeurs, ou que des zéros : il n'y a pas de tendance à montrer.
  if (known.length < 2 || known.every(([, v]) => v === 0)) return null;
  const max = Math.max(...known.map(([, v]) => v));
  const points = known.map(([i, v]): [number, number] => [2 + (i / (values.length - 1)) * (W - 4), H - 3 - (v / max) * (H - 6)]);
  if (known.filter(([, v]) => v > 0).length <= FEW) {
    return (
      <svg aria-hidden="true" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={className}>
        <path d={`M0,${H - 1}H${W}`} stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {points.map(([x, y], i) => known[i][1] > 0 && <path key={x} d={`M${x},${H - 1}V${y + 2}`} stroke="currentColor" strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
      </svg>
    );
  }
  const line = smoothPath(points);
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={className}>
      {area && (
        <>
          <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity="0.28" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
          <path d={`${line}L${points[points.length - 1][0]},${H}L${points[0][0]},${H}Z`} fill={`url(#${id})`} />
        </>
      )}
      <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
