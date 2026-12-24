import type { HadithItem } from '../types/game';

/**
 * Kumpulan hadis shahih pilihan khusus dalam Bahasa Indonesia saja.
 * Setiap selesai mengalahkan penjaga di suatu pos, pemain membaca 1 hadis
 * dan dapat merekam suara bacaannya secara offline di perangkat.
 */
export const SAHIH_HADITH_LIST: HadithItem[] = [
  {
    id: 'hd-niat',
    title: 'Setiap Amal Tergantung Niat',
    text: 'Sesungguhnya setiap amalan itu tergantung pada niatnya, dan setiap orang hanya akan memperoleh apa yang ia niatkan.',
    source: 'HR. Bukhari & Muslim',
  },
  {
    id: 'hd-senyum',
    title: 'Senyum adalah Sedekah',
    text: 'Senyummu di hadapan saudaramu adalah sedekah bagimu.',
    source: 'HR. Tirmidzi (Shahih)',
  },
  {
    id: 'hd-mudahkan',
    title: 'Mudahkan dan Jangan Persulit',
    text: 'Permudahlah urusan manusia dan jangan mempersulit. Berilah kabar gembira dan jangan membuat orang lari.',
    source: 'HR. Bukhari & Muslim',
  },
  {
    id: 'hd-jujur',
    title: 'Kejujuran Membawa Kebaikan',
    text: 'Sesungguhnya kejujuran membawa kepada kebaikan, dan kebaikan membawa ke surga. Seseorang yang selalu berlaku jujur akan dicatat sebagai orang yang jujur.',
    source: 'HR. Bukhari & Muslim',
  },
  {
    id: 'hd-marah',
    title: 'Kekuatan Menahan Amarah',
    text: 'Orang yang kuat bukanlah yang pandai bergulat, melainkan orang yang mampu menahan dirinya ketika sedang marah.',
    source: 'HR. Bukhari & Muslim',
  },
  {
    id: 'hd-bermanfaat',
    title: 'Manusia Terbaik',
    text: 'Sebaik-baik manusia adalah yang paling bermanfaat bagi manusia lainnya.',
    source: 'HR. Ahmad (Shahih)',
  },
  {
    id: 'hd-ilmu',
    title: 'Keutamaan Menuntut Ilmu',
    text: 'Barangsiapa menempuh suatu jalan untuk mencari ilmu, maka Allah akan memudahkan baginya jalan menuju surga.',
    source: 'HR. Muslim',
  },
  {
    id: 'hd-bersih',
    title: 'Kebersihan Sebagian dari Iman',
    text: 'Bersuci dan menjaga kebersihan itu adalah sebagian dari iman.',
    source: 'HR. Muslim',
  },
  {
    id: 'hd-persaudaraan',
    title: 'Kasih Sayang Sesama',
    text: 'Tidak sempurna iman salah seorang di antara kalian hingga ia mencintai saudaranya sebagaimana ia mencintai dirinya sendiri.',
    source: 'HR. Bukhari & Muslim',
  },
  {
    id: 'hd-berkata-baik',
    title: 'Berkata Baik atau Diam',
    text: 'Barangsiapa beriman kepada Allah dan hari akhir, hendaklah ia berkata yang baik atau diam.',
    source: 'HR. Bukhari & Muslim',
  },
  {
    id: 'hd-ortu',
    title: 'Berbakti kepada Orang Tua',
    text: 'Ridha Allah terletak pada ridha kedua orang tua, dan murka Allah terletak pada murka kedua orang tua.',
    source: 'HR. Tirmidzi (Shahih)',
  },
  {
    id: 'hd-menolong',
    title: 'Menolong Sesama',
    text: 'Allah senantiasa menolong seorang hamba selama hamba itu senang menolong saudaranya.',
    source: 'HR. Muslim',
  },
  {
    id: 'hd-sabar',
    title: 'Cahaya Kesabaran',
    text: 'Sungguh mengagumkan urusan orang beriman. Semua urusannya baik; jika mendapat nikmat ia bersyukur dan jika ditimpa ujian ia bersabar.',
    source: 'HR. Muslim',
  },
  {
    id: 'hd-amal-kecil',
    title: 'Jangan Remehkan Kebaikan',
    text: 'Janganlah sekali-kali engkau meremehkan kebaikan sekecil apa pun, meskipun hanya bertemu saudaramu dengan wajah yang berseri.',
    source: 'HR. Muslim',
  },
  {
    id: 'hd-tetangga',
    title: 'Memuliakan Tetangga',
    text: 'Barangsiapa beriman kepada Allah dan hari akhir, hendaklah ia memuliakan tetangganya.',
    source: 'HR. Bukhari & Muslim',
  },
  {
    id: 'hd-sedekah',
    title: 'Sedekah Tidak Mengurangi Harta',
    text: 'Harta tidak akan berkurang karena sedekah. Allah justru akan menambah kemuliaan bagi hamba yang pemaaf.',
    source: 'HR. Muslim',
  },
  {
    id: 'hd-hati',
    title: 'Amalan yang Dicintai Allah',
    text: 'Amalan yang paling dicintai oleh Allah adalah amalan yang dilakukan secara terus-menerus walaupun sedikit.',
    source: 'HR. Bukhari & Muslim',
  },
  {
    id: 'hd-malu',
    title: 'Rasa Malu Membawa Kebaikan',
    text: 'Rasa malu itu tidak mendatangkan sesuatu kecuali kebaikan.',
    source: 'HR. Bukhari & Muslim',
  },
  {
    id: 'hd-salam',
    title: 'Sebarkan Kedamaian',
    text: 'Sebarkanlah salam dan kedamaian di antara kalian, niscaya kalian akan saling mencintai.',
    source: 'HR. Muslim',
  },
  {
    id: 'hd-ikhlas',
    title: 'Allah Melihat Hati dan Amal',
    text: 'Sesungguhnya Allah tidak melihat kepada rupa dan harta kalian, tetapi Dia melihat kepada hati dan amal perbuatan kalian.',
    source: 'HR. Muslim',
  },
];

export function pickHadithForPost(seedKey: string, postNumber: number): HadithItem {
  let hash = 0;
  for (let i = 0; i < seedKey.length; i++) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) >>> 0;
  }
  const idx = (hash + postNumber * 7) % SAHIH_HADITH_LIST.length;
  return SAHIH_HADITH_LIST[idx];
}
