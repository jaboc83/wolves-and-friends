import type { AnchorHTMLAttributes } from "react";

export default function Link({
  href,
  ...attributes
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...attributes} href={href === "/" ? "./" : href} />;
}
