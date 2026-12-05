import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, View, type DimensionValue, type StyleProp, type ViewStyle } from "react-native";

// Pulsation en opacité seulement (pas de width/height animés : léger sur Android d'entrée de gamme).
// Sans animation si l'utilisateur a demandé de réduire les animations.
function usePulse() {
  const opacity = useRef(new Animated.Value(1)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setReduceMotion(v));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.45, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);

  return opacity;
}

export function Skeleton({
  width = "100%",
  height,
  className = "",
  style,
}: {
  width?: DimensionValue;
  height: DimensionValue;
  className?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const opacity = usePulse();
  return (
    <Animated.View
      className={`rounded-lg bg-gray-200 ${className}`}
      style={[{ width, height, opacity }, style]}
    />
  );
}

// Un seul groupe accessible : le lecteur d'écran annonce « Chargement » une fois.
function Loading({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} importantForAccessibility="yes">
      {children}
    </View>
  );
}

function ProductCardSkeleton() {
  return (
    <View className="m-2 flex-1 overflow-hidden rounded-2xl border border-gray-100 bg-white">
      <Skeleton height={0} style={{ aspectRatio: 1 }} className="rounded-none" />
      <View className="px-3 pt-3">
        <Skeleton width="80%" height={16} />
        <Skeleton width="35%" height={12} className="mt-2" />
      </View>
      <View className="flex-row items-center justify-between px-3 pb-3 pt-3">
        <Skeleton width="45%" height={18} />
        <Skeleton width={44} height={44} className="rounded-full" />
      </View>
    </View>
  );
}

// Grille 2 colonnes, mêmes dimensions que ProductCard : pas de saut de contenu au chargement.
export function ProductGridSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <Loading label="Chargement des produits">
      <View className="px-2">
        {Array.from({ length: rows }, (_, i) => (
          <View key={i} className="flex-row">
            <ProductCardSkeleton />
            <ProductCardSkeleton />
          </View>
        ))}
      </View>
    </Loading>
  );
}

// Cartes de liste (commandes, livraisons, notifications).
export function CardListSkeleton({ count = 4, label = "Chargement" }: { count?: number; label?: string }) {
  return (
    <Loading label={label}>
      <View className="p-4">
        {Array.from({ length: count }, (_, i) => (
          <View key={i} className="mb-3 rounded-3xl bg-white p-4">
            <View className="flex-row items-center justify-between">
              <Skeleton width="55%" height={16} />
              <Skeleton width={72} height={24} className="rounded-full" />
            </View>
            <Skeleton width="30%" height={12} className="mt-2" />
            <Skeleton width="85%" height={14} className="mt-4" />
            <View className="mt-4 flex-row items-center justify-between border-t border-gray-100 pt-3">
              <Skeleton width={40} height={14} />
              <Skeleton width={90} height={18} />
            </View>
          </View>
        ))}
      </View>
    </Loading>
  );
}
