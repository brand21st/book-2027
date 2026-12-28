import Image from "next/image";
import type { Photo } from "../../api/src/types.ts";

export default function StayPhoto({ photo, sizes, preload = false }: { photo: Photo; sizes: string; preload?: boolean }) {
  return <Image src={photo.src} alt={photo.alt} fill sizes={sizes} preload={preload} className="stay-photo" />;
}
