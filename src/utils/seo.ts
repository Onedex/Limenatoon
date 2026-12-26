const GENRE_KEYWORDS: Record<string, string[]> = {
  Romansa: ['novel romansa gratis', 'cerita cinta indonesia', 'baca novel romantis online'],
  Fantasi: ['web novel fantasi gratis', 'novel sihir kerajaan', 'baca novel fantasi indonesia'],
  'Sci-Fi': ['novel sci-fi indonesia', 'baca cerita fiksi ilmiah gratis'],
  'Misteri & Thriller': ['novel misteri thriller gratis', 'cerita detektif indonesia'],
  Horror: ['novel horor indonesia gratis', 'cerita seram mistis online'],
  'Drama / Slice of Life': ['novel drama keluarga gratis', 'cerita kehidupan indonesia'],
  Komedi: ['novel komedi romantis gratis', 'cerita kocak ngakak indonesia'],
};

export function updateNovelSEO(
  novel: { title?: string; genre?: string; synopsis?: string; description?: string } | null
) {
  const setMeta = (name: string, content: string) => {
    let tag = document.querySelector(`meta[name="${name}"]`);
    if (!tag) {
      tag = document.createElement('meta');
      tag.setAttribute('name', name);
      document.head.appendChild(tag);
    }
    tag.setAttribute('content', content);
  };

  if (!novel) {
    document.title = 'Limenatoon - Platform Baca Novel Online Gratis & Lengkap';
    setMeta('description', 'Baca ribuan bab novel gratis berbagai genre langsung di browser tanpa aplikasi.');
    setMeta('keywords', 'baca novel gratis, web novel indonesia, novel romansa gratis, limenatoon');
    return;
  }

  const genre = novel.genre || 'Novel';
  const title = novel.title || 'Novel';
  const rawText = novel.synopsis || novel.description || '';
  const cleanSynopsis = rawText.replace(/\s+/g, ' ').trim();
  const desc = cleanSynopsis
    ? `${cleanSynopsis.slice(0, 140)}... Baca gratis di Limenatoon.`
    : `Baca novel ${genre.toLowerCase()} "${title}" gratis di Limenatoon.`;

  const baseKeys = GENRE_KEYWORDS[genre] || [`novel ${genre.toLowerCase()} gratis`];
  const keywords = [
    `novel ${title.toLowerCase()}`,
    `baca ${title.toLowerCase()} gratis`,
    ...baseKeys,
    'limenatoon',
  ].join(', ');

  document.title = `${title} - Baca Novel ${genre} Gratis | Limenatoon`;
  setMeta('description', desc);
  setMeta('keywords', keywords);
}
