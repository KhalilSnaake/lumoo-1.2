import { useEffect, useState } from "react";
import { AccessibilityInfo, Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { ArrowRight } from "lucide-react-native";

// Bannière d'accueil, à l'image du site (HeroBanner) : mêmes photos, mêmes messages, même vert.
// Photos embarquées dans l'appli (aucune data consommée), texte jamais posé sur la photo.
const PRIMARY = "#174d27"; // vert foncé du site (contraste 8:1 sur le fond)
const TINT = "#d6eedb"; // fond vert doux du site

const SLIDES = [
  {
    line1: "Votre marché,",
    line2: "livré chez vous.",
    image: require("../../assets/images/hero/hero-1.webp"),
    alt: "Commerçante souriante tenant un panier de légumes frais au marché",
    position: { left: "60%", top: "30%" },
  },
  {
    line1: "Livré à votre porte,",
    line2: "avec le sourire.",
    image: require("../../assets/images/hero/hero-2.webp"),
    alt: "Livreur Lumoo remettant un carton de légumes frais à une cliente souriante, devant chez elle",
    position: { left: "88%", top: "40%" },
  },
  {
    line1: "Des produits frais,",
    line2: "choisis avec soin.",
    image: require("../../assets/images/hero/hero-3.webp"),
    alt: "Commerçante souriante choisissant une tomate sur son étal, à côté d'un carton Lumoo rempli de légumes frais",
    position: { left: "75%", top: "30%" },
  },
] as const;

const DELAY = 6000;

export function HomeHero() {
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => sub.remove();
  }, []);

  // Défile tout seul toutes les 6 s (comme le site) ; avec « moins d'animations », sans fondu.
  useEffect(() => {
    const t = setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), DELAY);
    return () => clearTimeout(t);
  }, [index]);

  const slide = SLIDES[index];

  return (
    <View
      accessibilityRole="summary"
      accessibilityLabel={`${slide.line1} ${slide.line2}`}
      className="overflow-hidden rounded-3xl"
      style={{ backgroundColor: TINT }}
    >
      <Image
        source={slide.image}
        accessibilityLabel={slide.alt}
        contentFit="cover"
        contentPosition={slide.position}
        transition={reduceMotion ? 0 : 400}
        style={{ width: "100%", aspectRatio: 2.1 }}
      />
      <View className="px-4 pb-4 pt-3">
        <Text className="font-display text-[26px] leading-8" style={{ color: PRIMARY }}>
          {slide.line1}
          {"\n"}
          <Text style={{ color: "#16a34a" }}>{slide.line2}</Text>
        </Text>
        <View className="mt-3 flex-row items-center justify-between">
          <Pressable
            onPress={() => router.push("/catalogue")}
            accessibilityRole="button"
            className="min-h-12 flex-row items-center rounded-2xl px-5 active:scale-95"
            style={{ backgroundColor: PRIMARY }}
          >
            <Text className="font-display-semibold text-base text-white">Voir les produits</Text>
            <ArrowRight size={18} color="#ffffff" style={{ marginLeft: 8 }} />
          </Pressable>
          {/* Points : position dans la bannière ; chacun ouvre sa photo. */}
          <View className="flex-row items-center">
            {SLIDES.map((s, i) => (
              <Pressable
                key={s.line1}
                onPress={() => setIndex(i)}
                accessibilityRole="button"
                accessibilityLabel={`Image ${i + 1} sur ${SLIDES.length}`}
                accessibilityState={{ selected: i === index }}
                className="h-11 w-7 items-center justify-center"
              >
                <View
                  className="h-2.5 rounded-full"
                  style={{ width: i === index ? 18 : 10, backgroundColor: i === index ? PRIMARY : "#9fbfa7" }}
                />
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}
