import type { ImgHTMLAttributes } from "react";
import { pagesImage } from "../lib/browser/pages-mode";

export default function Image({
  src,
  unoptimized: _unoptimized,
  alt,
  ...attributes
}: Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string;
  unoptimized?: boolean;
}) {
  const local = pagesImage(src);
  return local ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img {...attributes} src={local} alt={alt ?? ""} />
  ) : (
    <span
      aria-hidden="true"
      className={attributes.className}
      style={{
        display: "inline-block",
        width: attributes.width,
        height: attributes.height,
      }}
    />
  );
}
