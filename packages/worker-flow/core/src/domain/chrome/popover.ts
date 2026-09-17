export const POPOVER_PLACEMENTS = [
  'top-start',
  'top',
  'top-end',
  'bottom-start',
  'bottom',
  'bottom-end',
  'left-start',
  'left',
  'left-end',
  'right-start',
  'right',
  'right-end',
] as const

export type PopoverPlacement = (typeof POPOVER_PLACEMENTS)[number]

export const DEFAULT_POPOVER_OFFSET = 4

export type PopoverBox = {
  x: number
  y: number
  width: number
  height: number
}
