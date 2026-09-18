import { describe, expect, it } from 'vitest'
import { tooltipOptions } from '../overflow'

describe('ellipsis overflow', () => {
  it('reads tooltip object options and ignores boolean true', () => {
    expect(tooltipOptions(true)).toEqual({})
    expect(tooltipOptions(false)).toEqual({})
    expect(tooltipOptions({ placement: 'bottom', showAfter: 0 })).toEqual({
      placement: 'bottom',
      showAfter: 0,
    })
  })
})
