export type Part = 5 | 6 | 7;
export type Issue = {
  code: string;
  severity: "error" | "warning";
  fieldPath: string;
  questionRef?: string;
  groupRef?: string;
  message: string;
  suggestedFix: string;
};
export type TextSpan = {
  start: number;
  end: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
};
export type TextRole =
  | "heading"
  | "subheading"
  | "eyebrow"
  | "meta"
  | "body"
  | "quote"
  | "signature"
  | "caption"
  | "list"
  | "url"
  | "nav"
  | "chat"
  | "footnote";
export type TextAlign = "left" | "center" | "right";
type TextBlock = {
  kind: "text";
  id: string;
  text: string;
  role?: TextRole;
  align?: TextAlign;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  dividerBefore?: boolean;
  spans?: TextSpan[];
};
type TableBlock = {
  kind: "table";
  id: string;
  caption?: string;
  headers: string[];
  rows: string[][];
  hideHeaders?: boolean;
  variant?: "default" | "receipt" | "form" | "schedule" | "kv";
  columnAlign?: TextAlign[];
  dividerBefore?: boolean;
};
export type OcrBBoxPct = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type OcrSpan = {
  id: string;
  text: string;
  confidence?: number;
  bboxPct: OcrBBoxPct;
};

export type OcrOverlay = {
  sourceWidth: number;
  sourceHeight: number;
  engine?: string;
  spans: OcrSpan[];
};

export type Block =
  | TextBlock
  | TableBlock
  | {
      kind: "image";
      id: string;
      mediaId: string;
      alt: string;
      ocrOverlay?: OcrOverlay;
    }
  | { kind: "blank"; id: string; questionId: string; inlineLabel?: number };
export type Collection = { slug: string; title: string; description?: string };
export type PassageKind =
  | "text"
  | "email"
  | "notice"
  | "advertisement"
  | "article"
  | "schedule"
  | "form"
  | "letter"
  | "memo"
  | "chat"
  | "receipt"
  | "webpage";
export type ContentPackage = {
  schemaVersion: 1;
  collection?: Collection;
  test: {
    slug?: string;
    title: string;
    kind: "full_reading" | "practice_set";
    accessTier: "public" | "account";
    isDemo: boolean;
    examYear?: number;
    durationMinutes?: number;
  };
  version?: { id: string; revision: number; mode: "replace" | "supersede" };
  groups: { id: string; part: 6 | 7; order: number }[];
  passages: {
    id: string;
    groupId: string;
    order: number;
    kind: PassageKind;
    title: string;
    blocks: Block[];
    translationVi?: (TextBlock | TableBlock)[];
  }[];
  questions: {
    id: string;
    part: Part;
    groupId?: string;
    ordinal: number;
    prompt: string;
    completionKind?: "word" | "phrase" | "sentence";
    options: {
      ordinal: number;
      body: string;
      explanation?: string;
      translationVi?: string;
    }[];
    correctOption: number;
    explanation?: string;
    explanationTranslationVi?: string;
    translationVi?: string;
    grammar?: string;
    vocabulary?: {
      term: string;
      meaningVi?: string;
      partOfSpeech?: string;
      example?: string;
      context?: string;
    }[];
    evidence?: {
      passageId: string;
      blockId: string;
      field?: string;
      start: number;
      end: number;
      confirmed?: boolean;
    }[];
  }[];
  media: { id: string; uploadId: string; sha256: string }[];
  miniPresets: {
    id: string;
    label: string;
    minutes: number;
    questionIds: string[];
  }[];
};
export type Asset = {
  id: string;
  sha256: string;
  objectKey: string;
  contentType: string;
  byteSize: number;
};
