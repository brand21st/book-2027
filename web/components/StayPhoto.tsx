import Image from "next/image";
import type { Photo } from "../../api/src/types.ts";

export default function StayPhoto({ photo, sizes, priority = false }: { photo: Photo; sizes: string; priority?: boolean }) {
  return <Image src={photo.src} alt={photo.alt} fill sizes={sizes} priority={priority} className="stay-photo" />;
}
