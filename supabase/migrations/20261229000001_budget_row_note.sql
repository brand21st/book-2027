-- Cards now show the full price, so the budget row says which price it goes by. A note the owner wrote is kept.
UPDATE app.landing_rows SET note = 'Nightly rate, before cleaning and service fees' WHERE id = 'budget' AND note IS NULL;
