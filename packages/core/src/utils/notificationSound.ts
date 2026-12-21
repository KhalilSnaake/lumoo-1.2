// Son signature Lumoo pour les notifications (boutique et console).
// Le fichier est servi par chaque application web : public/sounds/lumoo_notif.wav (35 Ko, mis en cache).
// Sur le téléphone, c'est le canal de notification Android / le push iOS qui joue le même son :
// ici, tout est sans effet là où l'objet Audio n'existe pas.

const SOUND_URL = '/sounds/lumoo_notif.wav';
const PREF_KEY = 'lumoo:notification-sound';
const MIN_GAP_MS = 1500; // plusieurs notifications d'un coup : un seul son

let audio: HTMLAudioElement | null = null;
let unlocked = false;
let lastPlayedAt = 0;

const canPlay = () =>
  typeof window !== 'undefined' && typeof window.Audio !== 'undefined' && typeof document !== 'undefined';

const getAudio = () => {
  if (!audio) {
    audio = new Audio(SOUND_URL);
    audio.preload = 'auto';
    audio.volume = 0.8;
  }
  return audio;
};

export function isNotificationSoundEnabled(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setNotificationSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(PREF_KEY, enabled ? 'on' : 'off');
  } catch {
    // stockage indisponible (navigation privée) : réglage valable pour cette visite seulement
  }
}

/**
 * Les navigateurs refusent de jouer un son tant que la personne n'a pas touché la page.
 * Au premier clic ou à la première touche, on joue le son en muet pour « débloquer » l'audio :
 * les notifications suivantes pourront sonner, même onglet en arrière-plan.
 * Renvoie la fonction qui retire les écouteurs.
 */
export function primeNotificationSound(): () => void {
  if (!canPlay() || unlocked) return () => {};
  const events = ['pointerdown', 'keydown'] as const;
  const remove = () => events.forEach((e) => window.removeEventListener(e, unlock));
  function unlock() {
    remove();
    const a = getAudio();
    a.muted = true;
    a.play()
      .then(() => {
        a.pause();
        a.currentTime = 0;
        unlocked = true;
      })
      .catch(() => { /* refusé : on réessaiera au prochain son */ })
      .finally(() => { a.muted = false; });
  }
  events.forEach((e) => window.addEventListener(e, unlock, { passive: true }));
  return remove;
}

/** Joue le son Lumoo. `force` : ignore le réglage « son coupé » (bouton « Écouter »). */
export function playNotificationSound(force = false): void {
  if (!canPlay() || (!force && !isNotificationSoundEnabled())) return;
  const now = Date.now();
  if (!force && now - lastPlayedAt < MIN_GAP_MS) return;
  lastPlayedAt = now;
  try {
    const a = getAudio();
    a.muted = false;
    a.currentTime = 0;
    void a.play().catch(() => { /* pas encore de geste de la personne : silencieux */ });
  } catch {
    // silencieux
  }
}
