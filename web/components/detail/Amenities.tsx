"use client";

import { useRef } from "react";
import Icon, { amenityIcon } from "../Icon";

const SHOWN = 8;
const List = ({ items }: { items: string[] }) => <ul className="d-offers">{items.map((a) => <li key={a}><Icon name={amenityIcon(a)} />{a}</li>)}</ul>;

export default function Amenities({ items }: { items: string[] }) {
  const full = useRef<HTMLDialogElement>(null);
  if (items.length <= SHOWN) return <List items={items} />;
  return (
    <>
      <List items={items.slice(0, SHOWN)} />
      <button type="button" className="button second d-start" onClick={() => full.current?.showModal()}>Show all {items.length} amenities</button>
      <dialog ref={full} className="d-dialog" aria-labelledby="all-there" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div>
          <h2 id="all-there">What this place offers</h2>
          <List items={items} />
          <button type="button" className="button d-start" onClick={() => full.current?.close()}>Close</button>
        </div>
      </dialog>
    </>
  );
}
