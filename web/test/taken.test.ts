import assert from "node:assert/strict";
import { test } from "node:test";
import { datesGone } from "../lib/taken.ts";

const booked = [{ checkIn: "2027-01-10", checkOut: "2027-01-13" }];

test("dates are gone when any of their nights is taken", () => {
  assert.equal(datesGone(booked, "2027-01-12", "2027-01-15"), true);
  assert.equal(datesGone(booked, "2027-01-08", "2027-01-11"), true);
  assert.equal(datesGone(booked, "2027-01-08", "2027-01-20"), true);
});

test("arriving the day someone leaves is fine, and so is the other way round", () => {
  assert.equal(datesGone(booked, "2027-01-13", "2027-01-15"), false);
  assert.equal(datesGone(booked, "2027-01-08", "2027-01-10"), false);
});

test("a first night on its own is checked, and no dates are never gone", () => {
  assert.equal(datesGone(booked, "2027-01-10", ""), true);
  assert.equal(datesGone(booked, "2027-01-13", ""), false);
  assert.equal(datesGone(booked, "", ""), false);
});
