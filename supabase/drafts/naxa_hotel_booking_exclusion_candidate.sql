-- LOCAL/EPHEMERAL ONLY. Not a hosted migration or API.
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE SCHEMA hotel_booking_candidate;
REVOKE ALL ON SCHEMA hotel_booking_candidate FROM PUBLIC;
CREATE TABLE hotel_booking_candidate.rooms (
 organization_id uuid NOT NULL, location_id uuid NOT NULL,id uuid NOT NULL,
 PRIMARY KEY(organization_id,location_id,id));
CREATE TABLE hotel_booking_candidate.reservations (
 id uuid PRIMARY KEY,organization_id uuid NOT NULL,location_id uuid NOT NULL,room_id uuid NOT NULL,
 arrival date NOT NULL,departure date NOT NULL,status text NOT NULL CHECK(status IN ('confirmed','cancelled')),
 CHECK(arrival<departure),
 FOREIGN KEY(organization_id,location_id,room_id) REFERENCES hotel_booking_candidate.rooms(organization_id,location_id,id),
 EXCLUDE USING gist (organization_id WITH =,location_id WITH =,room_id WITH =,daterange(arrival,departure,'[)') WITH &&) WHERE(status='confirmed'));
ALTER TABLE hotel_booking_candidate.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE hotel_booking_candidate.reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA hotel_booking_candidate FROM PUBLIC;
