import type { CSSProperties } from 'react'
import { cx } from './cx'

export interface SkeletonProps {
  width?: number | string
  height?: number | string
  circle?: boolean
  className?: string
  style?: CSSProperties
}

/** Placeholder de incarcare cu shimmer (translateX, 1,2 s). Oprit la reduced motion (vezi base.css). */
export function Skeleton({ width = '100%', height = 16, circle, className, style }: SkeletonProps) {
  return <span aria-hidden="true" className={cx('ps-skel', circle && 'ps-skel--circle', className)} style={{ width, height, ...style }} />
}
