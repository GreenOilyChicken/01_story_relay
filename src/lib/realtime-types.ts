export type SentenceDTO = {
  id: number;
  seq: number;
  content: string;
  userId: number;
  createdAt: string;
};

export type LockDTO = {
  holderId: number;
  expiresAt: string;
} | null;

export type RoomStateDTO = {
  id: number;
  slug: string;
  title: string;
  targetWords: number;
  sentenceCount: number;
  finished: boolean;
  lock: LockDTO;
  cooldownUntil: string | null;
  sentences: SentenceDTO[];
};

export type ClientMessage =
  | { type: "claim" }
  | { type: "submit"; content: string; token: string }
  | { type: "release" };

export type ServerMessage =
  | { type: "state"; payload: RoomStateDTO }
  | { type: "claimed"; payload: { token: string; expiresAt: string } }
  | {
      type: "appended";
      payload: { sentence: SentenceDTO; state: RoomStateDTO };
    }
  | { type: "finished"; payload: RoomStateDTO }
  | { type: "error"; payload: { code: string; message: string } };
