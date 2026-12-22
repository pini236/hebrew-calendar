/** The chanukiah's measures, in its own units: eight cups on four arms, the shamash above the middle, the sill it stands on */
export const VIEW = [328, 272] as const;
export const BOWL_Y = 84;
export const SILL = 249;
/** the foot of the shamash in its holder */
export const HOLD = 66;
/** bowl 0 is the leftmost (the eighth night), 7 the rightmost (the first) */
export const bowlX = (i: number) => VIEW[0] / 2 + (i < 4 ? i - 4 : i - 3) * 34;
