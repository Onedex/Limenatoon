export type WorkLabel = 'Originals' | 'Karya Komunitas';
export type ReleaseDay = 'Sen' | 'Sel' | 'Rab' | 'Kam' | 'Jum' | 'Sab' | 'Min' | 'Tamat';
export type WorkStatus = 'UP' | 'NEW' | 'TAMAT';

export interface Chapter {
  id: string;
  chapterNumber: number;
  title: string;
  releaseDate: string;
  likes: number;
  content: string[];
  wordCount?: number;
  isDraft?: boolean;
}

export interface Novel {
  id: string;
  title: string;
  author: string;
  synopsis: string;
  coverImage: string;
  genre: string;
  genres: string[];
  label: WorkLabel;
  releaseDay: ReleaseDay;
  status: WorkStatus;
  rawStatus?: string;
  cover_url?: string;
  likes: number;
  views: number;
  rating: number;
  isCommunity?: boolean;
  authorId?: string;
  authorUsername?: string;
  featuredInHero?: boolean;
  editorPick?: boolean;
  createdAt?: number;
  chapters: Chapter[];
}

export const LIMENA_ADMIN_WHATSAPP = '6281234567890'; // Placeholder WhatsApp admin Limena
export const LIMENA_WEBSITE_URL = 'https://limena.id';

export const NOVELS_DATA: Novel[] = [
  {
    id: 'detektif-bayangan',
    title: 'Detektif Bayangan Malam',
    author: 'Reza Mahendra',
    synopsis: 'Di tengah gemerlap kota metropolitan yang menyimpan sejuta rahasia kelam, seorang detektif swasta dengan masa lalu misterius memecahkan kasus-kasus pembunuhan berantai yang melibatkan sindikat elit bawah tanah.',
    coverImage: '',
    genre: 'Misteri & Thriller',
    genres: ['Misteri & Thriller', 'Drama / Slice of Life'],
    label: 'Originals',
    releaseDay: 'Sen',
    status: 'UP',
    likes: 45200,
    views: 120500,
    rating: 4.8,
    chapters: [
      {
        id: 'db-1',
        chapterNumber: 1,
        title: 'Hujan Deras di Distrik Sektor 4',
        releaseDate: '12 Okt 2026',
        likes: 3410,
        content: [
          'Hujan malam itu turun begitu deras, membasahi jalanan aspal Distrik Sektor 4 yang memantulkan neon-neon klub malam berwarna merah dan lembayung. Langit seolah ikut menangisi rahasia yang terkubur di bawah tanah kota ini.',
          'Arka berdiri di sudut balkon gedung tua berlantai lima, mengisap rokok kreteknya yang menyala redup. Jas panjang hitamnya basah kuyup, namun matanya tajam memindai setiap kendaraan yang melintas di bawah sana.',
          '"Kau yakin target akan datang malam ini, Arka?" suara serak dari earpiece di telinganya berderit pelan. Itu suara Maya, hacker andalannya yang memantau dari markas rahasia di basement apartemen.',
          '"Dia tidak punya pilihan lain. Dokumen itu adalah satu-satunya nyawa yang tersisa baginya," jawab Arka tenang, suaranya nyaris tenggelam oleh deru guntur.',
          'Tiba-tiba, sebuah sedan hitam mewah berhenti mendadak di depan gedung terbengkalai seberang jalan. Pintu terbuka, dan sesosok pria berjas rapi keluar dengan langkah terburu-buru, memegang kopor kecil yang erat.'
        ]
      },
      {
        id: 'db-2',
        chapterNumber: 2,
        title: 'Kopor Berisi Abu',
        releaseDate: '19 Okt 2026',
        likes: 2890,
        content: [
          'Langkah kaki pria itu menggema di lorong lantai dasar yang dipenuhi debu dan reruntuhan beton. Arka melangkah turun tanpa suara melalui tangga darurat, mengikuti setiap pergerakannya.',
          'Tiba-tiba suara peluncuran peluru dari pistol silencer terdengar di ujung lorong gelap.',
          '"Tangan kosong, Arka! Jangan bergerak atau bos kami akan membuatmu jadi abu!" seru sesosok bayangan bertopeng perak yang muncul dari balik pilar.',
          'Arka menyeringai tipis. Tanpa gentar, ia melemparkan puntung rokoknya ke lantai yang basah, menciptakan percikan api kecil sebelum menerjang ke dalam kegelapan.'
        ]
      },
      {
        id: 'db-3',
        chapterNumber: 3,
        title: 'Jejak Kaki di Lantai Marmer',
        releaseDate: '26 Okt 2026',
        likes: 2450,
        content: [
          'Pertarungan singkat namun brutal itu berakhir dengan tumbangnya dua pengawal bertopeng. Kopor yang dibawa target kini berada di tangan Arka.',
          'Namun saat dibuka, alih-alih dokumen rahasia perusahaan multinasional, isi kopor tersebut hanyalah segenggam abu hitam dan selembar foto lama yang robek di bagian wajahnya.',
          '"Sial, kita dijebak," gumam Arka saat menyadari ponsel di saku musuhnya mulai bergetar menampilkan hitung mundur.'
        ]
      }
    ]
  },
  {
    id: 'akademi-sihir-aethelgard',
    title: 'Akademi Sihir Aethelgard',
    author: 'Lyra Vespera',
    synopsis: 'Seorang pemuda tanpa bakat sihir dari desa terpencil mendadak diterima di akademi sihir paling bergengsi di benua terapung, membawa rahasia garis keturunan kuno yang telah hilang.',
    coverImage: '',
    genre: 'Fantasi',
    genres: ['Fantasi'],
    label: 'Originals',
    releaseDay: 'Sel',
    status: 'NEW',
    likes: 89100,
    views: 240000,
    rating: 4.9,
    chapters: [
      {
        id: 'as-1',
        chapterNumber: 1,
        title: 'Surat Berstempel Emas',
        releaseDate: '01 Nov 2026',
        likes: 5120,
        content: [
          'Burung hantu putih dengan pita merah menyala hinggap di jendela kayu gubuk kecil Kai di pinggir hutan terlarang. Surat itu membawa keajaiban yang tak pernah ia impikan seumur hidupnya.',
          'Kertas perkamen berkilau keemasan dengan lambang singa bersayap: Undangan resmi ke Akademi Sihir Aethelgard, tempat para penyihir terhebat dunia dilahirkan.',
          '"Tapi Kai, tidak ada satupun leluhur kita yang memiliki mana," ucap ibunya dengan cemas, memandangi surat itu dengan tangan gemetar.',
          'Kai tersenyum hangat, menggenggam tangan ibunya. "Justru karena itulah aku harus pergi, Bu. Untuk mencari tahu siapa sebenarnya kita."'
        ]
      },
      {
        id: 'as-2',
        chapterNumber: 2,
        title: 'Ujian Gerbang Kristal',
        releaseDate: '08 Nov 2026',
        likes: 4780,
        content: [
          'Gerbang utama Aethelgard menjulang megah, terbuat dari kristal murni yang memancarkan cahaya pelangi. Ribuan bangsawan muda antre untuk meletakkan tangan mereka pada batu penguji mana.',
          'Satu demi satu, batu menyala biru, hijau, hingga emas terang. Hingga giliran Kai tiba. Semua mata memandang remeh pemuda berbusana sederhana itu.',
          'Saat telapak tangan Kai menyentuh kristal, keheningan mencekam menyelimuti halaman akademi. Kristal itu tiba-tiba berubah menjadi hitam legam, lalu memancarkan cahaya putih menyilaukan yang menembus langit.'
        ]
      },
      {
        id: 'as-3',
        chapterNumber: 3,
        title: 'Kelas Pertama Elemen Kuno',
        releaseDate: '15 Nov 2026',
        likes: 4320,
        content: [
          'Profesor Ignis mendelik tajam ke arah Kai yang duduk di bangku paling belakang. Pelajaran hari ini adalah manipulasi api dasar.',
          'Para siswa lain dengan mudah memunculkan bola api di ujung jemari mereka. Namun ketika Kai mencoba, buku catatan di depannya tiba-tiba melayang sendiri dan berbisik dalam bahasa kuno yang telah mati.',
          'Seluruh ruangan terdiam. Kepala sekolah yang mengawasi dari balkon teratas membelalakkan mata.'
        ]
      }
    ]
  },
  {
    id: 'ruang-ambang-kesadaran',
    title: 'Rapat RT Paling Absurd',
    author: 'Raka Pratama',
    synopsis: 'Ketika dana kas RT mendadak berlebih dua ratus ribu rupiah, seluruh warga berubah menjadi ekonom dadakan dalam rapat paling ricuh sekaligus menghibur di kompleks.',
    coverImage: '',
    genre: 'Komedi',
    genres: ['Komedi', 'Drama / Slice of Life'],
    label: 'Originals',
    releaseDay: 'Rab',
    status: 'NEW',
    likes: 32400,
    views: 98500,
    rating: 4.95,
    chapters: [
      {
        id: 'rak-1',
        chapterNumber: 1,
        title: 'Sisa Kas Dua Ratus Ribu',
        releaseDate: '04 Nov 2026',
        likes: 2840,
        content: [
          'Rapat bulanan RT 04 biasanya selesai dalam dua puluh menit—lima belas menit untuk menunggu gorengan datang, dan lima menit sisanya untuk saling menyetujui apa pun supaya cepat pulang.',
          'Malam itu berbeda. Bendahara mengumumkan bahwa kas RT memiliki surplus tepat dua ratus tiga puluh ribu rupiah. Seketika, teras rumah Pak RT berubah menjadi forum debat tingkat nasional.',
          'Bu Rina mengusulkan pembelian pot bunga estetik, sementara Pak Budi bersikeras uang itu harus dipakai memperbaiki mic masjid agar suaranya tidak lagi mirip robot sedang flu.'
        ]
      },
      {
        id: 'rak-2',
        chapterNumber: 2,
        title: 'Voting Dua Putaran di Atas Tikar',
        releaseDate: '04 Nov 2026',
        likes: 2410,
        content: [
          'Untuk menjaga demokrasi tetap kondusif, Pak RT membagi papan tulis putih menjadi empat kolom usulan. Sayangnya, spidol hitamnya habis sehingga mereka terpaksa menulis memakai lipstik merah milik Bu RT.',
          'Usulan paling tak terduga datang dari Dimas, mahasiswa tingkat akhir yang baru bangun tidur: menyewa mesin es serut agar ronda malam terasa seperti festival musim panas.',
          'Tepat pukul sepuluh malam, suara bulat hampir tercapai—sampai seekor kucing oranye melompat ke atas kotak suara dan menumpahkan sisa teh manis.'
        ]
      },
      {
        id: 'rak-3',
        chapterNumber: 3,
        title: 'Keputusan Akhir yang Tak Diduga',
        releaseDate: '04 Nov 2026',
        likes: 3120,
        content: [
          'Keesokan paginya, seluruh warga tercengang melihat papan pengumuman RT. Tidak ada pot bunga, tidak ada mic baru, dan tidak ada mesin es serut.',
          'Surplus kas tadi malam akhirnya disepakati untuk membeli dua termos air panas raksasa—agar perdebatan berikutnya bisa berlangsung dengan kopi yang selalu hangat.',
          'Masalahnya, belum genap seminggu, daftar piket siapa yang bertugas merebus air panas kembali memicu rapat darurat jilid dua.'
        ]
      }
    ]
  },
  {
    id: 'cinta-di-ujung-senja',
    title: 'Cinta di Ujung Senja',
    author: 'Kiran Kirana',
    synopsis: 'Pertemuan tak sengaja di kafe tepi pantai mempertemukan dua insan yang sama-sama terluka oleh masa lalu, merajut kembali serpihan hati yang patah dalam kehangatan senja.',
    coverImage: '',
    genre: 'Romansa',
    genres: ['Romansa', 'Drama / Slice of Life'],
    label: 'Originals',
    releaseDay: 'Rab',
    status: 'TAMAT',
    editorPick: true,
    likes: 110500,
    views: 310000,
    rating: 4.95,
    chapters: [
      {
        id: 'cs-1',
        chapterNumber: 1,
        title: 'Secangkir Kopi Pahit',
        releaseDate: '10 Sep 2026',
        likes: 8900,
        content: [
          'Aroma biji kopi robusta bercampur dengan bau asin angin laut sore itu. Langit jingga membentang sempurna di ufuk barat, menciptakan bayangan siluet pohon kelapa.',
          'Nandini duduk seorang diri di meja kayu nomor tujuh, memandangi cangkir kopinya yang mulai dingin. Hatinya masih terasa berat setelah perpisahan yang tak berujung kemarin.',
          'Tiba-tiba, seorang pria dengan jaket denim usang duduk di kursi seberangnya tanpa meminta izin, meletakkan sebuah buku puisi tua di atas meja.',
          '"Kopimu sudah dingin, Nona. Kalau kau butuh teman bicara untuk melupakan badai, aku pendengar yang cukup baik," ucapnya lembut.'
        ]
      },
      {
        id: 'cs-2',
        chapterNumber: 2,
        title: 'Melodi di Bawah Hujan',
        releaseDate: '17 Sep 2026',
        likes: 7650,
        content: [
          'Nama pria itu Seno. Seorang pelukis jalanan yang menghabiskan hari-harinya menangkap warna langit senja di berbagai kota pesisir.',
          'Pertemuan sore itu berlanjut menjadi obrolan panjang hingga senja berganti malam berhias bintang. Tanpa disadari, luka di hati Nandini perlahan menemukan obatnya dalam senyuman tulus Seno.',
          '"Terkadang, hal terindah dalam hidup datang saat kita berhenti mencari dan mulai menerima apa adanya," bisik Seno sambil memayungi Nandini.'
        ]
      },
      {
        id: 'cs-3',
        chapterNumber: 3,
        title: 'Janji di Bawah Langit Jingga (Tamat)',
        releaseDate: '24 Sep 2026',
        likes: 9540,
        content: [
          'Tahun berganti, kafe tepi pantai itu kini menjadi saksi bisu pernikahan sederhana namun penuh kehangatan.',
          'Nandini dan Seno berdiri berdampingan, memandang matahari terbenam yang sama seperti hari pertama mereka bertemu.',
          'Tidak ada lagi kesedihan di mata mereka, yang ada hanyalah janji untuk saling menemani hingga ujung usia.'
        ]
      }
    ]
  },
  {
    id: 'cyberpunk-neo-jakarta',
    title: 'Neo Jakarta 2099',
    author: 'Dimas Cyber',
    synopsis: 'Di megacity Neo Jakarta yang dikuasai korporasi korup dan geng sibernetik, seorang hacker jalanan menemukan kode sumber ilegal yang mampu meretas kesadaran seluruh umat manusia.',
    coverImage: '',
    genre: 'Sci-Fi',
    genres: ['Sci-Fi'],
    label: 'Originals',
    releaseDay: 'Kam',
    status: 'UP',
    likes: 62400,
    views: 180000,
    rating: 4.7,
    chapters: [
      {
        id: 'cj-1',
        chapterNumber: 1,
        title: 'Koneksi Neural Pertama',
        releaseDate: '05 Okt 2026',
        likes: 4100,
        content: [
          'Kabel fiber optik terhubung langsung ke tulang belakang Zen, memancarkan cahaya biru neon ke seluruh ruangan kecilnya yang berantakan di lantai 88.',
          'Di layar hologram melayang di depannya, data mengalir deras seperti air terjun digital. Neo Jakarta terlihat sangat indah dari udara, namun busuk di akar rumput.',
          '"Zen, firewall korporasi Megatech mendeteksi aktivitasmu! Segera putuskan koneksi!" teriak AI pendampingnya yang berwujud kucing hologram bermata merah.',
          'Zen menyeringai, jemarinya menari cepat di atas keyboard mekanik holografik. "Biarkan mereka datang. Aku baru saja menemukan harta karun."'
        ]
      },
      {
        id: 'cj-2',
        chapterNumber: 2,
        title: 'Kejar-kejaran di Langit Malam',
        releaseDate: '12 Okt 2026',
        likes: 3890,
        content: [
          'Drone keamanan korporasi melesat memecah kaca jendela kamar Zen dengan tembakan laser plasma panas.',
          'Zen melompat keluar gedung tinggi, mengaktifkan parasut hover-nya di detik terakhir sebelum menghantam tanah jalan raya bawah.',
          'Motor sport melayang miliknya melaju kencang menembus kemacetan lalu lintas terbang, dikejar oleh pasukan cyborg bersenjata lengkap.'
        ]
      },
      {
        id: 'cj-3',
        chapterNumber: 3,
        title: 'Rahasia Sektor Zero',
        releaseDate: '19 Okt 2026',
        likes: 3560,
        content: [
          'Sektor Zero adalah bagian kota yang dihapus dari peta resmi pemerintahan. Di sanalah server rahasia pencipta virus kesadaran berada.',
          'Zen menembus gerbang keamanan terakhir dengan decitan rem magnetik yang memekakkan telinga, bersiap menghadapi kenyataan pahit tentang siapa pencipta sebenarnya.'
        ]
      }
    ]
  },
  {
    id: 'gema-lonceng-kematian',
    title: 'Gema Lonceng Kematian',
    author: 'Siti Anggraeni',
    synopsis: 'Sebuah desa terpencil di kaki gunung berhantu mendadak diteror oleh suara lonceng misterius setiap tengah malam. Siapa pun yang mendengarnya tiga kali tidak akan melihat matahari terbit.',
    coverImage: '',
    genre: 'Horror',
    genres: ['Horror', 'Misteri & Thriller'],
    label: 'Originals',
    releaseDay: 'Jum',
    status: 'UP',
    likes: 38900,
    views: 95000,
    rating: 4.6,
    chapters: [
      {
        id: 'glk-1',
        chapterNumber: 1,
        title: 'Dering Pertama Pukul 12',
        releaseDate: '14 Okt 2026',
        likes: 2980,
        content: [
          'Jam dinding antik di rumah tua Pak Lurah menunjukkan tepat pukul 00.00 malam Jumat Kliwon. Angin malam berhembus dingin menembus celah-celah dinding kayu.',
          'Tiba-tiba suara lonceng berat menggema dari arah hutan bambu terlarang. Seluruh warga desa langsung mengunci pintu rumah rapat-rapat, memadamkan semua lampu pelita.',
          'Di kamarnya, Dimas menutup telinganya dengan bantal, namun suara itu terasa berbisik tepat di telinganya.'
        ]
      },
      {
        id: 'glk-2',
        chapterNumber: 2,
        title: 'Bayangan di Jendela',
        releaseDate: '21 Okt 2026',
        likes: 2750,
        content: [
          'Bau melati menyengat memenuhi ruangan kamar Dimas yang tadinya berbau kayu bakar basah. Di kaca jendela buram, bayangan tangan kurus dengan kuku panjang tampak mengetuk pelan.',
          '"Buka... izinkan aku masuk..." suara lirih berbisik dari luar.',
          'Dimas tidak berani bernapas. Keringat dingin bercucuran di keningnya saat gagang pintu kamarnya mulai berputar perlahan.'
        ]
      },
      {
        id: 'glk-3',
        chapterNumber: 3,
        title: 'Makam Tanpa Nisan',
        releaseDate: '28 Okt 2026',
        likes: 2430,
        content: [
          'Pagi harinya, warga menemukan tanah di bawah pohon beringin tua tergali sendiri, menampakkan sebuah peti kayu tua berbalut kain kafan lusuh.',
          'Ketika peti itu dibuka oleh kepala desa, isi di dalamnya membuat semua orang terdiam ketakutan.'
        ]
      }
    ]
  },
  {
    id: 'warisan-sang-pujangga',
    title: 'Warisan Sang Pujangga',
    author: 'Baskoro Wiratmo',
    synopsis: 'Kisah perjuangan seorang pemuda penulis naskah teater tradisional di Surakarta yang menjaga seni pewayangan tetap menyala di era digital.',
    coverImage: '',
    genre: 'Drama / Slice of Life',
    genres: ['Drama / Slice of Life'],
    label: 'Originals',
    releaseDay: 'Sab',
    status: 'TAMAT',
    likes: 51000,
    views: 145000,
    rating: 4.85,
    chapters: [
      {
        id: 'wsp-1',
        chapterNumber: 1,
        title: 'Panggung Kayu Jati',
        releaseDate: '03 Sep 2026',
        likes: 3820,
        content: [
          'Suara gamelan pelan mengalun merdu dari pendopo belakang rumah Joglo milik Ki Dalang Hadi. Bau dupa dan kayu jati tua berpadu menciptakan ketenangan batin.',
          'Baskoro, cucu sang dalang, merapikan wayang kulit karakternya satu per satu dengan penuh kehati-hatian. Di era serba digital ini, pementasan wayang semakin sepi penonton.',
          '"Kesenian ini bukan soal ramai atau sepi, Ngger. Ini soal jati diri bangsa," pesan kakeknya sambil menepuk pundak Baskoro.'
        ]
      },
      {
        id: 'wsp-2',
        chapterNumber: 2,
        title: 'Pementasan Terakhir',
        releaseDate: '10 Sep 2026',
        likes: 3510,
        content: [
          'Malam itu hujan gerimis turun, namun puluhan anak muda dan seniman lokal memadati pendopo. Baskoro memegang bilah wayang Gatotkaca dengan penuh penghayatan.',
          'Kisah perang Baratayuda dibawakan dengan sentuhan modern tanpa meninggalkan pakem klasik. Tepuk tangan meriah membahana di akhir pertunjukan.'
        ]
      },
      {
        id: 'wsp-3',
        chapterNumber: 3,
        title: 'Nyala Api Warisan (Tamat)',
        releaseDate: '17 Sep 2026',
        likes: 4120,
        content: [
          'Kanal digital yang dikelola Baskoro kini disaksikan ratusan ribu penonton dari seluruh dunia. Warisan sang pujangga tidak pernah mati; ia bertransformasi menyambut masa depan.',
          'Di sudut pendopo, lampu blencong tetap menyala hangat, menjadi saksi bahwa setiap kisah luhur selalu menemukan penontonnya.'
        ]
      }
    ]
  },
  {
    id: 'catatan-dari-kota-tua',
    title: 'Warung Kopi Tanpa Sinyal',
    author: 'Nadia Kartika',
    synopsis: 'Kisah pemilik warung kopi legendaris yang sengaja mematikan Wi-Fi supaya pelanggan berhenti menatap layar—dan justru memicu serangkaian salah paham kocak setiap sore.',
    coverImage: '',
    genre: 'Komedi',
    genres: ['Komedi', 'Drama / Slice of Life'],
    label: 'Karya Komunitas',
    isCommunity: true,
    releaseDay: 'Jum',
    status: 'NEW',
    likes: 27600,
    views: 81400,
    rating: 4.8,
    chapters: [
      {
        id: 'ckt-1',
        chapterNumber: 1,
        title: 'Kata Sandi Wi-Fi yang Tak Pernah Ada',
        releaseDate: '18 Okt 2026',
        likes: 1920,
        content: [
          'Pak Slamet memasang papan kayu bertuliskan "Wi-Fi Gratis: Tanya Kasir" tepat di atas rak gorengan. Setiap kali pelanggan bertanya, ia akan menjawab dengan wajah datar, "Ngobrol dulu sama sebelahmu."',
          'Anehnya, bukannya sepi, warung kopi di pojok jalan itu justru selalu penuh oleh pekerja kantoran yang diam-diam rindu tertawa lepas tanpa notifikasi grup kerja.'
        ]
      },
      {
        id: 'ckt-2',
        chapterNumber: 2,
        title: 'Misi Rahasia Mencuri Colokan',
        releaseDate: '18 Okt 2026',
        likes: 1680,
        content: [
          'Puncak kekonyolan terjadi saat tiga programmer muda menyusun strategi bergantian demi satu-satunya stopkontak di dekat kulkas minuman.',
          'Belum sempat laptop terbuka, seorang ibu pelanggan tetap sudah lebih dulu mencolokkan setrika portabel untuk merapikan kerudung sebelum kondangan.'
        ]
      },
      {
        id: 'ckt-3',
        chapterNumber: 3,
        title: 'Kopi Tubruk dan Obrolan Hangat',
        releaseDate: '18 Okt 2026',
        likes: 2150,
        content: [
          'Sore itu semua orang pulang dengan baterai ponsel di bawah sepuluh persen, tetapi wajah mereka penuh tawa.',
          'Di balik meja kasir, Pak Slamet diam-diam mencabut ulang kabel router cadangan sambil tersenyum puas—besok sore pasti ada drama kocak baru lagi.'
        ]
      }
    ]
  },
  {
    id: 'pedang-nusantara',
    title: 'Pedang Nusantara di Tanah Melayu',
    author: 'Ahmad Sani',
    synopsis: 'Epos petualangan seorang pendekar muda bersenjata keris pusaka yang mengarungi lautan Nusantara abad ke-16 untuk mempersatukan kerajaan-kerajaan melawan armada bajak laut.',
    coverImage: '',
    genre: 'Drama / Slice of Life',
    genres: ['Drama / Slice of Life'],
    label: 'Originals',
    releaseDay: 'Min',
    status: 'UP',
    likes: 44800,
    views: 112000,
    rating: 4.75,
    chapters: [
      {
        id: 'pn-1',
        chapterNumber: 1,
        title: 'Keris Berluk Tujuh',
        releaseDate: '06 Nov 2026',
        likes: 3120,
        content: [
          'Ombak Selat Malaka bergemuruh menghantam lambung kapal pinisi yang berlayar tenang di bawah naungan bendera Kesultanan.',
          'Hang Tuah muda mengasah keris pusakanya yang memancarkan kilau kebiruan di bawah cahaya bulan purnama.',
          '"Ada kapal tak dikenal di haluan timur!" seru pengawal dari atas tiang layar.'
        ]
      },
      {
        id: 'pn-2',
        chapterNumber: 2,
        title: 'Pertempuran di Selat',
        releaseDate: '13 Nov 2026',
        likes: 2940,
        content: [
          'Meriam kapal musuh meledak menderu, memercikkan api ke geladak kapal. Pasukan musuh bersenjata senapan lontak merangsek naik.',
          'Dengan gerakan kilat dan jurus silat tingkat tinggi, Hang Tuah melompat ke kapal musuh, mengibaskan keris pusakanya dengan gagah berani.'
        ]
      },
      {
        id: 'pn-3',
        chapterNumber: 3,
        title: 'Sumpah Setia Perairan',
        releaseDate: '20 Nov 2026',
        likes: 2810,
        content: [
          'Kemenangan gemilang diraih hari itu. Sang kapten musuh menyerah dan mengakui keperkasaan para pelaut Nusantara.',
          'Bendera persatuan berkibar megah di tiang tertinggi, mengawali lembaran baru sejarah kejayaan maritim.'
        ]
      }
    ]
  },
  {
    id: 'penjelajah-samudra-bintang',
    title: 'Penjelajah Samudra Bintang',
    author: 'Astrid Nebula',
    synopsis: 'Ekspedisi umat manusia keluar galaksi Bima Sakti menuju sistem tata surya baru menggunakan kapal angkasa berkecepatan cahaya, menghadapi anomali ruang dan waktu.',
    coverImage: '',
    genre: 'Sci-Fi',
    genres: ['Sci-Fi'],
    label: 'Originals',
    releaseDay: 'Tamat',
    status: 'TAMAT',
    likes: 78300,
    views: 215000,
    rating: 4.9,
    chapters: [
      {
        id: 'psb-1',
        chapterNumber: 1,
        title: 'Lompatan Warp Pertama',
        releaseDate: '01 Agu 2026',
        likes: 5430,
        content: [
          'Kapal penjelajah Odyssey-X bergetar hebat saat mesin warp dihidupkan untuk pertama kalinya melampaui kecepatan cahaya.',
          'Kapten Vana memandangi hamparan bintang yang berubah menjadi garis-garis cahaya pelangi di luar kubah kaca utama.',
          '"Kita resmi meninggalkan tata surya asal kita," umum komputer navigasi dengan suara sintetis yang tenang.'
        ]
      },
      {
        id: 'psb-2',
        chapterNumber: 2,
        title: 'Planet Bernyanyi',
        releaseDate: '08 Agu 2026',
        likes: 4980,
        content: [
          'Sensor mendeteksi planet layak huni dengan atmosfer kristal biru yang memancarkan frekuensi suara merdu seperti paduan suara kosmik.',
          'Tim ekspedisi mendarat dengan modul pendarat, disambut oleh vegetasi bercahaya yang merespons gelombang otak manusia.'
        ]
      },
      {
        id: 'psb-3',
        chapterNumber: 3,
        title: 'Rumah Baru di Ujung Semesta (Tamat)',
        releaseDate: '15 Agu 2026',
        likes: 6120,
        content: [
          'Koloni pertama umat manusia resmi berdiri di dunia baru yang damai dan makmur. Perjalanan panjang melintasi samudra bintang akhirnya berbuah manis.'
        ]
      }
    ]
  },
  {
    id: 'surat-untuk-hujan-oktober',
    title: 'Surat untuk Hujan Oktober',
    author: 'Tari Kusuma',
    synopsis: 'Setiap kali hujan sore mengguyur peron Stasiun Tugu, seorang arsiparis buku menemukan sepucuk surat tanpa nama terselip di loker nomor 14.',
    coverImage: '',
    genre: 'Romansa',
    genres: ['Romansa', 'Misteri & Thriller'],
    label: 'Karya Komunitas',
    isCommunity: true,
    releaseDay: 'Sel',
    status: 'NEW',
    likes: 19400,
    views: 54200,
    rating: 4.75,
    chapters: [
      {
        id: 'suho-1',
        chapterNumber: 1,
        title: 'Loker Nomor Empat Belas',
        releaseDate: '19 Okt 2026',
        likes: 1540,
        content: [
          'Air hujan menetes dari ujung payung lipat saat Dira membuka loker kayu tua di sudut ruang arsip.',
          'Di balik tumpukan katalog lawas, sebuah amplop gading bertulis tinta biru tua menunggunya tanpa nama pengirim.'
        ]
      },
      {
        id: 'suho-2',
        chapterNumber: 2,
        title: 'Balasan di Bangku Tunggu',
        releaseDate: '26 Okt 2026',
        likes: 1410,
        content: [
          'Keesokan sorenya Dira memberanikan diri menuliskan satu paragraf balasan di balik kartu pos bergambar menara jam.',
          'Ketika ia kembali ke ruang arsip usai jam makan siang, kartu pos itu sudah lenyap—digantikan aroma teh melati hangat.'
        ]
      }
    ]
  },
  {
    id: 'kedai-roti-ujung-gang',
    title: 'Kedai Roti Ujung Gang',
    author: 'Bagus Prakoso',
    synopsis: 'Tiga sahabat membuka toko roti tengah malam yang hanya melayani pelanggan dengan satu syarat: bayar dengan cerita paling aneh minggu ini.',
    coverImage: '',
    genre: 'Komedi',
    genres: ['Komedi', 'Drama / Slice of Life'],
    label: 'Karya Komunitas',
    isCommunity: true,
    releaseDay: 'Sab',
    status: 'UP',
    likes: 22100,
    views: 68900,
    rating: 4.85,
    chapters: [
      {
        id: 'krug-1',
        chapterNumber: 1,
        title: 'Roti Srikaya Pukul Dua Dini Hari',
        releaseDate: '22 Okt 2026',
        likes: 1830,
        content: [
          'Spanduk kain di depan kedai hanya bertuliskan satu aturan: Gratis Roti Hangat untuk Cerita Paling Konyol Malam Ini.',
          'Pelanggan pertama malam itu adalah seorang kurir yang tersesat mengantar kaktus ke acara pernikahan mantan.'
        ]
      },
      {
        id: 'krug-2',
        chapterNumber: 2,
        title: 'Resep Rahasia yang Tertukar Garam',
        releaseDate: '29 Okt 2026',
        likes: 1720,
        content: [
          'Karena begadang menonton final bulu tangkis, Bima keliru memasukkan dua sendok garam laut ke adonan brioche cokelat.',
          'Yang mengejutkan, pelanggan malam itu justru memesan seloyang penuh karena mengira rasanya adalah tren kuliner terbaru ibu kota.'
        ]
      }
    ]
  }
];

export const LABELS_LIST = ['Semua', 'Originals', 'Karya Komunitas'] as const;

export const OFFICIAL_GENRES = [
  'Romansa',
  'Fantasi',
  'Sci-Fi',
  'Misteri & Thriller',
  'Horror',
  'Drama / Slice of Life',
  'Komedi',
] as const;

export const GENRES_LIST = ['Semua', ...OFFICIAL_GENRES];

export const SUBMISSION_GENRES = OFFICIAL_GENRES;

export const SUBMISSION_PURPOSES = [
  'Serial di Limenatoon',
  'Terbit Buku ber-ISBN di Limena Karya',
  'Layanan Ghostwriting',
] as const;

export const DAYS_LIST = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min', 'Tamat'] as const;
