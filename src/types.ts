export type Category = 'top' | 'bottom' | 'onepiece' | 'layer' | 'shoes' | 'bag' | 'headwear' | 'accessory';

export type Colour =
  | 'black' | 'grey' | 'white' | 'beige' | 'brown' | 'red' | 'orange'
  | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'multi';

export type Status = 'owned' | 'considering';
export type Variant = 'original' | 'cutout';
export interface Size { w: number; h: number }

export interface Item {
  id: string;
  name: string;
  category: Category;
  colour: Colour;
  status: Status;
  /** Which picture is shown. The other one is kept so the choice can be changed later. */
  variant: Variant;
  sizes: { original: Size; cutout?: Size };
  createdAt: number;
  sample?: boolean;
}

/**
 * A garment placed on the canvas. Units are fractions of the canvas width, so an
 * outfit looks the same at any size. The canvas is 1 wide and STAGE_H tall.
 * Array order is layer order: the last piece is on top.
 */
export interface Piece {
  id: string;
  itemId: string;
  cx: number;
  cy: number;
  w: number;
  locked?: boolean;
}

export interface Outfit {
  id: string;
  name: string;
  pieces: Piece[];
  createdAt: number;
  updatedAt: number;
}

export interface Verdict {
  /** `${candidateId}:${other item ids, sorted}` */
  id: string;
  candidateId: string;
  itemIds: string[];
  value: 'yes' | 'no';
  at: number;
}

export interface StoredImage { key: string; type: string; data: ArrayBuffer }

export interface Snapshot {
  items: Item[];
  outfits: Outfit[];
  verdicts: Verdict[];
  images: StoredImage[];
}
