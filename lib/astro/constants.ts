export const SIGNS = ['Mesha','Vrishabha','Mithuna','Karka','Simha','Kanya','Tula','Vrischika','Dhanu','Makara','Kumbha','Meena'];
export const SIGNS_EN = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
export const SIGN_LORD = [2,5,3,1,0,3,5,2,4,6,6,4];
// 0 Sun, 1 Moon, 2 Mars, 3 Mercury, 4 Jupiter, 5 Venus, 6 Saturn, 7 Rahu, 8 Ketu
export const GRAHAS = ['Surya','Chandra','Mangala','Budha','Guru','Shukra','Shani','Rahu','Ketu'];
export const GRAHAS_EN = ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'];
export const GRAHA_ABBR = ['Su','Mo','Ma','Me','Ju','Ve','Sa','Ra','Ke'];
export const NAKSHATRAS = ['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishta','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];
/** Vimshottari lords in order, starting at Ashwini. */
export const VIM_LORDS = [8,5,0,1,2,7,4,6,3];
export const VIM_YEARS = [7,20,6,10,7,18,16,19,17];
export const TITHIS = ['Pratipada','Dwitiya','Tritiya','Chaturthi','Panchami','Shashthi','Saptami','Ashtami','Navami','Dashami','Ekadashi','Dwadashi','Trayodashi','Chaturdashi'];
export const YOGAS = ['Vishkambha','Priti','Ayushman','Saubhagya','Shobhana','Atiganda','Sukarma','Dhriti','Shula','Ganda','Vriddhi','Dhruva','Vyaghata','Harshana','Vajra','Siddhi','Vyatipata','Variyana','Parigha','Shiva','Siddha','Sadhya','Shubha','Shukla','Brahma','Indra','Vaidhriti'];
export const KARANAS = ['Bava','Balava','Kaulava','Taitila','Gara','Vanija','Vishti'];
export const VARAS = ['Ravivara','Somavara','Mangalavara','Budhavara','Guruvara','Shukravara','Shanivara'];
export const VARAS_EN = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export const MASAS = ['Chaitra','Vaishakha','Jyeshtha','Ashadha','Shravana','Bhadrapada','Ashwina','Kartika','Margashira','Pushya','Magha','Phalguna'];
export const RITUS = ['Vasanta','Grishma','Varsha','Sharad','Hemanta','Shishira'];
export const SAMVATSARAS = ['Prabhava','Vibhava','Shukla','Pramoda','Prajapati','Angirasa','Shrimukha','Bhava','Yuva','Dhatri','Ishvara','Bahudhanya','Pramathi','Vikrama','Vrisha','Chitrabhanu','Svabhanu','Tarana','Parthiva','Vyaya','Sarvajit','Sarvadhari','Virodhi','Vikriti','Khara','Nandana','Vijaya','Jaya','Manmatha','Durmukha','Hevilambi','Vilambi','Vikari','Sharvari','Plava','Shubhakrit','Shobhakrit','Krodhi','Vishvavasu','Parabhava','Plavanga','Kilaka','Saumya','Sadharana','Virodhikrit','Paridhavi','Pramadi','Ananda','Rakshasa','Nala','Pingala','Kalayukta','Siddharthi','Raudra','Durmati','Dundubhi','Rudhirodgari','Raktakshi','Krodhana','Akshaya'];

export const GANA = [0,1,2,1,0,1,0,0,2,2,1,1,0,2,0,2,0,2,2,1,1,0,2,2,1,1,0];
export const GANAS = ['Deva','Manushya','Rakshasa'];
export const YONI = [0,1,2,3,3,4,5,2,5,6,6,7,8,9,8,9,10,10,4,11,12,11,13,0,13,7,1];
export const YONIS = ['Horse','Elephant','Sheep','Serpent','Dog','Cat','Rat','Cow','Buffalo','Tiger','Deer','Monkey','Mongoose','Lion'];
export const NADIS = ['Adi','Madhya','Antya'];
export const nadiOf = (nak: number) => [0,1,2,2,1,0][nak % 6];
export const VARNAS = ['Brahmin','Kshatriya','Vaishya','Shudra'];
/** Index into VARNAS for a rashi: water, fire, earth, air. */
export const varnaOf = (sign: number) => [1,2,3,0][sign % 4];
export const VASHYAS = ['Chatushpada','Manava','Jalachara','Vanachara','Keeta'];
export function vashyaOf(lon: number) {
  const s = Math.floor(lon / 30), first = lon % 30 < 15;
  if (s === 8) return first ? 1 : 0;
  if (s === 9) return first ? 0 : 2;
  return [0,0,1,2,3,1,1,4,0,0,1,2][s];
}
export const SYLLABLES = ('Chu Che Cho La Li Lu Le Lo A I U E O Va Vi Vu Ve Vo Ka Ki Ku Gha Nga Chha Ke Ko Ha Hi Hu He Ho Da Di Du De Do ' +
  'Ma Mi Mu Me Mo Ta Ti Tu Te To Pa Pi Pu Sha Na Tha Pe Po Ra Ri Ru Re Ro Ta Ti Tu Te To Na Ni Nu Ne No Ya Yi Yu Ye Yo Bha Bhi ' +
  'Bhu Dha Pha Dha Bhe Bho Ja Ji Khi Khu Khe Kho Ga Gi Gu Ge Go Sa Si Su Se So Da Di Du Tha Jha Na De Do Cha Chi').split(' ');

export const EXALT = [10, 33, 298, 165, 95, 357, 200]; // deep exaltation longitudes
export const EXALT_SIGN = [0,1,9,5,3,11,6];
/** Moolatrikona: sign, from degree, to degree. */
export const MOOLA: [number, number, number][] = [[4,0,20],[1,3,30],[0,0,12],[5,15,20],[8,0,10],[6,0,15],[10,0,20]];
/** Natural friendship: 1 friend, 0 neutral, -1 enemy. */
export const NATURAL = [
  [0,1,1,0,1,-1,-1],[1,0,0,1,0,0,0],[1,1,0,-1,1,0,0],[1,-1,0,0,0,1,0],[1,1,1,-1,0,-1,0],[-1,-1,0,1,0,0,1],[-1,-1,-1,1,0,1,0],
];
export const norm = (x: number) => ((x % 360) + 360) % 360;
export const signOf = (lon: number) => Math.floor(norm(lon) / 30);
export const nakOf = (lon: number) => Math.floor(norm(lon) / (40 / 3) + 1e-12) % 27;
export const padaOf = (lon: number) => Math.floor((norm(lon) % (40 / 3)) / (10 / 3) + 1e-12) + 1;
/** House (1-12) of sign b counted from sign a. */
export const houseFrom = (a: number, b: number) => ((b - a + 12) % 12) + 1;
