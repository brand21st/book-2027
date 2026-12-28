import type { Review } from "../../../api/src/types.ts";
import { plural } from "@/lib/format";
import Icon from "../Icon";

export default function Reviews({ rating, reviews, loved }: { rating: number | null; reviews: Review[]; loved: boolean }) {
  if (rating === null) return <><h2>Reviews</h2><p>No reviews yet.</p></>;
  return (
    <>
      <div className="d-score">
        <p className="d-big">{rating.toFixed(1)}<span className="hide"> out of 5</span></p>
        <h2>{loved ? "Loved by guests" : "Guest rating"}</h2>
        <p className="quiet">From {plural(reviews.length, "review")} by people who stayed here</p>
      </div>
      <ul className="d-bars" aria-label="Reviews by star rating">
        {[5, 4, 3, 2, 1].map((stars) => {
          const count = reviews.filter((r) => Math.round(r.stars) === stars).length;
          return (
            <li key={stars}>
              <span>{plural(stars, "star")}</span>
              <span className="d-track" aria-hidden="true"><span style={{ width: `${(count / reviews.length) * 100}%` }} /></span>
              <span>{count}<span className="hide"> {count === 1 ? "review" : "reviews"}</span></span>
            </li>
          );
        })}
      </ul>
      <ul className="d-reviews">
        {reviews.map((r) => (
          <li key={`${r.name} ${r.month}`}>
            <div><span className="face" aria-hidden="true">{r.name.slice(0, 1)}</span><strong>{r.name}</strong></div>
            <p className="quiet"><span className="stars" role="img" aria-label={`${r.stars} out of 5`}>{[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= r.stars ? "on" : undefined}><Icon name="star" size={12} /></span>)}</span>{r.month}</p>
            <p>{r.text}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
