import { db } from '../firebase';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import type { GameVersion } from '../../types';

/**
 * Maps a game version to its shared Firestore leaderboard collection.
 * Keeps 'leaderboard' for Full mode so existing Full-campaign scores remain intact.
 */
export function getLeaderboardCollection(version: GameVersion = 'full'): string {
  if (version === 'short') return 'leaderboard_short';
  if (version === 'fun') return 'leaderboard_fun';
  return 'leaderboard';
}

/**
 * Posts high score to the secure Firebase Cloud Function endpoint.
 * @param name The name of the player.
 * @param score The net worth achieved.
 * @param days The number of days survived.
 * @param achievements Unlocked achievement IDs.
 * @param version Game duration version ('short' | 'fun' | 'full').
 */
export async function postHighScore(
  name: string,
  score: number,
  days: number = 1,
  achievements: string[] = [],
  version: GameVersion = 'full'
): Promise<boolean> {
  // Use VITE_FIREBASE_FUNCTIONS_URL environment variable, fallback to us-central1 default endpoint
  const url = import.meta.env.VITE_FIREBASE_FUNCTIONS_URL || "https://us-central1-starbucks-galaxy.cloudfunctions.net/submitScore";

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name, score, days, achievements, version })
    });
    return response.ok;
  } catch (error) {
    console.error("Error posting high score via secure endpoint:", error);
    return false;
  }
}

/**
 * Real-time subscription to the top 100 high scores in the global leaderboard
 * for a specific game version ('short', 'fun', or 'full').
 * @param callback Callback triggered on each snapshot update.
 * @param version Game duration version to subscribe to.
 */
export function subscribeToLeaderboard(callback: (scores: any[]) => void, version: GameVersion = 'full') {
  const colName = getLeaderboardCollection(version);
  const q = query(
    collection(db, colName),
    orderBy("score", "desc"),
    limit(100)
  );

  return onSnapshot(q, (snapshot) => {
    const scores: any[] = [];
    snapshot.forEach((doc) => {
      scores.push({ id: doc.id, ...doc.data() });
    });
    callback(scores);
  }, (error) => {
    console.error(`Leaderboard (${colName}) real-time connection error:`, error);
  });
}
