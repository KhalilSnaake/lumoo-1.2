import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Check, Copy } from "lucide-react-native";

/**
 * Icône « copier » à placer à droite d'un numéro de commande ou d'un code (zone de 44 × 44).
 * Après la copie, l'icône devient une coche pendant 2 s et le lecteur d'écran l'annonce.
 */
export function CopyButton({
  value,
  label,
  color = "#4B5563",
  size = 18,
  pressedClassName = "active:bg-gray-100",
}: {
  value: string;
  /** Ce qui est copié (nom masculin), pour le lecteur d'écran : « numéro de commande », « code de livraison ». */
  label: string;
  color?: string;
  size?: number;
  pressedClassName?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const copy = async () => {
    await Clipboard.setStringAsync(value);
    setCopied(true);
    AccessibilityInfo.announceForAccessibility(`${capitalize(label)} copié`);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Pressable
      onPress={copy}
      accessibilityRole="button"
      accessibilityLabel={copied ? `${capitalize(label)} copié` : `Copier le ${label}`}
      className={`h-11 w-11 items-center justify-center rounded-full ${pressedClassName}`}
    >
      {copied ? <Check size={size} color={color} /> : <Copy size={size} color={color} />}
    </Pressable>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
