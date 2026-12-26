const GENRE_KEYWORDS: Record<string, string[]> = {
  Romansa: ['novel romansa gratis', 'cerita cinta indonesia', 'baca novel romantis online', 'novel romantis tamat'],
  Fantasi: ['web novel fantasi gratis', 'novel sihir kerajaan', 'baca novel fantasi indonesia', 'novel isekai indonesia'],
  'Sci-Fi': ['novel sci-fi indonesia', 'cerita fiksi ilmiah gratis', 'novel masa depan indonesia'],
  'Misteri & Thriller': ['novel misteri thriller gratis', 'cerita detektif indonesia', 'novel teka teki seru'],
  Horror: ['novel horor indonesia gratis', 'cerita seram mistis online', 'kisah horor nyata'],
  'Drama / Slice of Life': ['novel drama keluarga gratis', 'cerita kehidupan indonesia', 'novel sedih bikin baper'],
  Komedi: ['novel komedi romantis gratis', 'cerita kocak indonesia', 'novel lucu ngakak'],
};

const TROPE_LIST: Array<{ match: string[]; keyword: string }> = [
  // Romansa & Rumah Tangga
  { match: ['ceo', 'bos', 'presdir', 'pewaris', 'konglomerat', 'miliarder'], keyword: 'novel ceo' },
  { match: ['baby sitter', 'babysitter', 'pengasuh', 'nanny'], keyword: 'novel baby sitter' },
  { match: ['amnesia', 'lupa ingatan', 'hilang ingatan'], keyword: 'novel amnesia' },
  { match: ['utang', 'hutang', 'lunas', 'bangkrut'], keyword: 'novel bayar utang' },
  { match: ['nikah kontrak', 'kawin kontrak', 'pernikahan kontrak'], keyword: 'novel nikah kontrak' },
  { match: ['perjodohan', 'dijodohkan', 'jodoh'], keyword: 'novel perjodohan' },
  { match: ['pelakor', 'selingkuh', 'cerai', 'mantan'], keyword: 'novel perselingkuhan' },
  { match: ['suami', 'istri', 'mertua', 'menantu'], keyword: 'novel rumah tangga' },
  { match: ['duda', 'janda', 'single mom', 'single parent'], keyword: 'novel duda keren' },
  { match: ['musuh jadi cinta', 'enemies to lovers', 'benci jadi cinta'], keyword: 'novel benci jadi cinta' },
  { match: ['sahabat jadi cinta', 'friendzone'], keyword: 'novel sahabat jadi cinta' },
  { match: ['dokter', 'pilot', 'dosen', 'mahasiswa', 'guru'], keyword: 'novel romansa profesi' },
  { match: ['balas dendam', 'pengkhianatan', 'dikhianati'], keyword: 'novel balas dendam' },
  { match: ['dingin', 'posesif', 'obsesi', 'red flag'], keyword: 'novel suami posesif' },
  // Fantasi & Sci-Fi
  { match: ['reinkarnasi', 'terlahir kembali', 'regresi', 'masa lalu'], keyword: 'novel reinkarnasi' },
  { match: ['isekai', 'dunia lain', 'transmigrasi'], keyword: 'novel isekai' },
  { match: ['saintess', 'pendeta', 'sihir', 'penyihir', 'mana'], keyword: 'novel sihir fantasi' },
  { match: ['duke', 'kaisar', 'pangeran', 'putri', 'kerajaan', 'bangsawan'], keyword: 'novel kerajaan fantasi' },
  { match: ['villainess', 'penjahat', 'antagonis'], keyword: 'novel villainess' },
  { match: ['kiamat', 'apocalypse', 'zombie', 'bencana'], keyword: 'novel kiamat' },
  { match: ['sistem', 'system', 'level', 'dungeon', 'hunter', 'status'], keyword: 'novel sistem' },
  { match: ['kultivasi', 'pendekar', 'dewa', 'naga', 'martial'], keyword: 'novel kultivasi' },
  { match: ['robot', 'ai', 'luar angkasa', 'galaksi', 'alien', 'cyber'], keyword: 'novel sci-fi galaksi' },
  { match: ['time travel', 'penjelajah waktu', 'lorong waktu'], keyword: 'novel perjalanan waktu' },
  // Horor & Misteri
  { match: ['hantu', 'pocong', 'kuntilanak', 'genderuwo', 'arwah'], keyword: 'novel hantu indonesia' },
  { match: ['santet', 'pesugihan', 'tumbal', 'dukun', 'mistis', 'terkutuk'], keyword: 'novel horor mistis' },
  { match: ['desa', 'kkn', 'kost', 'asrama', 'kampus', 'rumah tua'], keyword: 'novel horor kampus' },
  { match: ['pembunuhan', 'mayat', 'detektif', 'kasus', 'polisi', 'misteri'], keyword: 'novel misteri detektif' },
  { match: ['psikopat', 'thriller', 'teror', 'penculikan'], keyword: 'novel thriller psikopat' },
  // Drama & Komedi
  { match: ['keluarga', 'ibu', 'ayah', 'anak', 'kakak', 'adik'], keyword: 'novel drama keluarga' },
  { match: ['pesantren', 'hijrah', 'ustadz', 'islami', 'taaruf'], keyword: 'novel islami' },
  { match: ['komedi', 'kocak', 'lucu', 'receh', 'konyol'], keyword: 'novel komedi lucu' },
  { match: ['tamat', 'lengkap', 'full'], keyword: 'baca novel tamat gratis' },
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
    setMeta('description', 'Baca ribuan bab novel gratis berbagai genre (Romansa, Fantasi, Sci-Fi, Horor, Misteri, Komedi) langsung di browser tanpa aplikasi.');
    setMeta('keywords', 'baca novel gratis, web novel indonesia, novel romansa gratis, novel fantasi indonesia, novel horor gratis, limenatoon');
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
      ...detectedTropes.slice(0, 5),
      ...baseKeys.slice(0, 2),
      'limenatoon',
    ])
  ).slice(0, 12);

  const tropeSuffix = detectedTropes.length > 0 ? ` (${detectedTropes[0]})` : '';
  const desc = cleanSynopsis
    ? `${cleanSynopsis.slice(0, 130)}... Baca novel ${genre.toLowerCase()}${tropeSuffix} gratis di Limenatoon.`
    : `Baca novel ${genre.toLowerCase()} "${title}"${tropeSuffix} gratis di Limenatoon.`;

  document.title = `${title} - Baca Novel ${genre} Gratis | Limenatoon`;
  setMeta('description', desc);
  setMeta('keywords', uniqueKeywords.join(', '));
}
