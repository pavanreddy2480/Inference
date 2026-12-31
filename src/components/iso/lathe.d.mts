// Types for the few lathe helpers the site's figures use. The code is the Anatomy skill's kit/lathe.mjs.
import type { Flat, Point3, Projection, SolidPaths } from "./iso-kit";
export type Frame = { o: Point3; a: Point3; u: Point3; v: Point3 };
export function frameOf(o: Point3, a: Point3, u: Point3, v: Point3): Frame;
export function pointOf(F: Frame, s: number, r: number, angle: number): Point3;
export function disc(s0: number, s1: number, r: number, F: Frame, P: Projection, options?: { bevel?: number; steps?: number }): SolidPaths;
export function prismOf(F: Frame, polygon: Flat[], s0: number, s1: number, P: Projection): SolidPaths;
export function circleOf(F: Frame, s: number, r: number, P: Projection, steps?: number): string;
export function spokesOf(F: Frame, s: number, r0: number, r1: number, count: number, P: Projection, options?: { phase?: number; from?: number; to?: number }): string;
export function dotsOf(F: Frame, s: number, r: number, count: number, P: Projection, options?: { phase?: number; all?: boolean }): Flat[];
export function ribsOf(F: Frame, s0: number, s1: number, r: number, count: number, P: Projection, options?: { phase?: number; least?: number }): string;
