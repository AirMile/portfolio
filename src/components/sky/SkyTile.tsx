import type { ComponentProps, CSSProperties } from 'react'
import { skyImage, type MeshVariant } from '@/lib/sky/compositions'
import { cloudStyle } from '@/lib/sky/moods'
import { LivingSky } from './LivingSky'

type SkyTileProps = ComponentProps<'div'> & {
  /** Composition of the sky in this tile (lib/sky/compositions.ts). */
  variant: MeshVariant
}

const CLOUD_STYLE = cloudStyle()

/**
 * A stretch of the page as one tile with its own sky, ported from AERTX. The
 * sky is a baked mesh gradient; with a mouse a WebGL canvas takes over that
 * leans towards the cursor and lets it brush the clouds away.
 */
export function SkyTile({
  variant,
  className,
  style,
  children,
  ...props
}: SkyTileProps) {
  const skyStyle = {
    '--sky-wide': `url(${skyImage(variant, 'wide')})`,
    '--sky-tall': `url(${skyImage(variant, 'tall')})`,
  } as CSSProperties
  return (
    <div
      className={`sky-tile sky-tile-light ${className ?? ''}`}
      data-sky={variant}
      style={{ ...CLOUD_STYLE, ...style }}
      {...props}
    >
      {/*
        The sky stays put while the content scrolls: a layer one screen high
        that sticks inside the tile, so the compositor never drags an image
        thousands of pixels tall along. The outer layer runs one screen below
        the tile (overflow: clip cuts it off), so the sky keeps sticking until
        the tile is gone. Only for a tile taller than the screen: the clamp is
        0 until the tile fills the screen, then 100vh.
      */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 bottom-[calc(-1*clamp(0px,(100%-100vh)*1000,100vh))] -z-10"
      >
        <div className="sticky top-0 h-screen">
          <div className="sky-phase sky-mesh" style={skyStyle} />
          {/* Leans with the mouse; touch screens keep the image. */}
          <LivingSky variant={variant} />
          {/* Above the canvas, so the clouds keep drifting where it is brushed. */}
          <div className="sky-clouds" />
          <div className="sky-grain" />
        </div>
      </div>
      {children}
    </div>
  )
}
