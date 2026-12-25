'use client';
import { icon, svgSprite, villagerColors, VILLAGER, LOOKS, villageScene, type SceneOpts } from '@/lib/sprites';

export function Icon({ name, color = '#2B1E3F', scale = 3, accent }: { name: string; color?: string; scale?: number; accent?: string }) {
  return <span aria-hidden style={{ display: 'inline-flex', lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: icon(name, color, scale, accent) }} />;
}
export function Villager({ who, scale = 4, className }: { who: string; scale?: number; className?: string }) {
  return <span aria-hidden className={className} style={{ display: 'inline-flex', lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: svgSprite(VILLAGER, villagerColors(LOOKS[who] || {}), scale) }} />;
}
export function Scene({ opts, h = 72 }: { opts?: SceneOpts; h?: number }) {
  return <div aria-hidden style={{ width: '100%', height: '100%' }} dangerouslySetInnerHTML={{ __html: villageScene(96, h, opts) }} />;
}
