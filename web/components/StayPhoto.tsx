import Image from "next/image";
import type { Photo } from "../../api/src/types.ts";

export default function StayPhoto({ photo, sizes, preload = false, className = "", onLoad }: { photo: Photo; sizes: string; preload?: boolean; className?: string; onLoad?: () => void }) {
  return <Image src={photo.src} alt={photo.alt} fill sizes={sizes} preload={preload} className={`stay-photo ${className}`.trim()} onLoad={onLoad} />;
}
