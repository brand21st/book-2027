import Link from "next/link";

export default function NotFound() {
  return <div className="wrap stay"><h1>There's no house at this address</h1><p>The stay may have been removed, or the link has a typo.</p><p><Link className="button" href="/#stays">See all stays</Link></p></div>;
}
