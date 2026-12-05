// api/get-bookreviews.js

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  try {
    const response = await fetch(`${process.env.SUPABASE_URL}/rest/v1/bookreviews?select=title,stars,review,created_at,cover_url`, {
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE}`,
      },
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(500).json({ error: 'Failed to fetch book reviews from Supabase', details: errText });
    }

    const reviews = await response.json();

    const emojiStars = (stars) => {
      const match = stars.match(/(\d+)/);
      if (!match) return stars;
      const num = Math.min(parseInt(match[1]), 5);
      return '⭐'.repeat(num);
    };

    const enrichedReviews = reviews.map(({ cover_url, ...r }) => ({
      ...r,
      emojiStars: emojiStars(r.stars),
      coverUrl: cover_url || null,
    }));

    const sorted = enrichedReviews.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    // Let Vercel serve a saved copy for an hour, then refresh it in the background.
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');

    return res.status(200).json({ reviews: sorted });

  } catch (err) {
    console.error('[Server Error]', err);
    return res.status(500).json({ error: 'Internal Server Error', details: err.message });
  }
}