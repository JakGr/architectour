export interface Shape {
  area(): number;
}
export abstract class Base implements Shape {
  abstract area(): number;
  get label(): string {
    return describe(this);
  }
  set label(_: string) {}
}
export default class extends Base {
  area = () => square(2);
}
export function describe(shape: Shape): string;
export function describe(shape: Shape, unit: string): string;
export function describe(shape: Shape, unit = "cm"): string {
  const format = (value: number) => `${value} ${unit}`;
  return format(shape.area());
}
export const square = (x: number): number => Math.max(x * x, 0);
