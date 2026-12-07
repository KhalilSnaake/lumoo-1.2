import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";

const KEY = "lumoo.device_id";

// Identifiant de l'appareil, tiré d'un générateur cryptographique : l'API s'en sert pour
// envoyer les push d'une commande passée en invité au téléphone qui l'a passée. Il doit
// donc être impossible à deviner (jamais Math.random).
export async function getDeviceId(): Promise<string> {
  let id = await AsyncStorage.getItem(KEY);
  if (!id) {
    id = Crypto.randomUUID();
    await AsyncStorage.setItem(KEY, id);
  }
  return id;
}
