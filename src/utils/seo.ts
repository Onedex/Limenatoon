const GENRE_KEYWORDS: Record<string, string[]> = {
  Romansa: ['novel romansa gratis', 'cerita cinta indonesia', 'baca novel romantis online'],
  Fantasi: ['web novel fantasi gratis', 'novel sihir kerajaan', 'baca novel fantasi indonesia'],
  'Sci-Fi': ['novel sci-fi indonesia', 'cerita fiksi ilmiah gratis'],
  'Misteri & Thriller': ['novel misteri thriller gratis', 'cerita detektif indonesia'],
  Horror: ['novel horor indonesia gratis', 'cerita seram mistis online'],
  'Drama / Slice of Life': ['novel drama keluarga gratis', 'cerita kehidupan indonesia'],
  Komedi: ['novel komedi romantis gratis', 'cerita kocak indonesia'],
};

const TROPE_LIST: Array<{ match: string[]; keyword: string }> = [
  { match: ['ceo', 'bos', 'presdir', 'pewaris'], keyword: 'novel ceo' },
  { match: ['baby sitter', 'babysitter', 'pengasuh'], keyword: 'novel baby sitter' },
  { match: ['amnesia', 'lupa ingatan'], keyword: 'novel amnesia' },
  { match: ['utang', 'hutang', 'lunas'], keyword: 'novel bayar utang' },
  { match: ['nikah kontrak', 'kawin kontrak'], keyword: 'novel nikah kontrak' },
  { match: ['reinkarnasi', 'terlahir kembali', 'regresi'], keyword: 'novel reinkarnasi' },
  { match: ['saintess', 'pendeta', 'sihir', 'penyihir'], keyword: 'novel sihir fantasi' },
  { match: ['kiamat', 'apocalypse', 'zombie'], keyword: 'novel kiamat' },
  { match: ['sistem', 'system', 'level'], keyword: 'novel sistem' },
  { match: ['suami', 'istri', 'mertua'], keyword: 'novel rumah tangga' },
  { match: ['hantu', 'santet', 'mistis', 'terkutuk'], keyword: 'novel horor mistis' },
  { match: ['pembunuhan', 'detektif', 'kasus'], keyword: 'novel misteri detektif' },
];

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
  const combinedText = `${title} ${cleanSynopsis}`.toLowerCase();

  const detectedTropes = TROPE_LIST
    .filter((t) => t.match.some((m) => combinedText.includes(m)))
    .map((t) => t.keyword);

  const baseKeys = GENRE_KEYWORDS[genre] || [`novel ${genre.toLowerCase()} gratis`];
  const uniqueKeywords = Array.from(
    new Set([
      `novel ${title.toLowerCase()}`,
      `baca ${title.toLowerCase()} gratis`,
      ...detectedTropes.slice(0, 3),
      ...baseKeys.slice(0, 2),
      'limenatoon',
    ])
  ).slice(0, 9);

  const tropeSuffix = detectedTropes.length > 0 ? ` (${detectedTropes[0]})` : '';
  const desc = cleanSynopsis
    ? `${cleanSynopsis.slice(0, 130)}... Baca novel ${genre.toLowerCase()}${tropeSuffix} gratis di Limenatoon.`
    : `Baca novel ${genre.toLowerCase()} "${title}"${tropeSuffix} gratis di Limenatoon.`;

  document.title = `${title} - Baca Novel ${genre} Gratis | Limenatoon`;
  setMeta('description', desc);
  setMeta('keywords', uniqueKeywords.join(', '));
}
