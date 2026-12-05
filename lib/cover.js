// Finds a book cover on Open Library. Returns an image address, or null.

async function search(params, signal) {
  const query = new URLSearchParams({ ...params, limit: '5', fields: 'cover_i' });
  const res = await fetch(`https://openlibrary.org/search.json?${query}`, { signal });
  if (!res.ok) throw new Error(`Open Library returned ${res.status}`);
  const data = await res.json();
  const match = (data.docs || []).find(doc => doc.cover_i);
  return match ? `https://covers.openlibrary.org/b/id/${match.cover_i}-M.jpg` : null;
}

// Expects "Title by Author"; also works with just a title.
export async function findCover(bookTitle, timeoutMs = 6000) {
  const text = bookTitle.trim();
  const split = text.lastIndexOf(' by ');
  const signal = AbortSignal.timeout(timeoutMs);

  if (split === -1) return search({ title: text }, signal);

  const title = text.slice(0, split).trim();
  const author = text.slice(split + 4).trim();
  return (await search({ title, author }, signal))
    || search({ q: `${title} ${author}` }, signal);
}
