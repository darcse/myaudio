// 뺄 태그: 음악 성격이 아닌 것(시대·지역·편성·음반 종류)
const DROPPED_TAGS = new Set([
  'Best', 'Live', 'Cover', 'Remix', 'Concept Album', 'Soundtrack', '3-Piece', 'Female Band', '60s', '70s', '80s', '90s',
  '70s/80s', '80s/90s', '90s/00s', 'Norwegian', 'German', 'Nordic', 'East Coast', 'Memphis', 'School', 'Rock', 'Pop',
  'J-Pop', 'K-Pop', 'Crossover', 'Chic', 'Warm', 'Power', 'Lyrical', 'Indie',
]);

// 같은 뜻이거나 세부 표현인 것
const MERGED_TAGS: Record<string, string[]> = {
  '60s Retro': ['Retro'], '70s Retro': ['Retro'], '80s Retro': ['Retro', 'Synth Pop'], Vintage: ['Retro'], '70s Disco': ['Disco'],
  'Disco Pop': ['Disco'], 'Nu-Disco': ['Disco'], 'French Touch': ['Disco'], 'French House': ['House'],
  '70s Prog': ['Prog Rock'], Progressive: ['Prog Rock'], '70s Rock': ['Classic Rock'], '90s Rock': ['Alternative'], '90s Alt': ['Alternative'],
  '90s R&B': ['R&B'], 'Neo Soul': ['R&B', 'Soul'],
  '80s New Wave': ['New Wave', 'Synth Pop'], '80s Synth': ['Synth Pop'], '80s Idol': ['Kayokyoku'], '80s Pop': ['Kayokyoku'],
  'Classic Idol': ['Idol Pop'], 'Electro Pop': ['Synth Pop'], Technopop: ['Synth Pop'], 'Synth Rock': ['Electronic Rock'],
  'Analog Synth': ['Synth'], 'Modular Synth': ['Synth'],
  '90s/00s Dance': ['Dance', 'Eurodance'], 'Euro Pop': ['Dance'], Club: ['Dance'], '90s Game': ['Game OST'], RPG: ['Game OST'],
  'Ambient Pop': ['Ambient', 'Dream Pop'], 'Ethereal Wave': ['Dream Pop'], 'Nu-Gaze': ['Shoegaze'], Baggy: ['Shoegaze'],
  'Neo-Psychedelia': ['Psychedelic'], 'Space Rock': ['Psychedelic'],
  'Acoustic Rock': ['Acoustic'], 'Acoustic Trio': ['Piano Trio'], Blues: ['Blues Rock'], 'Skate Punk': ['Pop Punk', 'Punk'],
  'Ska Punk': ['Punk'], 'Pop Punk': ['Pop Punk', 'Punk'], 'Raw Black': ['Black Metal'], 'Post Black': ['Black Metal', 'Post Metal'],
  Deathcore: ['Metalcore'], 'Post Hardcore': ['Screamo'],
  'Twin Guitar': ['Guitar Riff'], 'Guitar Harmony': ['Guitar Riff'], 'Heavy Riff': ['Guitar Riff'], 'Bay Area': ['Speed Metal'],
  'Female Growl': ['Extreme'], 'Shock Rock': ['Industrial'], 'Neue Deutsche Härte': ['Industrial'], 'Glam Metal': ['Arena Rock'],
  Anthemic: ['Arena Rock'],
  'Hip-Hop Folk': ['Hip-Hop', 'Folk'], Rap: ['Hip-Hop'], Turntablism: ['Trip Hop'], 'Scottish Folk': ['Folk'], Celtic: ['Folk'],
  'Folk Rock': ['Folk'], 'Indie Folk': ['Folk'], 'Acid Jazz': ['Nu Jazz'], 'Broken Beat': ['Nu Jazz'], 'Post-Bop': ['Bebop'],
  'Alto Sax': ['Jazz'], Fusion: ['Jazz Rock'], 'Vocal Jazz': ['Jazz'], Bebop: ['Bebop', 'Jazz'], 'Nu Jazz': ['Nu Jazz', 'Jazz'],
  'Drum and Bass': ['Breakbeat'], Chamber: ['Neoclassical'], 'Solo Piano': ['Piano', 'New Age'], 'Piano Pop': ['Piano Rock'],
  'Piano Ballad': ['Piano', 'Ballad'], 'Power Ballad': ['Ballad'], 'Chamber Pop': ['Baroque Pop'], 'Female Vocal': ['Vocal'],
  Emotional: ['Melancholic'], 'Husky Vocal': ['Vocal'], 'Bass Vocal': ['Vocal'], Baritone: ['Vocal'], 'Whisper Vocal': ['Dreamy'],
  Ethereal: ['Dreamy'], 'Dark Pop': ['Darkwave'], Metallic: ['Hyper Pop'], Operatic: ['Theatrical'], Dramatic: ['Theatrical'],
  Virtuoso: ['Technical'], Aggressive: ['Heavy'], Energetic: ['Bright'], Refreshing: ['Bright'], 'Wall of Sound': ['Shoegaze', 'Noise'],
  'Noise Pop': ['Noise Pop', 'Noise'], 'Dram OST': ['OST'],
};

// 분위기·악기처럼 넓은 말: 반만 치고, 이것끼리만 겹치면 강한 연결로 보지 않는다
export const SOFT_TAGS: readonly string[] = [
  'Melodic', 'Dreamy', 'Vocal', 'Guitar', 'Band Sound', 'Acoustic', 'Piano', 'Synth', 'Technical', 'Theatrical', 'Raw', 'Retro',
  'Bright', 'Cute', 'Heavy', 'Groove', 'Atmospheric', 'Minimal', 'Melancholic', 'Instrumental', 'Storytelling', 'Youth',
  'Orchestral', 'Vocal Harmony', 'Ballad', 'Organ', 'Anime', 'Electronic', 'Experimental',
];

export function tidyTags(tags: readonly string[]): string[] {
  return [
    ...new Set(
      tags.flatMap((tag) => {
        if (DROPPED_TAGS.has(tag)) return [];
        return Object.prototype.hasOwnProperty.call(MERGED_TAGS, tag) ? MERGED_TAGS[tag] : [tag];
      }),
    ),
  ];
}
