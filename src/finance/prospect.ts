import { finite, need } from './solve'

/** Prospect theory value function measured from a reference point. */
export function prospectValue(x: number, curvature: number, lambda: number): number {
  need(finite(curvature, 'curvature') > 0 && curvature <= 1, 'Curvature must be above 0 and at most 1.')
  need(finite(lambda, 'loss aversion') > 0, 'Loss aversion must be greater than zero.')
  finite(x, 'the gain or loss')
  return x >= 0 ? x ** curvature : -lambda * (-x) ** curvature
}
