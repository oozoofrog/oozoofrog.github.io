import rawStreams from './streams.json';
import rawSkyStreams from './sky-streams.json';

export type ContinentKey =
  | 'africa'
  | 'asia'
  | 'europe'
  | 'northAmerica'
  | 'southAmerica'
  | 'oceania';

export type HabitatKey =
  | 'savanna'
  | 'desert'
  | 'forest'
  | 'ocean'
  | 'mountain'
  | 'polar'
  | 'wetland';

export type StreamKind = 'wildlife' | 'sky';

export interface WildlifeStream {
  id: string;
  /** Absent in the app-synced wildlife data; `sky` marks night-sky, aurora, and observatory cameras. */
  kind?: StreamKind;
  title: string;
  subtitle: string;
  locationName: string;
  countryCode: string;
  continent: ContinentKey;
  habitat: HabitatKey;
  coordinate: {
    latitude: number;
    longitude: number;
  };
  timeZoneIdentifier: string;
  species: string[];
  providerName: string;
  source: {
    videoID: string;
    channelID?: string;
    channelHasSingleLive?: boolean;
    watchURL: string;
  };
  cameraDistanceMeters: number;
}

export const CONTINENTS: { key: ContinentKey; label: string }[] = [
  { key: 'africa', label: '아프리카' },
  { key: 'europe', label: '유럽' },
  { key: 'asia', label: '아시아' },
  { key: 'oceania', label: '오세아니아' },
  { key: 'northAmerica', label: '북아메리카' },
  { key: 'southAmerica', label: '남아메리카' },
];

export const HABITATS: { key: HabitatKey; label: string; glyphPath: string }[] = [
  {
    key: 'savanna',
    label: '사바나',
    glyphPath: 'M3 13h10M8 13V7M8 7c-2.5 0-4.5-1-4.5-2.5S5.5 2 8 2s4.5 1 4.5 2.5S10.5 7 8 7Z',
  },
  {
    key: 'desert',
    label: '사막',
    glyphPath: 'M2 12c2-3 4-3 6 0s4 3 6 0M11 4.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z',
  },
  {
    key: 'forest',
    label: '숲',
    glyphPath: 'M8 2 4 8h2.5L3.5 12h9L9.5 8H12L8 2Zm0 10v2.5',
  },
  {
    key: 'ocean',
    label: '바다',
    glyphPath: 'M2 7c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 3-1.5 3 0M2 11c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 3-1.5 3 0',
  },
  {
    key: 'mountain',
    label: '고산',
    glyphPath: 'M1.5 13 6.5 4l3 5 1.8-2.6L14.5 13h-13Z',
  },
  {
    key: 'polar',
    label: '극지',
    glyphPath: 'M8 2v12M2 8h12M3.8 3.8l8.4 8.4M12.2 3.8l-8.4 8.4',
  },
  {
    key: 'wetland',
    label: '습지',
    glyphPath: 'M2 12.5h12M5 12.5V6c0-1.5 1-2.5 2-3M9 12.5V5m2.5 7.5V7.5',
  },
];

export const CONTINENT_LABELS: Record<ContinentKey, string> = Object.fromEntries(
  CONTINENTS.map((c) => [c.key, c.label]),
) as Record<ContinentKey, string>;

export const HABITAT_LABELS: Record<HabitatKey, string> = Object.fromEntries(
  HABITATS.map((h) => [h.key, h.label]),
) as Record<HabitatKey, string>;

export const HABITAT_GLYPHS: Record<HabitatKey, string> = Object.fromEntries(
  HABITATS.map((h) => [h.key, h.glyphPath]),
) as Record<HabitatKey, string>;

export const KINDS: { key: StreamKind; label: string }[] = [
  { key: 'wildlife', label: '야생' },
  { key: 'sky', label: '밤하늘' },
];

/** Four-point star used for sky cameras in place of a habitat glyph. */
export const SKY_GLYPH = 'M8 1.5 9.4 6.6 14.5 8 9.4 9.4 8 14.5 6.6 9.4 1.5 8 6.6 6.6Z';

export function streamKind(stream: WildlifeStream): StreamKind {
  return stream.kind ?? 'wildlife';
}

/** Habitat label for wildlife, "밤하늘" for sky cameras. */
export function streamCategoryLabel(stream: WildlifeStream): string {
  return streamKind(stream) === 'sky' ? '밤하늘' : HABITAT_LABELS[stream.habitat];
}

export function streamGlyph(stream: WildlifeStream): string {
  return streamKind(stream) === 'sky' ? SKY_GLYPH : HABITAT_GLYPHS[stream.habitat];
}

/** Curated wildlife and night-sky live stations, sorted east-to-west by longitude for smooth orbital hops. */
export const STREAMS: WildlifeStream[] = [
  ...(rawStreams as WildlifeStream[]),
  ...(rawSkyStreams as WildlifeStream[]),
].sort(
  (a, b) => a.coordinate.longitude - b.coordinate.longitude,
);
