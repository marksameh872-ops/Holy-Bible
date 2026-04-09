
export type Testament = 'Old' | 'New';

export interface BibleBook {
  id: string;
  name: string;
  chapters: number;
  testament: Testament;
}

export interface AppState {
  testament: Testament;
  selectedBookId: string;
  chapter: number;
  startVerse: number;
  endVerse: number;
}

export interface AudioState {
  isPlaying: boolean;
  isLoading: boolean;
  error: string | null;
  progress: number;
}
