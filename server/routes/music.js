import express from "express";

const router = express.Router();
const LISTENBRAINZ_USER = process.env.LISTENBRAINZ_USER || "cruaz";
const LISTENBRAINZ_API = "https://api.listenbrainz.org/1";

function normalizeListen(listen) {
  const metadata = listen?.track_metadata;
  if (!metadata?.track_name) return null;

  const artist = metadata.artist_name || "Unknown Artist";
  const title = metadata.track_name;
  const album = metadata.release_name || "";

  return {
    title,
    artist,
    album,
    albumArt: null,
    url: `https://open.spotify.com/search/${encodeURIComponent(`${artist} ${title}`)}`,
    playedAt: listen.listened_at || null,
  };
}

async function fetchListen(path) {
  const response = await fetch(`${LISTENBRAINZ_API}${path}`, {
    signal: AbortSignal.timeout(8000),
    headers: { "User-Agent": "CruazBlog/1.0 (music widget)" },
  });

  if (!response.ok) {
    throw new Error(`ListenBrainz API ${response.status}`);
  }

  return response.json();
}

router.get("/music/now-playing", async (req, res) => {
  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  res.set("Pragma", "no-cache");

  try {
    const username = encodeURIComponent(LISTENBRAINZ_USER);
    const nowPlayingData = await fetchListen(`/user/${username}/playing-now`);
    const current = normalizeListen(nowPlayingData?.payload?.listens?.[0]);

    if (current) {
      return res.json({ isPlaying: true, ...current });
    }

    const recentData = await fetchListen(`/user/${username}/listens?count=1`);
    const lastPlayed = normalizeListen(recentData?.payload?.listens?.[0]);

    return res.json({ isPlaying: false, lastPlayed });
  } catch (err) {
    console.error("ListenBrainz fetch error:", err.message);
    return res.json({ isPlaying: false, error: "Music status is temporarily unavailable" });
  }
});

export default router;
